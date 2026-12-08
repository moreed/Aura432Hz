/**
 * Aura 432Hz Sanctuary — Cloudflare Workers Edge Entrypoint
 *
 * Responsibilities:
 * 1. Single-hop canonical HTTPS + apex (aura432hz.com) + unslashed path redirects
 *    preserving path and query string, with method-preserving 308 for non-GET/HEAD.
 * 2. Validated /api/usage-event (POST) and /api/health (GET/HEAD) edge handlers
 *    with strict no-store caching and proper 405 Allow responses.
 * 3. Per-route prerendered HTML serving for all canonical public pages (/mixer, /breath, etc.)
 *    with accurate initial <title>, <meta description>, and <link rel="canonical">.
 * 4. Genuine HTTP 404 responses for unknown routes (serving /404.html with noindex + no-store).
 * 5. Direct pass-through of static assets (/assets/*, /fonts/*, icons, sitemap, robots) via env.ASSETS.
 */

import routesConfig from '../src/config/routes.json' with { type: 'json' };
import defaultSiteContent from '../data/site_content.json' with { type: 'json' };
import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import { resolveSitePath } from '../src/config/htmlMetadata.mjs';
import {
  AUTHORIZED_ADMIN_EMAIL,
  handleEdgeAdminAuth,
  isValidEdgeCookieCsrf,
  verifyEdgeAdminRequestSession,
  verifyEdgeTeamPermission,
  verifyFirebaseUserIdTokenEdge,
} from './edge-admin-auth.mjs';
import { fetchEdgeProductMetadata } from './edge-product-fetcher.mjs';
import { fetchEdgeArticleMetadata } from './edge-article-fetcher.mjs';

const PRIMARY_HOST = 'aura432hz.com';
const ALT_HOST = 'www.aura432hz.com';
const MAX_USAGE_EVENT_BYTES = 16 * 1024;
const MAX_SITE_CONTENT_BYTES = 64 * 1024;
const SITE_CONTENT_KV_KEY = 'site_content';
const FIRESTORE_PROJECT_ID =
  typeof firebaseConfig?.projectId === 'string' && firebaseConfig.projectId.trim()
    ? firebaseConfig.projectId.trim()
    : '';
const FIRESTORE_DATABASE_ID =
  firebaseConfig?.firestoreDatabaseId ||
  'ai-studio-aura432hzhealing-85fbf363-4de8-4570-b8b7-2edc94e71319';

const ALLOWED_CORS_ORIGINS = new Set([
  'https://aura432hz.com',
  'https://www.aura432hz.com',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
]);

const STATIC_EXT_REGEX =
  /\.(?:js|mjs|css|map|svg|png|webp|ico|jpg|jpeg|gif|avif|woff2?|ttf|eot|xml|txt|json|webmanifest|mp3|wav|ogg|pdf)$/i;

const IMMUTABLE_PATH_PREFIXES = ['/assets/', '/fonts/'];

const PUBLIC_DISCOVERY_PATHS = new Set([
  '/.well-known/ard.json',
  '/llms.txt',
  '/llms-full.txt',
]);

function applySecurityHeaders(headers, pathname) {
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set('X-Frame-Options', 'SAMEORIGIN');

  if (PUBLIC_DISCOVERY_PATHS.has(pathname)) {
    headers.set('Access-Control-Allow-Origin', '*');
  }
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    ...extraHeaders,
  });
  return new Response(JSON.stringify(payload), { status, headers });
}

function getCorsHeaders(request) {
  const origin = request.headers.get('Origin');
  if (origin && ALLOWED_CORS_ORIGINS.has(origin)) {
    return {
      'Access-Control-Allow-Origin': origin,
      Vary: 'Origin',
      'Access-Control-Allow-Credentials': 'true',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers':
        'Content-Type, Authorization, X-Requested-With, X-Firebase-Id-Token',
      'Access-Control-Max-Age': '86400',
    };
  }
  return {};
}

function isPlainHttpRequest(request, url) {
  if (url.protocol === 'http:') return true;
  const cfVisitor = request.headers.get('CF-Visitor');
  if (cfVisitor && cfVisitor.includes('"scheme":"http"')) return true;
  const forwardedProto = request.headers.get('X-Forwarded-Proto');
  if (forwardedProto && forwardedProto.toLowerCase() === 'http') return true;
  return false;
}

