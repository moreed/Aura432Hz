/**
 * Aura 432Hz Sanctuary — Edge-Native Admin Authentication Handler
 *
 * Runs natively in Cloudflare Workers (and Node.js 22+ for verification tests)
 * using Web Crypto (crypto.subtle) with zero filesystem dependency:
 * - Cryptographic RS256 verification of Firebase ID tokens via Google's official JWKS
 * - Constant-time verification of env.ADMIN_PASSCODE (with quote & placeholder normalization)
 * - First-run salted PBKDF2-SHA256 claim flow when ADMIN_PASSCODE is unset
 * - Stateless HMAC-SHA256 signed Bearer session tokens (works across edge isolates)
 * - Per-IP failed-attempt throttling and strict Cache-Control: no-store responses
 */

import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };

export const AUTHORIZED_ADMIN_EMAIL = 'moreed.raouf@gmail.com';
export const ADMIN_SESSION_COOKIE_NAME = 'aura_admin_session';
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const MAX_FAILED_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const PBKDF2_ITERATIONS = 100000;

const FIREBASE_PROJECT_ID =
  typeof firebaseConfig?.projectId === 'string' && firebaseConfig.projectId.trim()
    ? firebaseConfig.projectId.trim()
    : null;

const FIREBASE_JWKS_URL =
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

const PLACEHOLDER_ENV_PASSCODES = new Set([
  '',
  '""',
  "''",
  'MY_ADMIN_PASSCODE',
  'YOUR_ADMIN_PASSCODE',
  'ADMIN_PASSCODE',
  'ADMIN_TOTP_SECRET',
  'CHANGE_ME',
  'CHANGEME',
  'REPLACE_ME',
  'PLACEHOLDER',
  'NONE',
  'NULL',
  'UNDEFINED',
]);

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;
const TOTP_DRIFT_WINDOW = 1;
const GENERIC_INVALID_CREDENTIALS_MSG = 'Invalid credentials. Please check your details and try again.';

const textEncoder = new TextEncoder();
const textDecoder = new TextDecoder();

// Ephemeral per-isolate fallback signing key (lazily initialized at request time, never in global scope)
let ephemeralIsolateSecret = null;

function getEphemeralIsolateSecret() {
  if (!ephemeralIsolateSecret) {
    ephemeralIsolateSecret = crypto.getRandomValues(new Uint8Array(32));
  }
  return ephemeralIsolateSecret;
}

// Isolate-local state for rate limiting, revocations, TOTP replay tracking, cached Google JWKS, and optional first-run claim
const failedAttemptsByIp = new Map();
const revokedTokenIds = new Set();
const lastAcceptedTotpStepBySecret = new Map();
let cachedJwks = null;
let claimedLocalRecord = null;

function logEdgeSecurityEvent(event, meta = {}) {
  try {
    console.info(
      JSON.stringify({
        ts: new Date().toISOString(),
        scope: 'edge_admin_auth',
        event,
        ...meta,
      })
    );
  } catch {
    // Non-blocking audit log
  }
}

function bytesToBase64Url(bytes) {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(segment) {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson(segment) {
  try {
    return JSON.parse(textDecoder.decode(base64UrlToBytes(segment)));
  } catch {
    return null;
  }
}

function constantTimeEqualBytes(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

async function constantTimeEqualStrings(a, b) {
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', textEncoder.encode(String(a))),
    crypto.subtle.digest('SHA-256', textEncoder.encode(String(b))),
  ]);
  return constantTimeEqualBytes(new Uint8Array(hashA), new Uint8Array(hashB));
}

function normalizeEnvSecret(raw) {
  if (typeof raw !== 'string') return null;

  let val = raw.trim();
  if (
    val.length >= 2 &&
    ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'")))
  ) {
    val = val.slice(1, -1).trim();
  }

  if (!val || PLACEHOLDER_ENV_PASSCODES.has(val.toUpperCase())) {
    return null;
  }
  return val;
}

function getEnvPasscode(env) {
  return normalizeEnvSecret(env?.ADMIN_PASSCODE);
}

function getEnvTotpSecret(env) {
  const raw = normalizeEnvSecret(env?.ADMIN_TOTP_SECRET);
  if (!raw) return null;
  const cleaned = raw.replace(/[\s-]+/g, '').toUpperCase();
  if (cleaned.length < 16 || !/^[A-Z2-7]+=*$/.test(cleaned)) {
    return null;
  }
  return cleaned;
}

function base32DecodeBytes(base32) {
  const cleaned = String(base32 || '').replace(/=+$/, '').replace(/\s+/g, '').toUpperCase();
  let bits = '';
  for (let i = 0; i < cleaned.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]);
    if (idx === -1) continue;
    bits += idx.toString(2).padStart(5, '0');
  }
  const bytes = new Uint8Array(Math.floor(bits.length / 8));
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(bits.slice(i * 8, i * 8 + 8), 2);
  }
  return bytes;
}

