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
import { resolveSitePath } from '../src/config/htmlMetadata.mjs';

const PRIMARY_HOST = 'aura432hz.com';
const ALT_HOST = 'www.aura432hz.com';
const MAX_USAGE_EVENT_BYTES = 16 * 1024;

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
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type, Authorization',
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

async function handleApiRequest(request, url) {
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  if (pathname === '/api/health') {
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse(
        { ok: false, error: 'Method Not Allowed' },
        405,
        { Allow: 'GET, HEAD' }
      );
    }
    const res = jsonResponse({
      status: 'ok',
      runtime: 'cloudflare-worker',
      time: new Date().toISOString(),
    });
    return method === 'HEAD'
      ? new Response(null, { status: res.status, headers: res.headers })
      : res;
  }

  if (pathname === '/api/usage-event') {
    return handleUsageEvent(request);
  }

  return jsonResponse(
    { ok: false, error: 'API endpoint not found.' },
    404,
    getCorsHeaders(request)
  );
}

async function fetchHtmlAsset(env, origin, assetPath, status, options = {}) {
  const { isHead = false, isIndexable = true } = options;
  const assetUrl = new URL(assetPath.startsWith('/') ? assetPath : `/${assetPath}`, origin);
  const assetResponse = await env.ASSETS.fetch(
    new Request(assetUrl.toString(), { method: 'GET' })
  );

  const headers = new Headers(assetResponse.headers);
  headers.set('Content-Type', 'text/html; charset=utf-8');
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
      return handleApiRequest(request, url);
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