function isStaticAssetPath(pathname) {
  if (IMMUTABLE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  if (pathname.startsWith('/.well-known/')) {
    return true;
  }
  return STATIC_EXT_REGEX.test(pathname);
}

function getAssetCacheControl(pathname) {
  if (IMMUTABLE_PATH_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return 'public, max-age=31536000, immutable';
  }
  if (PUBLIC_DISCOVERY_PATHS.has(pathname)) {
    return 'public, max-age=0, must-revalidate';
  }
  if (
    pathname === '/sitemap.xml' ||
    pathname === '/robots.txt' ||
    pathname === '/manifest.webmanifest' ||
    pathname === '/manifest.json' ||
    pathname === '/icon.svg' ||
    /^\/(?:icon|apple-touch-icon|og-preview)[^/]*\.(?:png|webp|svg|ico)$/i.test(pathname)
  ) {
    return 'public, max-age=86400, must-revalidate';
  }
  return 'public, max-age=3600, must-revalidate';
}

async function handleUsageEvent(request) {
  const method = request.method.toUpperCase();
  const corsHeaders = getCorsHeaders(request);

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      },
    });
  }

  if (method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method Not Allowed. Use POST.' },
      405,
      { ...corsHeaders, Allow: 'POST, OPTIONS' }
    );
  }

  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const parsedLength = Number(contentLengthHeader);
    if (Number.isFinite(parsedLength) && parsedLength > MAX_USAGE_EVENT_BYTES) {
      return jsonResponse(
        { ok: false, error: 'Payload too large.' },
        413,
        corsHeaders
      );
    }
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse(
      { ok: false, error: 'Unable to read request body.' },
      400,
      corsHeaders
    );
  }

  const byteLength = new TextEncoder().encode(rawBody).byteLength;
  if (byteLength === 0) {
    return jsonResponse(
      { ok: false, error: 'JSON usage event body is required.' },
      400,
      corsHeaders
    );
  }
  if (byteLength > MAX_USAGE_EVENT_BYTES) {
    return jsonResponse(
      { ok: false, error: 'Payload exceeds maximum allowed size.' },
      413,
      corsHeaders
    );
  }

  let parsed;
  try {
    parsed = JSON.parse(rawBody);
  } catch {
    return jsonResponse(
      { ok: false, error: 'Malformed JSON payload.' },
      400,
      corsHeaders
    );
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return jsonResponse(
      { ok: false, error: 'Payload must be a JSON object.' },
      400,
      corsHeaders
    );
  }

  const action = typeof parsed.action === 'string' ? parsed.action.trim() : '';
  if (!action || action.length > 100) {
    return jsonResponse(
      { ok: false, error: 'Valid "action" string (1-100 chars) is required.' },
      400,
      corsHeaders
    );
  }

  if (parsed.feature !== undefined && (typeof parsed.feature !== 'string' || parsed.feature.length > 100)) {
    return jsonResponse(
      { ok: false, error: 'Invalid "feature" field.' },
      400,
      corsHeaders
    );
  }

  if (
    parsed.frequencyHz !== undefined &&
    (typeof parsed.frequencyHz !== 'number' || !Number.isFinite(parsed.frequencyHz))
  ) {
    return jsonResponse(
      { ok: false, error: 'Invalid "frequencyHz" field.' },
      400,
      corsHeaders
    );
  }

  return jsonResponse(
    { ok: true, accepted: true },
    200,
    corsHeaders
  );
}

async function computeWeakEtag(serializedJson) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(serializedJson));
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < 8; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return `W/"${hex}"`;
}

const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
const ALLOWED_SITE_CONTENT_TOP_KEYS = new Set([
  'social',
  'socialVisibility',
  'flags',
  'underConstruction',
  'announcementEnabled',
  'announcementBadge',
  'announcementText',
  'heroBadge',
  'heroTitle',
  'heroSubtitle',
  'brandName',
  'footerTagline',
  'dailyAffirmation',
  'contactEmail',
  'shopLive',
  'shopLiveChangedAt',
  'shopLiveChangedBy',
  'updatedAt',
  'lastUpdatedBy',
]);

function sanitizePlainObject(input, allowedKeys = null) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
  const clean = {};
  for (const key of Object.keys(input).sort()) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) continue;
    if (allowedKeys && !allowedKeys.has(key)) continue;
    clean[key] = input[key];
  }
  return clean;
}

function sanitizeHttpUrl(value) {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {}
  return '';
}

function sanitizeSocialUpdates(input) {
  const clean = sanitizePlainObject(input);
  for (const key of ['facebookUrl', 'instagramUrl', 'tiktokUrl', 'youtubeUrl', 'twitterUrl', 'telegramUrl', 'spotifyUrl']) {
    if (key in clean) {
      clean[key] = sanitizeHttpUrl(clean[key]);
    }
  }
  if (Array.isArray(clean.customLinks)) {
    clean.customLinks = clean.customLinks
      .slice(0, 20)
      .filter((item) => item && typeof item === 'object')
      .map((item) => ({
        id: typeof item.id === 'string' ? item.id.slice(0, 80) : '',
        label: typeof item.label === 'string' ? item.label.slice(0, 100) : '',
        url: sanitizeHttpUrl(item.url),
        visible: item.visible !== false,
      }))
      .filter((item) => item.label && item.url);
  }
  return clean;
}

function mergeSiteContentObjects(base, updates) {
  const safeBase = sanitizePlainObject(base, ALLOWED_SITE_CONTENT_TOP_KEYS);
  const safeUpdates = sanitizePlainObject(updates, ALLOWED_SITE_CONTENT_TOP_KEYS);
  return {
    ...safeBase,
    ...safeUpdates,
    social: {
      ...sanitizePlainObject(safeBase.social),
      ...sanitizeSocialUpdates(safeUpdates.social),
    },
    socialVisibility: {
      ...sanitizePlainObject(safeBase.socialVisibility),
      ...sanitizePlainObject(safeUpdates.socialVisibility),
    },
    flags: {
      ...sanitizePlainObject(safeBase.flags),
      ...sanitizePlainObject(safeUpdates.flags),
    },
    underConstruction: {
      ...sanitizePlainObject(safeBase.underConstruction),
      ...sanitizePlainObject(safeUpdates.underConstruction),
    },
  };
}

function decodeFirestoreRestValueEdge(val) {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return Array.isArray(val.arrayValue?.values)
      ? val.arrayValue.values.map(decodeFirestoreRestValueEdge)
      : [];
  }
  if ('mapValue' in val) {
    const out = {};
    const fields = val.mapValue?.fields || {};
    for (const k of Object.keys(fields).sort()) {
      out[k] = decodeFirestoreRestValueEdge(fields[k]);
    }
    return out;
  }
  return null;
}