export async function generateEdgeTotpCode(secretBase32, timeStep = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS)) {
  const keyBytes = base32DecodeBytes(secretBase32);
  const hmacKey = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-1' },
    false,
    ['sign']
  );

  const counterBuf = new ArrayBuffer(8);
  const view = new DataView(counterBuf);
  const high = Math.floor(timeStep / 0x100000000);
  const low = timeStep >>> 0;
  view.setUint32(0, high, false);
  view.setUint32(4, low, false);

  const hmacBuf = await crypto.subtle.sign('HMAC', hmacKey, counterBuf);
  const hmac = new Uint8Array(hmacBuf);
  const offset = hmac[hmac.length - 1] & 0x0f;
  const codeInt =
    (((hmac[offset] & 0x7f) << 24) |
      ((hmac[offset + 1] & 0xff) << 16) |
      ((hmac[offset + 2] & 0xff) << 8) |
      (hmac[offset + 3] & 0xff)) %
    10 ** TOTP_DIGITS;

  return String(codeInt).padStart(TOTP_DIGITS, '0');
}

async function verifyEdgeTotpCode(inputCode, secretBase32) {
  const clean = String(inputCode || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean)) {
    return { valid: false, replayed: false };
  }

  const currentStep = Math.floor(Date.now() / 1000 / TOTP_STEP_SECONDS);
  const secretKeyBuf = await crypto.subtle.digest('SHA-256', textEncoder.encode(secretBase32));
  const secretKey = bytesToBase64Url(new Uint8Array(secretKeyBuf));
  const lastStep = lastAcceptedTotpStepBySecret.get(secretKey) ?? -1;

  for (let delta = -TOTP_DRIFT_WINDOW; delta <= TOTP_DRIFT_WINDOW; delta++) {
    const candidateStep = currentStep + delta;
    const expected = await generateEdgeTotpCode(secretBase32, candidateStep);
    if (await constantTimeEqualStrings(clean, expected)) {
      if (candidateStep <= lastStep) {
        return { valid: false, replayed: true };
      }
      lastAcceptedTotpStepBySecret.set(secretKey, candidateStep);
      return { valid: true, replayed: false, matchedStep: candidateStep };
    }
  }

  return { valid: false, replayed: false };
}

async function derivePbkdf2Hash(secret, saltBytes) {
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    textEncoder.encode(secret),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );
  return new Uint8Array(bits);
}