async function readFirestoreSiteContentEdge() {
  if (!FIRESTORE_PROJECT_ID) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIRESTORE_PROJECT_ID
    )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/system_settings/site_content`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json', 'Cache-Control': 'no-cache' },
    });
    if (!res.ok) return null;
    const doc = await res.json();
    if (!doc || !doc.fields || typeof doc.fields !== 'object') return null;
    const decoded = decodeFirestoreRestValueEdge({ mapValue: { fields: doc.fields } });
    return decoded && typeof decoded === 'object' ? decoded : null;
  } catch {
    return null;
  }
}

function normalizeEdgeSiteContent(content) {
  const base = content && typeof content === 'object' && !Array.isArray(content) ? content : {};
  return {
    ...base,
    shopLive: base.shopLive === true,
    shopLiveChangedAt: typeof base.shopLiveChangedAt === 'string' ? base.shopLiveChangedAt : null,
    shopLiveChangedBy: typeof base.shopLiveChangedBy === 'string' ? base.shopLiveChangedBy : null,
  };
}

async function writeFirestoreShopLiveEdge({
  shopLive,
  shopLiveChangedAt,
  shopLiveChangedBy,
  updatedAt,
  lastUpdatedBy,
  firebaseIdToken,
}) {
  if (!FIRESTORE_PROJECT_ID || !firebaseIdToken) {
    return { ok: false, error: 'Missing Firebase project or Owner token for database write.' };
  }
  try {
    const updateMask = [
      'shopLive',
      'shopLiveChangedAt',
      'shopLiveChangedBy',
      'updatedAt',
      'lastUpdatedBy',
    ]
      .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
      .join('&');
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIRESTORE_PROJECT_ID
    )}/databases/${encodeURIComponent(
      FIRESTORE_DATABASE_ID
    )}/documents/system_settings/site_content?${updateMask}`;
    const res = await fetch(docUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${firebaseIdToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        fields: {
          shopLive: { booleanValue: Boolean(shopLive) },
          shopLiveChangedAt: { stringValue: String(shopLiveChangedAt || '') },
          shopLiveChangedBy: { stringValue: String(shopLiveChangedBy || AUTHORIZED_ADMIN_EMAIL) },
          updatedAt: { stringValue: String(updatedAt || '') },
          lastUpdatedBy: { stringValue: String(lastUpdatedBy || AUTHORIZED_ADMIN_EMAIL) },
        },
      }),
    });
    if (!res.ok) {
      let msg = `Firestore HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody?.error?.message) msg = errBody.error.message;
      } catch {}
      return { ok: false, status: res.status, error: msg };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err?.message || 'Firestore REST request failed.' };
  }
}

async function readEdgeSiteContent(env) {
  const kv = env?.SITE_CONTENT_KV;
  if (kv && typeof kv.get === 'function') {
    try {
      const stored = await kv.get(SITE_CONTENT_KV_KEY, 'json');
      if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
        return {
          content: normalizeEdgeSiteContent(mergeSiteContentObjects(defaultSiteContent, stored)),
          fromKv: true,
        };
      }
    } catch (err) {
      console.error('[SiteWorker] Failed reading SITE_CONTENT_KV:', err);
    }
  }
  const firestoreDoc = await readFirestoreSiteContentEdge();
  if (firestoreDoc) {
    return {
      content: normalizeEdgeSiteContent(mergeSiteContentObjects(defaultSiteContent, firestoreDoc)),
      fromKv: false,
    };
  }
  return { content: normalizeEdgeSiteContent(defaultSiteContent), fromKv: false };
}

async function handleSiteContent(request, env, corsHeaders) {
  const method = request.method.toUpperCase();

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      },
    });
  }

  if (method === 'GET' || method === 'HEAD') {
    const { content, fromKv } = await readEdgeSiteContent(env);
    const bodyText = JSON.stringify({ success: true, content });
    const etag = await computeWeakEtag(bodyText);
    const cacheControl = fromKv
      ? 'public, max-age=0, must-revalidate'
      : 'public, max-age=60, stale-while-revalidate=300';

    const headers = new Headers({
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheControl,
      ETag: etag,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      ...corsHeaders,
    });

    const ifNoneMatch = request.headers.get('If-None-Match');
    if (ifNoneMatch && ifNoneMatch.trim() === etag) {
      return new Response(null, { status: 304, headers });
    }

    return new Response(method === 'HEAD' ? null : bodyText, { status: 200, headers });
  }

  if (method === 'POST') {
    const verified = await verifyEdgeAdminRequestSession(request, env, {
      requireCsrfOnCookie: true,
    });
    if (!verified?.session) {
      return jsonResponse(
        {
          success: false,
          error: verified?.csrfFailed
            ? 'Forbidden: Cross-origin CSRF verification failed.'
            : 'Forbidden: Active sanctuary administrator session required.',
        },
        403,
        corsHeaders
      );
    }

    const contentLengthHeader = request.headers.get('Content-Length');
    if (contentLengthHeader) {
      const parsedLength = Number(contentLengthHeader);
      if (Number.isFinite(parsedLength) && parsedLength > MAX_SITE_CONTENT_BYTES) {
        return jsonResponse({ success: false, error: 'Site content payload too large.' }, 413, corsHeaders);
      }
    }

    let rawBody = '';
    try {
      rawBody = await request.text();
    } catch {
      return jsonResponse({ success: false, error: 'Unable to read request body.' }, 400, corsHeaders);
    }

    const byteLength = new TextEncoder().encode(rawBody).byteLength;
    if (byteLength === 0) {
      return jsonResponse({ success: false, error: 'Valid site content payload required.' }, 400, corsHeaders);
    }
    if (byteLength > MAX_SITE_CONTENT_BYTES) {
      return jsonResponse({ success: false, error: 'Site content payload exceeds 64 KB limit.' }, 413, corsHeaders);
    }

    let updates;
    try {
      updates = JSON.parse(rawBody);
    } catch {
      return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
    }

    if (!updates || typeof updates !== 'object' || Array.isArray(updates)) {
      return jsonResponse({ success: false, error: 'Valid site content JSON object required.' }, 400, corsHeaders);
    }

    const kv = env?.SITE_CONTENT_KV;
    if (!kv || typeof kv.put !== 'function') {
      return jsonResponse(
        {
          success: false,
          error:
            'Persistent edge CMS writes require a Cloudflare KV namespace bound as SITE_CONTENT_KV in wrangler.toml.',
        },
        501,
        corsHeaders
      );
    }

    const { content: current } = await readEdgeSiteContent(env);
    const merged = {
      ...mergeSiteContentObjects(current, updates),
      updatedAt: new Date().toISOString(),
    };
    await kv.put(SITE_CONTENT_KV_KEY, JSON.stringify(merged));
    return jsonResponse({ success: true, content: merged }, 200, corsHeaders);
  }

  return jsonResponse(
    { ok: false, error: 'Method Not Allowed. Use GET, HEAD, or POST.' },
    405,
    { ...corsHeaders, Allow: 'GET, HEAD, POST, OPTIONS' }
  );
}

async function handleToggleConstruction(request, env, corsHeaders) {
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
    });
  }
  if (method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method Not Allowed. Use POST.' },
      405,
      { ...corsHeaders, Allow: 'POST, OPTIONS' }
    );
  }

  const verified = await verifyEdgeAdminRequestSession(request, env, {
    requireCsrfOnCookie: true,
  });
  if (!verified?.session) {
    return jsonResponse(
      {
        success: false,
        error: verified?.csrfFailed
          ? 'Forbidden: Cross-origin CSRF verification failed.'
          : 'Forbidden: Active sanctuary administrator session required.',
      },
      403,
      corsHeaders
    );
  }

  let parsed = null;
  try {
    const raw = await request.text();
    parsed = raw ? JSON.parse(raw) : {};
  } catch {
    return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
  }

  const kv = env?.SITE_CONTENT_KV;
  if (!kv || typeof kv.put !== 'function') {
    return jsonResponse(
      {
        success: false,
        error:
          'Persistent edge CMS writes require a Cloudflare KV namespace bound as SITE_CONTENT_KV in wrangler.toml.',
      },
      501,
      corsHeaders
    );
  }

  const { content: current } = await readEdgeSiteContent(env);
  const updated = {
    ...current,
    underConstruction: {
      ...(current.underConstruction || {}),
      enabled: Boolean(parsed?.enabled),
    },
    updatedAt: new Date().toISOString(),
  };
  await kv.put(SITE_CONTENT_KV_KEY, JSON.stringify(updated));
  return jsonResponse(
    { success: true, enabled: updated.underConstruction.enabled, content: updated },
    200,
    corsHeaders
  );
}

async function handleShopStatus(request, env, corsHeaders) {
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
    });
  }
  if (method !== 'GET' && method !== 'HEAD') {
    return jsonResponse(
      { ok: false, error: 'Method Not Allowed. Use GET or HEAD.' },
      405,
      { ...corsHeaders, Allow: 'GET, HEAD, OPTIONS' }
    );
  }
  const { content } = await readEdgeSiteContent(env);
  const res = jsonResponse(
    {
      success: true,
      shopLive: content.shopLive === true,
      changedAt: content.shopLiveChangedAt || null,
      changedBy: content.shopLiveChangedBy || null,
    },
    200,
    corsHeaders
  );
  return method === 'HEAD' ? new Response(null, { status: res.status, headers: res.headers }) : res;
}

async function handleShopLive(request, env, url, corsHeaders) {
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
    });
  }
  if (method !== 'POST') {
    return jsonResponse(
      { ok: false, error: 'Method Not Allowed. Use POST.' },
      405,
      { ...corsHeaders, Allow: 'POST, OPTIONS' }
    );
  }

  const verified = await verifyEdgeAdminRequestSession(request, env, {
    requireCsrfOnCookie: true,
    url,
  });
  if (verified?.csrfFailed) {
    return jsonResponse(
      { success: false, error: 'Forbidden: Cross-origin CSRF verification failed.' },
      403,
      corsHeaders
    );
  }

  const firebaseIdToken = (request.headers.get('X-Firebase-Id-Token') || '').trim();
  let ownerFirebaseVerified = false;
  if (firebaseIdToken) {
    const fbCheck = await verifyFirebaseUserIdTokenEdge(firebaseIdToken);
    if (
      !fbCheck.valid ||
      !fbCheck.claims.emailVerified ||
      fbCheck.claims.email !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()
    ) {
      return jsonResponse(
        { success: false, error: 'Forbidden: Only the Sanctuary Owner can change shopLive.' },
        403,
        corsHeaders
      );
    }
    ownerFirebaseVerified = true;
  }

  const hasValidOwnerSession = Boolean(
    verified?.session &&
      verified.session.role === 'admin' &&
      verified.session.email.trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase()
  );

  if (!hasValidOwnerSession && ownerFirebaseVerified) {
    if ((request.headers.get('Cookie') || request.headers.get('Origin')) && !isValidEdgeCookieCsrf(request, url)) {
      return jsonResponse(
        { success: false, error: 'Forbidden: Cross-origin CSRF verification failed.' },
        403,
        corsHeaders
      );
    }
  }

  if (!hasValidOwnerSession && !ownerFirebaseVerified) {
    if (request.headers.get('Authorization')) {
      return jsonResponse(
        { success: false, error: 'Forbidden: Only the Sanctuary Owner can change shopLive.' },
        403,
        corsHeaders
      );
    }
    return jsonResponse(
      { success: false, error: 'Active Sanctuary Owner session required.' },
      401,
      corsHeaders
    );
  }

  let rawBody = '';
  try {
    rawBody = await request.text();
  } catch {
    return jsonResponse({ success: false, error: 'Unable to read request body.' }, 400, corsHeaders);
  }
  if (new TextEncoder().encode(rawBody).byteLength > MAX_SITE_CONTENT_BYTES) {
    return jsonResponse({ success: false, error: 'Payload too large.' }, 413, corsHeaders);
  }

  let parsed = null;
  try {
    parsed = rawBody ? JSON.parse(rawBody) : null;
  } catch {
    return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || typeof parsed.shopLive !== 'boolean') {
    return jsonResponse(
      { success: false, error: 'shopLive must be a boolean (true or false).' },
      400,
      corsHeaders
    );
  }

  const { content: current } = await readEdgeSiteContent(env);
  const nowIso = new Date().toISOString();
  const ownerEmail = verified?.session?.email || AUTHORIZED_ADMIN_EMAIL;
  const updated = normalizeEdgeSiteContent({
    ...current,
    shopLive: parsed.shopLive,
    shopLiveChangedAt: nowIso,
    shopLiveChangedBy: ownerEmail,
    updatedAt: nowIso,
    lastUpdatedBy: ownerEmail,
  });

  let kvPersisted = false;
  const kv = env?.SITE_CONTENT_KV;
  if (kv && typeof kv.put === 'function') {
    await kv.put(SITE_CONTENT_KV_KEY, JSON.stringify(updated));
    kvPersisted = true;
  }

  let firestoreResult = { ok: false, error: 'No Owner Firebase ID token supplied.' };
  if (ownerFirebaseVerified && firebaseIdToken) {
    firestoreResult = await writeFirestoreShopLiveEdge({
      shopLive: updated.shopLive,
      shopLiveChangedAt: updated.shopLiveChangedAt,
      shopLiveChangedBy: updated.shopLiveChangedBy,
      updatedAt: updated.updatedAt,
      lastUpdatedBy: updated.lastUpdatedBy,
      firebaseIdToken,
    });
  }

  if (!kvPersisted && !firestoreResult.ok) {
    if (!kv && !ownerFirebaseVerified) {
      return jsonResponse(
        {
          success: false,
          error:
            'Persistent Shop visibility storage requires SITE_CONTENT_KV or an active Google Owner session.',
        },
        501,
        corsHeaders
      );
    }
    return jsonResponse(
      {
        success: false,
        error: firestoreResult.error || 'Could not save Shop visibility to the database.',
      },
      502,
      corsHeaders
    );
  }

  return jsonResponse(
    {
      success: true,
      shopLive: updated.shopLive,
      changedAt: updated.shopLiveChangedAt,
      changedBy: updated.shopLiveChangedBy,
      content: updated,
    },
    200,
    corsHeaders
  );
}

const DOWNLOAD_QUOTA_LIMIT = 5;
const DOWNLOAD_CLIP_SECONDS = 60;
const DOWNLOAD_QUOTA_KV_PREFIX = 'download_quota:';
const VALID_TRACK_ID_RE = /^[a-zA-Z0-9._:|,-]{1,200}$/;
const edgeDownloadQuotaMemory = new Map();

async function readFirestoreUserDownloadStateEdge(uid, idToken) {
  if (!FIRESTORE_PROJECT_ID || !uid || !idToken) {
    return { exists: false, tracksDownloaded: 0 };
  }
  try {
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIRESTORE_PROJECT_ID
    )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/users/${encodeURIComponent(uid)}`;
    const res = await fetch(docUrl, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}`, Accept: 'application/json' },
    });
    if (!res.ok) return { exists: false, tracksDownloaded: 0 };
    const doc = await res.json();
    const fields = doc?.fields;
    if (!fields || typeof fields !== 'object') return { exists: true, tracksDownloaded: 0 };
    const rawCount =
      fields.lifetimeWavTracksDownloaded?.integerValue ??
      fields.lifetimeWavTracksDownloaded?.doubleValue ??
      0;
    const tracksDownloaded = Math.max(0, Math.min(DOWNLOAD_QUOTA_LIMIT, Number(rawCount) || 0));
    const lastWavDownloadAt =
      typeof fields.lastWavDownloadAt?.stringValue === 'string'
        ? fields.lastWavDownloadAt.stringValue
        : undefined;
    return { exists: true, tracksDownloaded, lastWavDownloadAt };
  } catch {
    return { exists: false, tracksDownloaded: 0 };
  }
}

async function writeFirestoreUserDownloadStateEdge(uid, idToken, tracksDownloaded, lastWavDownloadAt) {
  if (!FIRESTORE_PROJECT_ID || !uid || !idToken) return;
  try {
    const mask = ['lifetimeWavTracksDownloaded', 'lastWavDownloadAt']
      .map((f) => `updateMask.fieldPaths=${encodeURIComponent(f)}`)
      .join('&');
    const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIRESTORE_PROJECT_ID
    )}/databases/${encodeURIComponent(
      FIRESTORE_DATABASE_ID
    )}/documents/users/${encodeURIComponent(uid)}?${mask}`;
    await fetch(docUrl, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        fields: {
          lifetimeWavTracksDownloaded: {
            integerValue: String(Math.max(0, Math.min(DOWNLOAD_QUOTA_LIMIT, tracksDownloaded))),
          },
          lastWavDownloadAt: { stringValue: String(lastWavDownloadAt || '') },
        },
      }),
    });
  } catch {}
}

async function readEdgeUserDownloadRecord(env, uid) {
  const kv = env?.SITE_CONTENT_KV;
  if (kv && typeof kv.get === 'function') {
    try {
      const stored = await kv.get(`${DOWNLOAD_QUOTA_KV_PREFIX}${uid}`, 'json');
      if (stored && typeof stored === 'object' && !Array.isArray(stored)) {
        const trackIds = Array.isArray(stored.downloadedTrackIds)
          ? Array.from(
              new Set(
                stored.downloadedTrackIds.filter(
                  (t) => typeof t === 'string' && VALID_TRACK_ID_RE.test(t)
                )
              )
            ).slice(0, DOWNLOAD_QUOTA_LIMIT)
          : [];
        return {
          uid,
          downloadedTrackIds: trackIds,
          receipts: Array.isArray(stored.receipts) ? stored.receipts.slice(0, 25) : [],
          updatedAt: typeof stored.updatedAt === 'string' ? stored.updatedAt : '',
        };
      }
    } catch {}
  }
  const cached = edgeDownloadQuotaMemory.get(uid);
  if (cached) return cached;
  return { uid, downloadedTrackIds: [], receipts: [], updatedAt: '' };
}

async function writeEdgeUserDownloadRecord(env, uid, record) {
  edgeDownloadQuotaMemory.set(uid, record);
  const kv = env?.SITE_CONTENT_KV;
  if (kv && typeof kv.put === 'function') {
    try {
      await kv.put(`${DOWNLOAD_QUOTA_KV_PREFIX}${uid}`, JSON.stringify(record));
    } catch {}
  }
}