async function getSessionHmacKey(env) {
  const secretSource =
    (typeof env?.ADMIN_SESSION_SECRET === 'string' && env.ADMIN_SESSION_SECRET.trim()) ||
    getEnvPasscode(env) ||
    null;

  const keyBytes = secretSource
    ? new Uint8Array(await crypto.subtle.digest('SHA-256', textEncoder.encode(`aura432-session:${secretSource}`)))
    : getEphemeralIsolateSecret();

  return crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

async function createSignedAdminSession(email, env) {
  const now = Date.now();
  const expiresAt = now + SESSION_TTL_MS;
  const verifiedAt = new Date(now).toISOString();
  const jti = bytesToBase64Url(crypto.getRandomValues(new Uint8Array(16)));

  const payload = {
    email,
    role: 'admin',
    verifiedAt,
    expiresAt,
    jti,
  };

  const payloadB64 = bytesToBase64Url(textEncoder.encode(JSON.stringify(payload)));
  const hmacKey = await getSessionHmacKey(env);
  const sigBuf = await crypto.subtle.sign('HMAC', hmacKey, textEncoder.encode(payloadB64));
  const sigB64 = bytesToBase64Url(new Uint8Array(sigBuf));

  return {
    token: `${payloadB64}.${sigB64}`,
    email,
    role: 'admin',
    verifiedAt,
    expiresAt,
  };
}

export function extractBearerToken(authHeader) {
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length >= 32 ? token : null;
}

export function parseEdgeCookieValue(cookieHeader, cookieName) {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const segments = cookieHeader.split(';');
  for (const segment of segments) {
    const eqIdx = segment.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = segment.slice(0, eqIdx).trim();
    if (key !== cookieName) continue;
    const rawVal = segment.slice(eqIdx + 1).trim();
    if (!rawVal) return null;
    try {
      const decoded = decodeURIComponent(rawVal).trim();
      return decoded.length >= 32 ? decoded : null;
    } catch {
      return rawVal.length >= 32 ? rawVal : null;
    }
  }
  return null;
}

export function isEdgeHttpsRequest(request, url) {
  const cfVisitor = request.headers.get('CF-Visitor') || '';
  if (cfVisitor.includes('"scheme":"https"')) return true;
  const forwardedProto = (request.headers.get('X-Forwarded-Proto') || '').split(',')[0].trim().toLowerCase();
  if (forwardedProto === 'https') return true;
  if (forwardedProto === 'http') return false;
  return url.protocol === 'https:';
}

export function buildEdgeAdminSessionCookieHeader(token, isHttps) {
  const encoded = encodeURIComponent(token);
  if (isHttps) {
    return `${ADMIN_SESSION_COOKIE_NAME}=${encoded}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
  }
  return `${ADMIN_SESSION_COOKIE_NAME}=${encoded}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function buildEdgeClearAdminSessionCookieHeader(isHttps) {
  if (isHttps) {
    return `${ADMIN_SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`;
  }
  return `${ADMIN_SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export function isValidEdgeCookieCsrf(request, url) {
  const expectedHost = (request.headers.get('X-Forwarded-Host') || url.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const originRaw = (request.headers.get('Origin') || '').trim();
  const xRequestedWith = (request.headers.get('X-Requested-With') || '').trim();

  if (originRaw) {
    let originHost = '';
    try {
      originHost = new URL(originRaw).host.toLowerCase();
    } catch {
      return false;
    }
    const allowedOriginHosts = new Set([
      expectedHost,
      'aura432hz.com',
      'www.aura432hz.com',
      'localhost:3000',
      '127.0.0.1:3000',
    ]);
    const isPreviewHost = /^ais-(dev|pre)-[a-z0-9-]+\.europe-west1\.run\.app$/i.test(originHost);
    return allowedOriginHosts.has(originHost) || isPreviewHost;
  }

  return xRequestedWith.toLowerCase() === 'xmlhttprequest';
}

async function verifyRawEdgeAdminToken(token, env) {
  if (!token) return null;

  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  let sigBytes;
  try {
    sigBytes = base64UrlToBytes(sigB64);
  } catch {
    return null;
  }

  const hmacKey = await getSessionHmacKey(env);
  const validSig = await crypto.subtle.verify('HMAC', hmacKey, sigBytes, textEncoder.encode(payloadB64));
  if (!validSig) return null;

  const payload = decodeBase64UrlJson(payloadB64);
  if (
    !payload ||
    typeof payload.email !== 'string' ||
    payload.role !== 'admin' ||
    typeof payload.expiresAt !== 'number' ||
    typeof payload.jti !== 'string'
  ) {
    return null;
  }
  if (payload.expiresAt <= Date.now()) return null;
  if (revokedTokenIds.has(payload.jti)) return null;
  if (payload.email.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) return null;

  return {
    token,
    email: payload.email,
    role: 'admin',
    verifiedAt: typeof payload.verifiedAt === 'string' ? payload.verifiedAt : new Date().toISOString(),
    expiresAt: payload.expiresAt,
    jti: payload.jti,
  };
}

export async function verifyEdgeAdminBearerToken(authHeader, env) {
  const token = extractBearerToken(authHeader);
  return verifyRawEdgeAdminToken(token, env);
}

export async function verifyEdgeAdminRequestSession(request, env, options = {}) {
  const { requireCsrfOnCookie = false, url = null } = options;
  const bearerToken = extractBearerToken(request.headers.get('Authorization'));
  if (bearerToken) {
    const session = await verifyRawEdgeAdminToken(bearerToken, env);
    if (!session) return null;
    return { session, source: 'bearer' };
  }

  const cookieToken = parseEdgeCookieValue(request.headers.get('Cookie'), ADMIN_SESSION_COOKIE_NAME);
  if (!cookieToken) return null;

  const session = await verifyRawEdgeAdminToken(cookieToken, env);
  if (!session) return null;

  if (requireCsrfOnCookie) {
    const reqUrl = url || new URL(request.url);
    if (!isValidEdgeCookieCsrf(request, reqUrl)) {
      return { session: null, source: 'cookie', csrfFailed: true };
    }
  }

  return { session, source: 'cookie' };
}

function checkRateLimit(clientIp) {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(clientIp);
  if (!entry) return { allowed: true };
  if (now >= entry.resetAt) {
    failedAttemptsByIp.delete(clientIp);
    return { allowed: true };
  }
  if (entry.count >= MAX_FAILED_ATTEMPTS) {
    return {
      allowed: false,
      retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000)),
    };
  }
  return { allowed: true };
}

function recordFailedAttempt(clientIp) {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(clientIp);
  if (!entry || now >= entry.resetAt) {
    failedAttemptsByIp.set(clientIp, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(clientIp) {
  failedAttemptsByIp.delete(clientIp);
}

async function getFirebaseJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && now < cachedJwks.expiresAt) {
    return cachedJwks.keys;
  }

  const res = await fetch(FIREBASE_JWKS_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Firebase public signing keys (HTTP ${res.status}).`);
  }

  const data = await res.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  cachedJwks = { keys, expiresAt: now + maxAgeSec * 1000 };
  return keys;
}

export async function verifyFirebaseUserIdTokenEdge(idToken) {
  if (!FIREBASE_PROJECT_ID) {
    return { valid: false, error: 'Firebase project configuration is unavailable on this server.' };
  }
  if (!idToken || typeof idToken !== 'string') {
    return { valid: false, error: 'Firebase ID token is required.' };
  }

  const parts = idToken.trim().split('.');
  if (parts.length !== 3) {
    return { valid: false, error: 'Invalid Firebase authentication token format.' };
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson(headerB64);
  const payload = decodeBase64UrlJson(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return { valid: false, error: 'Unsupported or malformed Firebase token header.' };
  }

  let keys = await getFirebaseJwks(false);
  let jwk = keys.find((k) => k && k.kid === header.kid && k.kty === 'RSA');
  if (!jwk) {
    keys = await getFirebaseJwks(true);
    jwk = keys.find((k) => k && k.kid === header.kid && k.kty === 'RSA');
  }
  if (!jwk) {
    return { valid: false, error: 'Firebase token signing key could not be verified.' };
  }

  let signatureValid = false;
  try {
    const publicKey = await crypto.subtle.importKey(
      'jwk',
      jwk,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false,
      ['verify']
    );
    signatureValid = await crypto.subtle.verify(
      'RSASSA-PKCS1-v1_5',
      publicKey,
      base64UrlToBytes(signatureB64),
      textEncoder.encode(`${headerB64}.${payloadB64}`)
    );
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    return { valid: false, error: 'Firebase authentication token signature verification failed.' };
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expectedIssuer = `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`;
  if (payload.aud !== FIREBASE_PROJECT_ID || payload.iss !== expectedIssuer) {
    return { valid: false, error: 'Firebase token does not belong to this sanctuary project.' };
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    return { valid: false, error: 'Firebase token is missing a valid user subject.' };
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    return { valid: false, error: 'Google sign-in session expired. Please sign in again.' };
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    return { valid: false, error: 'Firebase token issue timestamp is invalid.' };
  }
  if (typeof payload.auth_time === 'number' && payload.auth_time > nowSec + 300) {
    return { valid: false, error: 'Firebase token authentication timestamp is invalid.' };
  }
  if (typeof payload.email !== 'string' || !payload.email.trim()) {
    return { valid: false, error: 'A valid email address is required for sanctuary access.' };
  }

  return {
    valid: true,
    claims: {
      uid: payload.sub,
      email: payload.email.trim().toLowerCase(),
      emailVerified: payload.email_verified === true,
    },
  };
}

async function verifyFirebaseIdTokenEdge(idToken) {
  const verified = await verifyFirebaseUserIdTokenEdge(idToken);
  if (!verified.valid) return verified;
  if (!verified.claims.emailVerified) {
    return {
      valid: false,
      error: 'A verified Google email address is required for sanctuary administrator access.',
    };
  }
  if (verified.claims.email !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return {
      valid: false,
      error: 'Access denied. This Google account is not authorized for sanctuary administrator access.',
    };
  }
  return {
    valid: true,
    claims: {
      uid: verified.claims.uid,
      email: AUTHORIZED_ADMIN_EMAIL,
      emailVerified: true,
    },
  };
}

const DEFAULT_EDGE_FIRESTORE_DATABASE_ID =
  'ai-studio-aura432hzhealing-85fbf363-4de8-4570-b8b7-2edc94e71319';

export async function verifyEdgeTeamPermission(request, requiredPermissions) {
  const token = extractBearerToken(request.headers.get('Authorization'));
  if (!token) return { ok: false, error: 'Missing Bearer authentication token.' };

  const verified = await verifyFirebaseUserIdTokenEdge(token);
  if (!verified.valid) return { ok: false, error: verified.error };

  const { uid, email, emailVerified } = verified.claims;
  if (emailVerified && email === AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return { ok: true, uid, email, role: 'admin', permissions: requiredPermissions };
  }

  const dbId =
    (typeof firebaseConfig?.firestoreDatabaseId === 'string' && firebaseConfig.firestoreDatabaseId.trim()) ||
    DEFAULT_EDGE_FIRESTORE_DATABASE_ID;
  const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(dbId)}/documents`;

  const extractPerms = (fields) => {
    if (!fields || typeof fields !== 'object') return null;
    const role = (fields.role?.stringValue || '').trim().toLowerCase();
    const status = (fields.status?.stringValue || 'active').trim().toLowerCase();
    if (role !== 'team' || status === 'suspended') return null;
    const values = fields.permissions?.arrayValue?.values;
    if (!Array.isArray(values)) return [];
    return values.map((v) => (typeof v?.stringValue === 'string' ? v.stringValue : '')).filter(Boolean);
  };

  try {
    const userRes = await fetch(`${baseDocUrl}/users/${encodeURIComponent(uid)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (userRes.ok) {
      const userDoc = await userRes.json();
      const perms = extractPerms(userDoc?.fields);
      if (perms && requiredPermissions.some((reqPerm) => perms.includes(reqPerm))) {
        return { ok: true, uid, email, role: 'team', permissions: perms };
      }
    }

    const emailDocId = emailVerified ? email.replace(/[^a-z0-9._-]/g, '_').slice(0, 120) : '';
    if (emailDocId) {
      const inviteRes = await fetch(`${baseDocUrl}/team_invites/${encodeURIComponent(emailDocId)}`, {
        method: 'GET',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      });
      if (inviteRes.ok) {
        const inviteDoc = await inviteRes.json();
        const perms = extractPerms(inviteDoc?.fields);
        if (perms && requiredPermissions.some((reqPerm) => perms.includes(reqPerm))) {
          return { ok: true, uid, email, role: 'team', permissions: perms };
        }
      }
    }
  } catch {}

  return { ok: false, error: 'Forbidden: Missing required team staff permission.' };
}

async function readJsonBody(request) {
  try {
    const raw = await request.text();
    if (!raw || raw.length > 32 * 1024) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export async function handleEdgeAdminAuth(request, url, env, jsonResponse, corsHeaders) {
  const pathname = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  const method = request.method.toUpperCase();
  const clientIp =
    request.headers.get('CF-Connecting-IP') ||
    request.headers.get('X-Forwarded-For')?.split(',')[0]?.trim() ||
    'edge-client';

  if (method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        ...corsHeaders,
        'Cache-Control': 'no-store',
      },
    });
  }

  // GET /api/admin/auth/status
  if (pathname === '/api/admin/auth/status') {
    if (method !== 'GET' && method !== 'HEAD') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'GET, HEAD, OPTIONS',
      });
    }
    const envTotpSecret = getEnvTotpSecret(env);
    const res = jsonResponse(
      {
        success: true,
        configured: Boolean(FIREBASE_PROJECT_ID),
        mode: 'google',
        require2FA: Boolean(envTotpSecret),
        googleOwnerAuthAvailable: Boolean(FIREBASE_PROJECT_ID),
      },
      200,
      corsHeaders
    );
    return method === 'HEAD' ? new Response(null, { status: res.status, headers: res.headers }) : res;
  }

  // POST /api/admin/auth/setup (disabled — Google Auth required)
  if (pathname === '/api/admin/auth/setup') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
    }
    return jsonResponse(
      {
        success: false,
        error: 'Administrator access requires verified Google Sign-In.',
      },
      403,
      corsHeaders
    );
  }

  // POST /api/admin/auth/login (disabled — Google Auth required)
  if (pathname === '/api/admin/auth/login') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
    }
    return jsonResponse(
      {
        success: false,
        error: 'Administrator access requires verified Google Sign-In.',
      },
      403,
      corsHeaders
    );
  }

  // POST /api/admin/auth/firebase-login
  if (pathname === '/api/admin/auth/firebase-login') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
    }
    const rate = checkRateLimit(clientIp);
    if (!rate.allowed) {
      logEdgeSecurityEvent('firebase_login_rate_limited', { clientIp, retryAfterSeconds: rate.retryAfterSeconds });
      return jsonResponse(
        {
          success: false,
          error: `Too many failed sign-in attempts. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
        },
        429,
        corsHeaders
      );
    }

    const body = await readJsonBody(request);
    const idToken = typeof body?.idToken === 'string' ? body.idToken : '';
    const twoFactorCode = typeof body?.twoFactorCode === 'string' ? body.twoFactorCode.trim() : '';
    const envTotpSecret = getEnvTotpSecret(env);

    try {
      const verification = await verifyFirebaseIdTokenEdge(idToken);
      if (!verification.valid) {
        recordFailedAttempt(clientIp);
        logEdgeSecurityEvent('firebase_login_failed', { clientIp, reason: 'token_rejected' });
        return jsonResponse(
          { success: false, error: verification.error },
          verification.error.includes('Access denied') ? 403 : 401,
          corsHeaders
        );
      }

      if (envTotpSecret) {
        const totpResult = await verifyEdgeTotpCode(twoFactorCode, envTotpSecret);
        if (!totpResult.valid) {
          recordFailedAttempt(clientIp);
          logEdgeSecurityEvent('firebase_login_failed', {
            clientIp,
            reason: totpResult.replayed ? 'totp_replayed' : 'totp_invalid',
          });
          return jsonResponse(
            {
              success: false,
              error: 'Invalid or expired two-factor authentication code. Please try again.',
            },
            401,
            corsHeaders
          );
        }
      }

      clearFailedAttempts(clientIp);
      logEdgeSecurityEvent('firebase_login_succeeded', {
        clientIp,
        totpVerified: Boolean(envTotpSecret),
      });
      const session = await createSignedAdminSession(verification.claims.email, env);
      return jsonResponse({ success: true, session }, 200, {
        ...corsHeaders,
        'Set-Cookie': buildEdgeAdminSessionCookieHeader(session.token, isEdgeHttpsRequest(request, url)),
      });
    } catch (err) {
      logEdgeSecurityEvent('firebase_login_error', { clientIp, message: err?.message || 'jwks_error' });
      return jsonResponse(
        {
          success: false,
          error: 'Unable to verify Google sign-in token right now. Please try again.',
        },
        503,
        corsHeaders
      );
    }
  }

  // GET /api/admin/auth/session
  if (pathname === '/api/admin/auth/session') {
    if (method !== 'GET') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'GET, OPTIONS',
      });
    }
    const verified = await verifyEdgeAdminRequestSession(request, env, { url });
    if (!verified?.session) {
      return jsonResponse(
        { success: true, authenticated: false, user: null, session: null },
        200,
        corsHeaders
      );
    }
    // Never leak raw HttpOnly cookie token back into client JS
    const safeSession =
      verified.source === 'bearer'
        ? {
            token: verified.session.token,
            email: verified.session.email,
            role: 'admin',
            verifiedAt: verified.session.verifiedAt,
            expiresAt: verified.session.expiresAt,
          }
        : {
            token: '',
            cookieAuthenticated: true,
            email: verified.session.email,
            role: 'admin',
            verifiedAt: verified.session.verifiedAt,
            expiresAt: verified.session.expiresAt,
          };
    return jsonResponse(
      {
        success: true,
        authenticated: true,
        user: {
          email: safeSession.email,
          role: safeSession.role,
        },
        session: safeSession,
      },
      200,
      corsHeaders
    );
  }

  // POST /api/admin/auth/logout
  if (pathname === '/api/admin/auth/logout') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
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
    if (verified?.session?.jti) {
      revokedTokenIds.add(verified.session.jti);
      logEdgeSecurityEvent('logout', { clientIp });
    }
    return jsonResponse({ success: true }, 200, {
      ...corsHeaders,
      'Set-Cookie': buildEdgeClearAdminSessionCookieHeader(isEdgeHttpsRequest(request, url)),
    });
  }

  // GET /api/admin/auth/security
  if (pathname === '/api/admin/auth/security') {
    if (method !== 'GET') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'GET, OPTIONS',
      });
    }
    const verified = await verifyEdgeAdminRequestSession(request, env, { url });
    if (!verified?.session) {
      return jsonResponse(
        { success: false, error: 'Active administrator session required.' },
        401,
        corsHeaders
      );
    }
    const session = verified.session;
    const envPasscode = getEnvPasscode(env);
    const totpEnabled = Boolean(getEnvTotpSecret(env));
    return jsonResponse(
      {
        success: true,
        security: {
          email: AUTHORIZED_ADMIN_EMAIL,
          mode: envPasscode ? 'env' : 'local',
          totpEnabled,
          totpConfigured: totpEnabled,
          totpSecret: null,
          otpauthUri: null,
          remainingRecoveryCodes: 0,
          currentTotp: null,
          totpCountdown: TOTP_STEP_SECONDS - (Math.floor(Date.now() / 1000) % TOTP_STEP_SECONDS),
          updatedAt: claimedLocalRecord?.updatedAt || session.verifiedAt,
        },
      },
      200,
      corsHeaders
    );
  }

  // POST /api/admin/auth/change-password (disabled — Google Auth required)
  if (pathname === '/api/admin/auth/change-password') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
    }
    return jsonResponse(
      {
        success: false,
        error: 'Administrator access requires verified Google Sign-In.',
      },
      403,
      corsHeaders
    );
  }

  // POST /api/admin/auth/2fa and /api/admin/auth/recovery-codes/regenerate
  if (pathname === '/api/admin/auth/2fa' || pathname === '/api/admin/auth/recovery-codes/regenerate') {
    if (method !== 'POST') {
      return jsonResponse({ success: false, error: 'Method Not Allowed' }, 405, {
        ...corsHeaders,
        Allow: 'POST, OPTIONS',
      });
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
    if (!verified?.session) {
      return jsonResponse(
        { success: false, error: 'Active administrator session required.' },
        401,
        corsHeaders
      );
    }
    return jsonResponse(
      {
        success: false,
        error:
          'Configure optional edge 2FA via the Cloudflare Worker ADMIN_TOTP_SECRET secret, or manage interactive TOTP enrollment on the Express origin runtime.',
      },
      409,
      corsHeaders
    );
  }

  return null;
}