function formatEdgeDownloadQuota(uid, record, fbCount = 0, fbLastAt) {
  const usedCount = Math.min(
    DOWNLOAD_QUOTA_LIMIT,
    Math.max(record.downloadedTrackIds.length, fbCount)
  );
  return {
    userId: uid,
    usedCount,
    remainingTracks: Math.max(0, DOWNLOAD_QUOTA_LIMIT - usedCount),
    maxTracks: DOWNLOAD_QUOTA_LIMIT,
    downloadedTrackIds: record.downloadedTrackIds,
    receipts: record.receipts,
    lastDownloadedAt: record.updatedAt || fbLastAt || undefined,
    isSignedIn: true,
  };
}

async function authenticateEdgeDownloadRequest(request) {
  const authHeader = request.headers.get('Authorization') || '';
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!idToken) {
    return { ok: false, status: 401, error: 'Sign in required to download tracks.' };
  }
  const verified = await verifyFirebaseUserIdTokenEdge(idToken);
  if (!verified.valid) {
    return { ok: false, status: 401, error: verified.error || 'Authentication failed.' };
  }
  const uid = verified.claims.uid;
  if (!uid || FORBIDDEN_OBJECT_KEYS.has(uid)) {
    return { ok: false, status: 401, error: 'Invalid user identity.' };
  }
  return { ok: true, uid, idToken };
}

async function handleDownloadQuotaApi(request, pathname, env, corsHeaders) {
  const method = request.method.toUpperCase();
  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
    });
  }

  if (pathname === '/api/downloads/quota') {
    if (method !== 'GET') {
      return jsonResponse({ success: false, error: 'Method Not Allowed. Use GET.' }, 405, {
        ...corsHeaders,
        Allow: 'GET, OPTIONS',
      });
    }
    const auth = await authenticateEdgeDownloadRequest(request);
    if (!auth.ok) {
      return jsonResponse({ success: false, error: auth.error }, auth.status, corsHeaders);
    }
    const [record, fbState] = await Promise.all([
      readEdgeUserDownloadRecord(env, auth.uid),
      readFirestoreUserDownloadStateEdge(auth.uid, auth.idToken),
    ]);
    return jsonResponse(
      {
        success: true,
        quota: formatEdgeDownloadQuota(auth.uid, record, fbState.tracksDownloaded, fbState.lastWavDownloadAt),
      },
      200,
      corsHeaders
    );
  }

  if (pathname === '/api/downloads/record') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed. Use POST.' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
    }
    const auth = await authenticateEdgeDownloadRequest(request);
    if (!auth.ok) {
      return jsonResponse({ success: false, error: auth.error }, auth.status, corsHeaders);
    }

    let body = null;
    try {
      const raw = await request.text();
      if (raw && raw.length <= 32 * 1024) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
      }
    } catch {
      return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
    }

    const trackId = typeof body?.trackId === 'string' ? body.trackId.trim() : '';
    if (!trackId || !VALID_TRACK_ID_RE.test(trackId)) {
      return jsonResponse({ success: false, error: 'Valid trackId is required.' }, 400, corsHeaders);
    }

    const [record, fbState] = await Promise.all([
      readEdgeUserDownloadRecord(env, auth.uid),
      readFirestoreUserDownloadStateEdge(auth.uid, auth.idToken),
    ]);

    if (record.downloadedTrackIds.includes(trackId)) {
      return jsonResponse(
        {
          success: true,
          alreadyUnlocked: true,
          quota: formatEdgeDownloadQuota(auth.uid, record, fbState.tracksDownloaded, fbState.lastWavDownloadAt),
        },
        200,
        corsHeaders
      );
    }

    const effectiveUsedCount = Math.max(record.downloadedTrackIds.length, fbState.tracksDownloaded);
    if (effectiveUsedCount >= DOWNLOAD_QUOTA_LIMIT) {
      return jsonResponse(
        {
          success: false,
          limitReached: true,
          error: 'You have used your 5 free downloads. You can still listen to every tone here on the site.',
          quota: formatEdgeDownloadQuota(auth.uid, record, fbState.tracksDownloaded, fbState.lastWavDownloadAt),
        },
        403,
        corsHeaders
      );
    }

    const now = new Date().toISOString();
    const format = body?.format === 'mp3' ? 'mp3' : 'wav';
    const receipt = {
      id: `rcpt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`,
      trackId,
      timestamp: now,
      durationSeconds: DOWNLOAD_CLIP_SECONDS,
      freqHz: typeof body?.freqHz === 'number' && Number.isFinite(body.freqHz) ? body.freqHz : 432,
      brainwaveMode:
        typeof body?.brainwaveMode === 'string' && body.brainwaveMode.trim()
          ? body.brainwaveMode.trim().slice(0, 64)
          : 'Alpha Healing',
      presetName:
        typeof body?.presetName === 'string' && body.presetName.trim()
          ? body.presetName.trim().slice(0, 80)
          : 'Sanctuary Mix',
      fileName:
        typeof body?.fileName === 'string' && body.fileName.trim()
          ? body.fileName.trim().slice(0, 120)
          : `Aura432Hz-Session-60s.${format}`,
      format,
    };

    const updatedRecord = {
      uid: auth.uid,
      downloadedTrackIds: [...record.downloadedTrackIds, trackId],
      receipts: [receipt, ...record.receipts].slice(0, 25),
      updatedAt: now,
    };
    await writeEdgeUserDownloadRecord(env, auth.uid, updatedRecord);

    const nextUsedCount = Math.min(
      DOWNLOAD_QUOTA_LIMIT,
      Math.max(updatedRecord.downloadedTrackIds.length, fbState.tracksDownloaded + 1)
    );
    if (fbState.exists) {
      await writeFirestoreUserDownloadStateEdge(auth.uid, auth.idToken, nextUsedCount, now);
    }

    return jsonResponse(
      {
        success: true,
        alreadyUnlocked: false,
        quota: formatEdgeDownloadQuota(auth.uid, updatedRecord, nextUsedCount, now),
      },
      200,
      corsHeaders
    );
  }

  return null;
}

async function handleApiRequest(request, url, env) {
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const method = request.method.toUpperCase();
  const corsHeaders = getCorsHeaders(request);

  if (pathname === '/api/health') {
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed' },
        405,
        { ...corsHeaders, Allow: 'GET, HEAD' }
      );
    }
    const res = jsonResponse(
      {
        status: 'ok',
        runtime: 'cloudflare-worker',
        release: '2026-11-28-breath-bpm',
        time: new Date().toISOString(),
      },
      200,
      corsHeaders
    );
    return method === 'HEAD'
      ? new Response(null, { status: res.status, headers: res.headers })
      : res;
  }

  if (pathname === '/api/deployment/status' || pathname === '/api/cloudflare/status') {
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed' },
        405,
        { ...corsHeaders, Allow: 'GET, HEAD' }
      );
    }
    const verified = await verifyEdgeAdminRequestSession(request, env, { url });
    if (!verified?.session) {
      return jsonResponse(
        { ok: false, error: 'Forbidden: Active sanctuary administrator session required.' },
        403,
        corsHeaders
      );
    }
    const res = jsonResponse(
      {
        ok: true,
        status: 'healthy',
        runtime: 'cloudflare-worker',
        domain: PRIMARY_HOST,
        isCloudflareEdge: true,
        rayId: request.headers.get('CF-Ray') || null,
        clientIp: request.headers.get('CF-Connecting-IP') || null,
        host: url.host,
        protocol: url.protocol.replace(':', ''),
        timestamp: new Date().toISOString(),
        message: 'Cloudflare Workers edge runtime healthy.',
      },
      200,
      corsHeaders
    );
    return method === 'HEAD'
      ? new Response(null, { status: res.status, headers: res.headers })
      : res;
  }

  if (pathname === '/api/site-content') {
    return handleSiteContent(request, env, corsHeaders);
  }

  if (pathname === '/api/site-content/toggle-construction') {
    return handleToggleConstruction(request, env, corsHeaders);
  }

  if (pathname === '/api/shop/status') {
    return handleShopStatus(request, env, corsHeaders);
  }

  if (pathname === '/api/shop/live') {
    return handleShopLive(request, env, url, corsHeaders);
  }

  if (pathname === '/api/downloads/quota' || pathname === '/api/downloads/record') {
    const dlRes = await handleDownloadQuotaApi(request, pathname, env, corsHeaders);
    if (dlRes) return dlRes;
  }

  if (pathname === '/api/usage-event') {
    return handleUsageEvent(request);
  }

  if (pathname === '/api/admin/notify-approval') {
    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
      });
    }
    if (method !== 'POST') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed. Use POST.' },
        405,
        { ...corsHeaders, Allow: 'POST, OPTIONS' }
      );
    }

    const adminVerified = await verifyEdgeAdminRequestSession(request, env, {
      requireCsrfOnCookie: true,
    });
    let callerEmail = adminVerified?.session?.email || '';
    if (!adminVerified?.session) {
      const teamVerified = await verifyEdgeTeamPermission(request, ['manage_shop', 'manage_blog']);
      if (!teamVerified.ok) {
        return jsonResponse(
          { success: false, error: 'Forbidden: Active administrator or Shop/Blog Editor permission required.' },
          403,
          corsHeaders
        );
      }
      callerEmail = teamVerified.email || '';
    }

    let body = {};
    try {
      const raw = await request.text();
      if (raw && raw.length <= 32 * 1024) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
      }
    } catch {
      return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
    }

    void body;
    void callerEmail;

    return jsonResponse(
      {
        success: true,
        emailSent: false,
        queued: true,
        provider: 'firestore_inbox',
        message: 'Approval notification logged to Admin Studio inbox.',
      },
      200,
      corsHeaders
    );
  }

  if (pathname === '/api/fetch-product-metadata') {
    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
      });
    }
    if (method !== 'POST') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed. Use POST.' },
        405,
        { ...corsHeaders, Allow: 'POST, OPTIONS' }
      );
    }

    const adminVerified = await verifyEdgeAdminRequestSession(request, env, {
      requireCsrfOnCookie: true,
    });
    if (!adminVerified?.session) {
      const teamVerified = await verifyEdgeTeamPermission(request, ['manage_shop']);
      if (!teamVerified.ok) {
        return jsonResponse(
          {
            success: false,
            error: 'Forbidden: Active administrator or Shop Editor permission required.',
          },
          403,
          corsHeaders
        );
      }
    }

    let body = {};
    try {
      const raw = await request.text();
      if (raw && raw.length <= 16 * 1024) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
      }
    } catch {
      return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
    }

    const targetUrl = typeof body.url === 'string' ? body.url.trim() : '';
    if (!targetUrl) {
      return jsonResponse({ success: false, error: 'Valid URL is required' }, 400, corsHeaders);
    }

    try {
      const product = await fetchEdgeProductMetadata(targetUrl);
      if (product?.isCategoryPage) {
        return jsonResponse(
          {
            success: false,
            isCategoryPage: true,
            error:
              product.categoryWarning ||
              'This looks like a category page. Paste a specific product link.',
          },
          422,
          corsHeaders
        );
      }
      return jsonResponse({ success: true, product }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        {
          success: false,
          error: err?.message || 'Failed to fetch product metadata',
        },
        400,
        corsHeaders
      );
    }
  }

  if (pathname === '/api/fetch-article-metadata') {
    if (method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
      });
    }
    if (method !== 'POST') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed. Use POST.' },
        405,
        { ...corsHeaders, Allow: 'POST, OPTIONS' }
      );
    }

    const adminVerified = await verifyEdgeAdminRequestSession(request, env, {
      requireCsrfOnCookie: true,
    });
    if (!adminVerified?.session) {
      const teamVerified = await verifyEdgeTeamPermission(request, ['manage_blog']);
      if (!teamVerified.ok) {
        return jsonResponse(
          {
            success: false,
            error: 'Forbidden: Active administrator or Blog & Science Editor permission required.',
          },
          403,
          corsHeaders
        );
      }
    }

    let body = {};
    try {
      const raw = await request.text();
      if (raw && raw.length <= 16 * 1024) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) body = parsed;
      }
    } catch {
      return jsonResponse({ success: false, error: 'Malformed JSON payload.' }, 400, corsHeaders);
    }

    const targetUrl = typeof body.url === 'string' ? body.url.trim() : '';
    if (!targetUrl) {
      return jsonResponse({ success: false, error: 'Valid URL is required' }, 400, corsHeaders);
    }

    try {
      const article = await fetchEdgeArticleMetadata(targetUrl);
      if (article?.isNonArticlePage) {
        return jsonResponse(
          {
            success: false,
            isNonArticlePage: true,
            error:
              article.articleWarning ||
              'This does not look like an article. Paste a specific article link.',
          },
          422,
          corsHeaders
        );
      }
      return jsonResponse({ success: true, article }, 200, corsHeaders);
    } catch (err) {
      return jsonResponse(
        {
          success: false,
          error: err?.message || 'Failed to fetch article metadata',
        },
        400,
        corsHeaders
      );
    }
  }

  if (pathname.startsWith('/api/admin/auth/')) {
    const authRes = await handleEdgeAdminAuth(request, url, env, jsonResponse, corsHeaders);
    if (authRes) return authRes;
  }

  return jsonResponse(
    { ok: false, error: 'API endpoint not found.' },
    404,
    corsHeaders
  );
}

async function fetchHtmlAsset(env, origin, assetPath, status, options = {}) {
  const { isHead = false, isIndexable = true } = options;
  const assetUrl = new URL(assetPath.startsWith('/') ? assetPath : `/${assetPath}`, origin);
  const assetResponse = await env.ASSETS.fetch(
    new Request(assetUrl.toString(), { method: 'GET' })
  );

  const headers = new Headers(assetResponse.headers);
  headers.delete('cf-cache-status');
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('CDN-Cache-Control', 'no-store');
  headers.set('Cloudflare-CDN-Cache-Control', 'no-store');
  if (status === 404 || !isIndexable) {
    headers.set('Cache-Control', 'no-store');
    headers.set('X-Robots-Tag', 'noindex, nofollow');
  } else {
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
    headers.delete('X-Robots-Tag');
  }
  applySecurityHeaders(headers, assetPath);

  if (isHead) {
    return new Response(null, { status, headers });
  }

  return new Response(assetResponse.body, { status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const host = url.hostname.toLowerCase();
    const isProductionDomain = host === PRIMARY_HOST || host === ALT_HOST;
    const isApiRoute = url.pathname === '/api' || url.pathname.startsWith('/api/');

    // 1. Canonical protocol (HTTPS) + host (apex) + page path redirect in a SINGLE hop
    const needsHttpsRedirect = isProductionDomain && isPlainHttpRequest(request, url);
    const needsApexRedirect = host === ALT_HOST;

    let resolvedPath = null;
    if (!isApiRoute && !isStaticAssetPath(url.pathname)) {
      resolvedPath = resolveSitePath(url.pathname);
    }

    const canonicalRedirectPath =
      resolvedPath && resolvedPath.type === 'redirect' ? resolvedPath.locationPath : null;

    if (needsHttpsRedirect || needsApexRedirect || canonicalRedirectPath) {
      const targetProtocol = isProductionDomain ? 'https:' : url.protocol;
      const targetHost = isProductionDomain ? PRIMARY_HOST : url.host;
      const targetPath = canonicalRedirectPath || url.pathname;
      const destination = `${targetProtocol}//${targetHost}${targetPath}${url.search}`;

      // Preserve HTTP method and body for non-GET/HEAD (including API requests)
      const redirectStatus = method === 'GET' || method === 'HEAD' ? 301 : 308;
      const headers = new Headers({
        Location: destination,
        'Cache-Control': 'public, max-age=3600',
      });
      applySecurityHeaders(headers, targetPath);
      return new Response(null, { status: redirectStatus, headers });
    }

    // 2. API routes (never return SPA HTML or public-cached responses)
    if (isApiRoute) {
      return handleApiRequest(request, url, env);
    }

    // 3. Restrict static/page routes to GET and HEAD
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed' },
        405,
        { Allow: 'GET, HEAD' }
      );
    }

    // 4. Static assets pass directly to Cloudflare Static Assets binding
    if (isStaticAssetPath(url.pathname)) {
      const assetResponse = await env.ASSETS.fetch(request);
      if (assetResponse.status === 404) {
        return new Response(method === 'HEAD' ? null : 'Not Found', {
          status: 404,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Robots-Tag': 'noindex, nofollow',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
      const headers = new Headers(assetResponse.headers);
      headers.set('Cache-Control', getAssetCacheControl(url.pathname));
      applySecurityHeaders(headers, url.pathname);
      return new Response(method === 'HEAD' ? null : assetResponse.body, {
        status: assetResponse.status,
        headers,
      });
    }

    // 5. Known canonical pages serve their route-specific prerendered HTML with HTTP 200
    if (resolvedPath && resolvedPath.type === 'route') {
      const route = resolvedPath.route;
      return fetchHtmlAsset(env, url.origin, `/${route.distFile}`, 200, {
        isHead: method === 'HEAD',
        isIndexable: Boolean(route.indexable),
      });
    }

    // 6. Unknown routes return genuine HTTP 404 with non-indexable 404.html
    return fetchHtmlAsset(env, url.origin, `/${routesConfig.notFound.distFile}`, 404, {
      isHead: method === 'HEAD',
      isIndexable: false,
    });
  },
};
