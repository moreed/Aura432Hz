import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const AUTHORIZED_ADMIN_EMAIL = 'moreed.raouf@gmail.com';
export const ADMIN_SESSION_COOKIE_NAME = 'aura_admin_session';
const SESSION_TTL_MS = 2 * 60 * 60 * 1000; // 2 hours
const SESSION_TTL_SECONDS = Math.floor(SESSION_TTL_MS / 1000);
const MAX_FAILED_ATTEMPTS = 8;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

const DATA_DIR = path.resolve(__dirname, '../../data');
const ADMIN_AUTH_FILE = path.resolve(DATA_DIR, 'admin_auth.json');
const FIREBASE_CONFIG_FILE = path.resolve(__dirname, '../../firebase-applet-config.json');
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

const DEFAULT_FIRESTORE_DATABASE_ID =
  'ai-studio-aura432hzhealing-85fbf363-4de8-4570-b8b7-2edc94e71319';

function readFirebaseConfig(): { projectId: string | null; firestoreDatabaseId: string } {
  try {
    if (!fs.existsSync(FIREBASE_CONFIG_FILE)) {
      return { projectId: null, firestoreDatabaseId: DEFAULT_FIRESTORE_DATABASE_ID };
    }
    const raw = fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as { projectId?: string; firestoreDatabaseId?: string };
    return {
      projectId:
        typeof parsed?.projectId === 'string' && parsed.projectId.trim()
          ? parsed.projectId.trim()
          : null,
      firestoreDatabaseId:
        typeof parsed?.firestoreDatabaseId === 'string' && parsed.firestoreDatabaseId.trim()
          ? parsed.firestoreDatabaseId.trim()
          : DEFAULT_FIRESTORE_DATABASE_ID,
    };
  } catch {
    return { projectId: null, firestoreDatabaseId: DEFAULT_FIRESTORE_DATABASE_ID };
  }
}

const FIREBASE_CONFIG = readFirebaseConfig();
const FIREBASE_PROJECT_ID = FIREBASE_CONFIG.projectId;
const FIREBASE_DATABASE_ID = FIREBASE_CONFIG.firestoreDatabaseId;

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  const now = Date.now();
  if (!forceRefresh && cachedFirebaseCerts && now < cachedFirebaseCerts.expiresAt) {
    return cachedFirebaseCerts.certs;
  }

  const res = await fetch(FIREBASE_CERTS_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new Error(`Unable to fetch Firebase public signing keys (HTTP ${res.status}).`);
  }

  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  cachedFirebaseCerts = { certs, expiresAt: now + maxAgeSec * 1000 };
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
    const decoded = Buffer.from(padded, 'base64').toString('utf-8');
    return JSON.parse(decoded) as T;
  } catch {
    return null;
  }
}

function decodeBase64UrlBuffer(segment: string): Buffer {
  const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  return Buffer.from(padded, 'base64');
}

interface VerifiedFirebaseAdminClaims {
  uid: string;
  email: string;
  emailVerified?: boolean;
}

export async function verifyFirebaseUserIdToken(
  idToken: string
): Promise<{ valid: true; claims: VerifiedFirebaseAdminClaims } | { valid: false; error: string }> {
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
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    auth_time?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    return { valid: false, error: 'Unsupported or malformed Firebase token header.' };
  }

  let certs = await getFirebasePublicCerts(false);
  let pemCert = Object.prototype.hasOwnProperty.call(certs, header.kid) ? certs[header.kid] : undefined;
  if (!pemCert) {
    certs = await getFirebasePublicCerts(true);
    pemCert = Object.prototype.hasOwnProperty.call(certs, header.kid) ? certs[header.kid] : undefined;
  }
  if (typeof pemCert !== 'string' || !pemCert.includes('BEGIN CERTIFICATE')) {
    return { valid: false, error: 'Firebase token signing key could not be verified.' };
  }

  let signatureValid = false;
  try {
    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    signatureValid = verifier.verify(pemCert, decodeBase64UrlBuffer(signatureB64));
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
    return { valid: false, error: 'A valid email address is required for sanctuary staff access.' };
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

async function verifyFirebaseAdminIdToken(
  idToken: string
): Promise<{ valid: true; claims: VerifiedFirebaseAdminClaims } | { valid: false; error: string }> {
  const verified = await verifyFirebaseUserIdToken(idToken);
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

function decodeFirestoreStringList(field: any): string[] {
  const values = field?.arrayValue?.values;
  if (!Array.isArray(values)) return [];
  return values
    .map((v: any) => (typeof v?.stringValue === 'string' ? v.stringValue : ''))
    .filter(Boolean);
}

/**
 * Cryptographically verifies a Firebase ID token and confirms via Firestore REST API
 * (using the caller's own verified token) that the user is an active Team Staff member
 * holding at least one of the required permissions (or the authorized Sanctuary Admin).
 */
export async function verifyFirestoreTeamPermission(
  authHeader: string | undefined,
  requiredPermissions: string[]
): Promise<{ ok: true; uid: string; email: string; role: 'admin' | 'team'; permissions: string[] } | { ok: false; error: string }> {
  const token = extractBearerToken(authHeader);
  if (!token) return { ok: false, error: 'Missing Bearer authentication token.' };

  const verified = await verifyFirebaseUserIdToken(token);
  if (verified.valid === false) {
    return { ok: false, error: verified.error };
  }

  const { uid, email, emailVerified } = verified.claims;
  if (emailVerified && email === AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return { ok: true, uid, email, role: 'admin', permissions: requiredPermissions };
  }

  if (!FIREBASE_PROJECT_ID) {
    return { ok: false, error: 'Firebase project configuration is unavailable on this server.' };
  }

  const baseDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    FIREBASE_PROJECT_ID
  )}/databases/${encodeURIComponent(FIREBASE_DATABASE_ID)}/documents`;

  const checkDocFields = (fields: any): string[] | null => {
    if (!fields || typeof fields !== 'object') return null;
    const role = (fields.role?.stringValue || '').trim().toLowerCase();
    const status = (fields.status?.stringValue || 'active').trim().toLowerCase();
    if (role !== 'team' || status === 'suspended') return null;
    return decodeFirestoreStringList(fields.permissions);
  };

  try {
    const userRes = await fetch(`${baseDocUrl}/users/${encodeURIComponent(uid)}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
    });
    if (userRes.ok) {
      const userDoc: any = await userRes.json();
      const perms = checkDocFields(userDoc?.fields);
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
        const inviteDoc: any = await inviteRes.json();
        const perms = checkDocFields(inviteDoc?.fields);
        if (perms && requiredPermissions.some((reqPerm) => perms.includes(reqPerm))) {
          return { ok: true, uid, email, role: 'team', permissions: perms };
        }
      }
    }
  } catch (err) {
    console.warn('[Auth] Firestore team permission lookup failed:', err);
  }

  return { ok: false, error: 'Forbidden: Missing required team staff permission.' };
}

interface HashedCodeEntry {
  salt: string;
  hash: string;
}

interface EncryptedSecretBlob {
  alg: 'aes-256-gcm';
  iv: string;
  authTag: string;
  ciphertext: string;
}

interface PersistedAdminAuth {
  email: string;
  passwordSalt: string;
  passwordHash: string;
  totpEnabled: boolean;
  /** Legacy plaintext secret (migrated to totpSecretEncrypted on write) */
  totpSecret?: string;
  totpSecretEncrypted?: EncryptedSecretBlob;
  /** Monotonic 30-second TOTP time-step counter to prevent replay attacks */
  lastAcceptedTotpStep?: number;
  recoveryCodeHashes: HashedCodeEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface ServerAdminSession {
  token: string;
  email: string;
  role: 'admin';
  verifiedAt: string;
  expiresAt: number;
}

export interface AdminAuthStatus {
  configured: boolean;
  mode: 'google';
  require2FA: boolean;
  googleOwnerAuthAvailable: boolean;
}

export interface AdminSecurityInfo {
  email: string;
  mode: 'env' | 'local';
  totpEnabled: boolean;
  totpConfigured: boolean;
  totpSecret: string | null;
  otpauthUri: string | null;
  remainingRecoveryCodes: number;
  currentTotp: string | null;
  totpCountdown: number;
  updatedAt: string;
}

// Active server-side sessions (in-memory, cryptographically random tokens)
const activeSessions = new Map<string, ServerAdminSession>();

// Lightweight IP brute-force throttling store
const failedAttemptsByIp = new Map<string, { count: number; resetAt: number }>();

// Monotonic in-memory replay guard (paired with persisted lastAcceptedTotpStep)
let lastAcceptedTotpStepMemory = -1;

// Uniform non-enumerating authentication failure message
const GENERIC_AUTH_FAILURE_MESSAGE =
  'Invalid credentials. Please check your details and try again.';

const ADMIN_AUDIT_LOG_FILE = path.resolve(DATA_DIR, 'admin_security_audit.log');
const MAX_AUDIT_LOG_BYTES = 512 * 1024;

// Structured security audit logger (strictly non-secret: never logs passwords, seeds, codes, or tokens).
// Persists JSONL records to data/admin_security_audit.log so expected 401/429 auth rejections are
// auditable on disk without triggering false-positive server-error alerts in dev log monitors.
function logAdminSecurityEvent(event: string, meta: Record<string, string | number | boolean | null> = {}): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const line = `${JSON.stringify({
      event,
      timestamp: new Date().toISOString(),
      ...meta,
    })}\n`;
    if (fs.existsSync(ADMIN_AUDIT_LOG_FILE)) {
      const stat = fs.statSync(ADMIN_AUDIT_LOG_FILE);
      if (stat.size > MAX_AUDIT_LOG_BYTES) {
        const existing = fs.readFileSync(ADMIN_AUDIT_LOG_FILE, 'utf-8');
        const trimmed = existing.slice(-Math.floor(MAX_AUDIT_LOG_BYTES / 2));
        const firstNewline = trimmed.indexOf('\n');
        fs.writeFileSync(
          ADMIN_AUDIT_LOG_FILE,
          firstNewline >= 0 ? trimmed.slice(firstNewline + 1) : trimmed,
          { encoding: 'utf-8', mode: 0o600 }
        );
      }
    }
    fs.appendFileSync(ADMIN_AUDIT_LOG_FILE, line, { encoding: 'utf-8', mode: 0o600 });
  } catch {
    // Non-blocking audit write
  }
}

function deriveTotpAtRestKey(record: Pick<PersistedAdminAuth, 'email' | 'createdAt'>): Buffer {
  const keyMaterial =
    (typeof process.env.ADMIN_TOTP_ENCRYPTION_KEY === 'string' && process.env.ADMIN_TOTP_ENCRYPTION_KEY.trim()) ||
    (typeof process.env.ADMIN_SESSION_SECRET === 'string' && process.env.ADMIN_SESSION_SECRET.trim()) ||
    `aura432-totp-key-v1:${ADMIN_AUTH_FILE}`;
  const salt = `${record.email.toLowerCase()}:${record.createdAt}`;
  return crypto.createHash('sha256').update(`${keyMaterial}::${salt}`).digest();
}

function encryptTotpSecret(
  secret: string,
  record: Pick<PersistedAdminAuth, 'email' | 'createdAt'>
): EncryptedSecretBlob {
  const key = deriveTotpAtRestKey(record);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(secret, 'utf-8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return {
    alg: 'aes-256-gcm',
    iv: iv.toString('hex'),
    authTag: authTag.toString('hex'),
    ciphertext: encrypted.toString('hex'),
  };
}

function decryptTotpSecret(record: PersistedAdminAuth | null): string | null {
  if (!record) return null;
  if (record.totpSecretEncrypted && record.totpSecretEncrypted.alg === 'aes-256-gcm') {
    try {
      const key = deriveTotpAtRestKey(record);
      const decipher = crypto.createDecipheriv(
        'aes-256-gcm',
        key,
        Buffer.from(record.totpSecretEncrypted.iv, 'hex')
      );
      decipher.setAuthTag(Buffer.from(record.totpSecretEncrypted.authTag, 'hex'));
      const decrypted = Buffer.concat([
        decipher.update(Buffer.from(record.totpSecretEncrypted.ciphertext, 'hex')),
        decipher.final(),
      ]);
      const val = decrypted.toString('utf-8').trim();
      return val || null;
    } catch (err) {
      console.error('[AdminAuth] Failed decrypting TOTP secret at rest:', err);
      return null;
    }
  }
  if (typeof record.totpSecret === 'string' && record.totpSecret.trim()) {
    return record.totpSecret.trim();
  }
  return null;
}

function setEncryptedTotpSecret(record: PersistedAdminAuth, plainSecret: string): void {
  record.totpSecretEncrypted = encryptTotpSecret(plainSecret, record);
  delete record.totpSecret;
}

const PLACEHOLDER_ENV_PASSCODES = new Set([
  '',
  '""',
  "''",
  'MY_ADMIN_PASSCODE',
  'YOUR_ADMIN_PASSCODE',
  'ADMIN_PASSCODE',
  'CHANGE_ME',
  'CHANGEME',
  'REPLACE_ME',
  'PLACEHOLDER',
  'NONE',
  'NULL',
  'UNDEFINED',
]);

function getEnvPasscode(): string | null {
  const raw = process.env.ADMIN_PASSCODE;
  if (typeof raw !== 'string') return null;

  let val = raw.trim();
  // Strip a single layer of accidental matching quotes (e.g. "secret" or 'secret')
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

function hashWithScrypt(secret: string, salt: string): string {
  return crypto.scryptSync(secret, salt, 64).toString('hex');
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function verifyScryptHash(secret: string, salt: string, expectedHexHash: string): boolean {
  try {
    const derived = crypto.scryptSync(secret, salt, 64);
    const expected = Buffer.from(expectedHexHash, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function generateBase32Secret(numBytes = 20): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes = crypto.randomBytes(numBytes);
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += alphabet[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += alphabet[(value << (5 - bits)) & 31];
  }
  return output;
}

function base32Decode(base32: string): Buffer {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const clean = base32.toUpperCase().replace(/[= \t\n\r]/g, '');
  let bits = 0;
  let value = 0;
  const output: number[] = [];

  for (let i = 0; i < clean.length; i++) {
    const idx = alphabet.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      output.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(output);
}

export function generateServerTOTPCode(secret: string, timeOffsetSteps = 0): string {
  const keyBuffer = base32Decode(secret);
  const epochSeconds = Math.floor(Date.now() / 1000);
  const counter = Math.floor(epochSeconds / 30) + timeOffsetSteps;

  const counterBuf = Buffer.alloc(8);
  counterBuf.writeUInt32BE(Math.floor(counter / 0x100000000), 0);
  counterBuf.writeUInt32BE(counter >>> 0, 4);

  const hmac = crypto.createHmac('sha1', keyBuffer).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);

  return String(binary % 1000000).padStart(6, '0');
}

function verifyServerTOTPCode(
  inputCode: string,
  secret: string,
  lastAcceptedStep: number = -1
): { valid: boolean; matchedStep?: number; replayed?: boolean } {
  const clean = inputCode.trim().replace(/[\s-]/g, '');
  if (!/^\d{6}$/.test(clean)) return { valid: false };

  const currentStep = Math.floor(Date.now() / 1000 / 30);
  const floorStep = Math.max(lastAcceptedStep, lastAcceptedTotpStepMemory);

  for (const offset of [0, -1, 1]) {
    const expected = generateServerTOTPCode(secret, offset);
    if (timingSafeCompareStrings(clean, expected)) {
      const candidateStep = currentStep + offset;
      if (candidateStep <= floorStep) {
        return { valid: false, replayed: true };
      }
      return { valid: true, matchedStep: candidateStep };
    }
  }
  return { valid: false };
}

export function buildOtpAuthUri(secret: string, email: string = 'admin@aura432hz.com'): string {
  const issuer = 'Aura 432Hz Sanctuary';
  const cleanSecret = secret.toUpperCase().replace(/[= ]/g, '');
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(email)}?secret=${cleanSecret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

function generateRecoveryCodesSet(): { plainCodes: string[]; hashedEntries: HashedCodeEntry[] } {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const plainCodes: string[] = [];
  const hashedEntries: HashedCodeEntry[] = [];

  for (let i = 0; i < 6; i++) {
    const rand = crypto.randomBytes(8);
    let seg1 = '';
    let seg2 = '';
    for (let j = 0; j < 4; j++) {
      seg1 += chars[rand[j] % chars.length];
      seg2 += chars[rand[j + 4] % chars.length];
    }
    const code = `AUR-${seg1}-${seg2}`;
    const normalized = code.replace(/-/g, '').toUpperCase();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = hashWithScrypt(normalized, salt);
    plainCodes.push(code);
    hashedEntries.push({ salt, hash });
  }

  return { plainCodes, hashedEntries };
}

function readPersistedAdminAuth(): PersistedAdminAuth | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const raw = fs.readFileSync(ADMIN_AUTH_FILE, 'utf-8');
    const parsed = JSON.parse(raw) as PersistedAdminAuth;
    if (!parsed || !parsed.passwordHash || !parsed.passwordSalt) return null;
    return parsed;
  } catch (err) {
    console.error('[AdminAuth] Failed reading persisted auth record:', err);
    return null;
  }
}

function writePersistedAdminAuth(record: PersistedAdminAuth): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${ADMIN_AUTH_FILE}.tmp.${process.pid}`;
  fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), { encoding: 'utf-8', mode: 0o600 });
  fs.renameSync(tmpFile, ADMIN_AUTH_FILE);
}

function pruneExpiredSessions(): void {
  const now = Date.now();
  for (const [token, session] of activeSessions.entries()) {
    if (session.expiresAt <= now) {
      activeSessions.delete(token);
    }
  }
}

function createSession(email: string): ServerAdminSession {
  pruneExpiredSessions();
  const token = crypto.randomBytes(32).toString('hex');
  const session: ServerAdminSession = {
    token,
    email,
    role: 'admin',
    verifiedAt: new Date().toISOString(),
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  activeSessions.set(token, session);
  return session;
}

function checkRateLimit(clientIp: string): { allowed: boolean; retryAfterSeconds?: number } {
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

function recordFailedAttempt(clientIp: string): void {
  const now = Date.now();
  const entry = failedAttemptsByIp.get(clientIp);
  if (!entry || now >= entry.resetAt) {
    failedAttemptsByIp.set(clientIp, { count: 1, resetAt: now + LOCKOUT_WINDOW_MS });
  } else {
    entry.count += 1;
  }
}

function clearFailedAttempts(clientIp: string): void {
  failedAttemptsByIp.delete(clientIp);
}

export function extractBearerToken(authHeader?: string): string | null {
  if (!authHeader || typeof authHeader !== 'string') return null;
  if (!authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  return token.length >= 32 ? token : null;
}

export function parseCookieValue(cookieHeader: string | undefined, cookieName: string): string | null {
  if (!cookieHeader || typeof cookieHeader !== 'string') return null;
  const segments = cookieHeader.split(';');
  for (const segment of segments) {
    const eqIndex = segment.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = segment.slice(0, eqIndex).trim();
    if (key !== cookieName) continue;
    const rawVal = segment.slice(eqIndex + 1).trim();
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

export function extractAdminTokenFromRequest(
  authHeader?: string,
  cookieHeader?: string
): { token: string; source: 'bearer' | 'cookie' } | null {
  const bearer = extractBearerToken(authHeader);
  if (bearer) {
    return { token: bearer, source: 'bearer' };
  }
  const cookieToken = parseCookieValue(cookieHeader, ADMIN_SESSION_COOKIE_NAME);
  if (cookieToken) {
    return { token: cookieToken, source: 'cookie' };
  }
  return null;
}

export function buildAdminSessionCookieHeader(token: string, isHttps: boolean): string {
  const encoded = encodeURIComponent(token);
  if (isHttps) {
    return `${ADMIN_SESSION_COOKIE_NAME}=${encoded}; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
  }
  return `${ADMIN_SESSION_COOKIE_NAME}=${encoded}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_TTL_SECONDS}`;
}

export function buildClearAdminSessionCookieHeader(isHttps: boolean): string {
  if (isHttps) {
    return `${ADMIN_SESSION_COOKIE_NAME}=; HttpOnly; Secure; SameSite=None; Partitioned; Path=/; Max-Age=0`;
  }
  return `${ADMIN_SESSION_COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`;
}

export function isValidCookieCsrfHeaders(headers: {
  origin?: string;
  host?: string;
  xForwardedHost?: string;
  xRequestedWith?: string;
}): boolean {
  const expectedHost = (headers.xForwardedHost || headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  const originRaw = (headers.origin || '').trim();
  const xRequestedWith = (headers.xRequestedWith || '').trim();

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
    if (!allowedOriginHosts.has(originHost) && !isPreviewHost) {
      return false;
    }
    return true;
  }

  return xRequestedWith.toLowerCase() === 'xmlhttprequest';
}

export function verifyAdminRequestSession(
  authHeader?: string,
  cookieHeader?: string
): { session: ServerAdminSession; source: 'bearer' | 'cookie' } | null {
  const extracted = extractAdminTokenFromRequest(authHeader, cookieHeader);
  if (!extracted) return null;
  pruneExpiredSessions();
  const session = activeSessions.get(extracted.token);
  if (!session) return null;
  if (
    session.role !== 'admin' ||
    session.email.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()
  ) {
    activeSessions.delete(extracted.token);
    return null;
  }
  if (session.expiresAt <= Date.now()) {
    activeSessions.delete(extracted.token);
    return null;
  }
  return { session, source: extracted.source };
}

export function verifyAdminBearerToken(authHeader?: string, cookieHeader?: string): ServerAdminSession | null {
  const verified = verifyAdminRequestSession(authHeader, cookieHeader);
  return verified ? verified.session : null;
}

export function revokeAdminRequestSession(authHeader?: string, cookieHeader?: string): boolean {
  let revoked = false;
  const bearer = extractBearerToken(authHeader);
  if (bearer && activeSessions.delete(bearer)) {
    revoked = true;
  }
  const cookieToken = parseCookieValue(cookieHeader, ADMIN_SESSION_COOKIE_NAME);
  if (cookieToken && activeSessions.delete(cookieToken)) {
    revoked = true;
  }
  return revoked;
}

export function revokeAdminBearerToken(authHeader?: string, cookieHeader?: string): boolean {
  return revokeAdminRequestSession(authHeader, cookieHeader);
}

export function getAdminAuthStatus(): AdminAuthStatus {
  const persisted = readPersistedAdminAuth();
  const hasTotpSecret = Boolean(decryptTotpSecret(persisted));
  const googleOwnerAuthAvailable = Boolean(FIREBASE_PROJECT_ID);

  return {
    configured: googleOwnerAuthAvailable,
    mode: 'google',
    require2FA: Boolean(persisted?.totpEnabled && hasTotpSecret),
    googleOwnerAuthAvailable,
  };
}

export function setupInitialAdminCredentials(
  email: string,
  password: string,
  enable2FA: boolean = false
): {
  success: boolean;
  statusCode: number;
  error?: string;
  session?: ServerAdminSession;
  totpSecret?: string;
  otpauthUri?: string;
  recoveryCodes?: string[];
  totpEnabled?: boolean;
} {
  // Block if already configured via environment passcode or persisted local record
  if (getEnvPasscode() || readPersistedAdminAuth()) {
    return {
      success: false,
      statusCode: 409,
      error: 'Administrator access is already configured. Please sign in with Google instead.',
    };
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
  if (normalizedEmail !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return {
      success: false,
      statusCode: 403,
      error: 'Access denied. Only an authorized sanctuary administrator may claim admin access.',
    };
  }

  const trimmedPassword = (password || '').trim();
  if (trimmedPassword.length < 8 || trimmedPassword.length > 128) {
    return {
      success: false,
      statusCode: 400,
      error: 'Master password must be between 8 and 128 characters.',
    };
  }

  const passwordSalt = crypto.randomBytes(16).toString('hex');
  const passwordHash = hashWithScrypt(trimmedPassword, passwordSalt);
  const totpSecret = generateBase32Secret(20);
  const { plainCodes, hashedEntries } = generateRecoveryCodesSet();
  const nowIso = new Date().toISOString();

  const record: PersistedAdminAuth = {
    email: AUTHORIZED_ADMIN_EMAIL,
    passwordSalt,
    passwordHash,
    totpEnabled: Boolean(enable2FA),
    lastAcceptedTotpStep: -1,
    recoveryCodeHashes: hashedEntries,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  setEncryptedTotpSecret(record, totpSecret);

  writePersistedAdminAuth(record);
  const session = createSession(AUTHORIZED_ADMIN_EMAIL);
  logAdminSecurityEvent('admin_initial_setup_completed', {
    totpEnabled: record.totpEnabled,
  });

  return {
    success: true,
    statusCode: 201,
    session,
    totpSecret: record.totpEnabled ? totpSecret : undefined,
    otpauthUri: record.totpEnabled ? buildOtpAuthUri(totpSecret, AUTHORIZED_ADMIN_EMAIL) : undefined,
    recoveryCodes: plainCodes,
    totpEnabled: record.totpEnabled,
  };
}

function verifyTwoFactorChallenge(
  persisted: PersistedAdminAuth,
  twoFactorAttempt: string | undefined,
  clientIp: string
): { ok: true; usedRecoveryCode?: boolean } | { ok: false; statusCode: number; error: string } {
  const totpSecret = decryptTotpSecret(persisted);
  const require2FA = Boolean(persisted.totpEnabled && totpSecret);
  if (!require2FA || !totpSecret) {
    return { ok: true };
  }

  const clean2FA = (twoFactorAttempt || '').trim();
  if (!clean2FA) {
    return {
      ok: false,
      statusCode: 401,
      error: 'A 6-digit Authenticator code or unused recovery code is required.',
    };
  }

  const totpResult = verifyServerTOTPCode(
    clean2FA,
    totpSecret,
    typeof persisted.lastAcceptedTotpStep === 'number' ? persisted.lastAcceptedTotpStep : -1
  );

  if (totpResult.valid && typeof totpResult.matchedStep === 'number') {
    lastAcceptedTotpStepMemory = Math.max(lastAcceptedTotpStepMemory, totpResult.matchedStep);
    persisted.lastAcceptedTotpStep = lastAcceptedTotpStepMemory;
    // Migrate legacy plaintext totpSecret to encrypted at rest if needed
    if (persisted.totpSecret) {
      setEncryptedTotpSecret(persisted, totpSecret);
    }
    persisted.updatedAt = new Date().toISOString();
    writePersistedAdminAuth(persisted);
    return { ok: true };
  }

  if (totpResult.replayed) {
    recordFailedAttempt(clientIp);
    logAdminSecurityEvent('admin_totp_replay_blocked', { clientIp });
    return {
      ok: false,
      statusCode: 401,
      error: 'This 6-digit verification code has already been used. Wait for the next code and try again.',
    };
  }

  if (Array.isArray(persisted.recoveryCodeHashes) && persisted.recoveryCodeHashes.length > 0) {
    const normalizedRecovery = clean2FA.replace(/[\s-]/g, '').toUpperCase();
    const matchedIdx = persisted.recoveryCodeHashes.findIndex((entry) =>
      verifyScryptHash(normalizedRecovery, entry.salt, entry.hash)
    );
    if (matchedIdx !== -1) {
      persisted.recoveryCodeHashes.splice(matchedIdx, 1);
      if (persisted.totpSecret) {
        setEncryptedTotpSecret(persisted, totpSecret);
      }
      persisted.updatedAt = new Date().toISOString();
      writePersistedAdminAuth(persisted);
      logAdminSecurityEvent('admin_recovery_code_consumed', {
        clientIp,
        remainingCodes: persisted.recoveryCodeHashes.length,
      });
      return { ok: true, usedRecoveryCode: true };
    }
  }

  recordFailedAttempt(clientIp);
  logAdminSecurityEvent('admin_2fa_failed', { clientIp });
  return {
    ok: false,
    statusCode: 401,
    error: 'Invalid 2FA verification code. Enter the current 6-digit code or an unused recovery code.',
  };
}

export function authenticateAdminLogin(
  email: string,
  passwordAttempt: string,
  twoFactorAttempt: string | undefined,
  clientIp: string
): {
  success: boolean;
  statusCode: number;
  error?: string;
  session?: ServerAdminSession;
} {
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    logAdminSecurityEvent('admin_login_rate_limited', { clientIp });
    return {
      success: false,
      statusCode: 429,
      error: `Too many failed sign-in attempts. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
    };
  }

  const envPasscode = getEnvPasscode();
  const persisted = readPersistedAdminAuth();

  if (!envPasscode && !persisted) {
    return {
      success: false,
      statusCode: 409,
      error: 'Administrator password has not been configured yet. Complete first-run setup first.',
    };
  }

  const normalizedEmail = (email || '').trim().toLowerCase();
  const candidatePassword = (passwordAttempt || '').trim();
  if (!normalizedEmail || !candidatePassword) {
    return {
      success: false,
      statusCode: 400,
      error: 'Email and master password are required.',
    };
  }

  // Constant-time email + password verification with uniform error response (prevents email/mode enumeration)
  const emailValid = timingSafeCompareStrings(normalizedEmail, AUTHORIZED_ADMIN_EMAIL.toLowerCase());
  let passwordValid = false;
  if (envPasscode) {
    passwordValid = timingSafeCompareStrings(candidatePassword, envPasscode);
  } else if (persisted) {
    passwordValid = verifyScryptHash(candidatePassword, persisted.passwordSalt, persisted.passwordHash);
  }

  if (!emailValid || !passwordValid) {
    recordFailedAttempt(clientIp);
    logAdminSecurityEvent('admin_login_failed', {
      clientIp,
      reason: 'invalid_credentials',
    });
    return {
      success: false,
      statusCode: 401,
      error: GENERIC_AUTH_FAILURE_MESSAGE,
    };
  }

  if (persisted) {
    const twoFactorCheck = verifyTwoFactorChallenge(persisted, twoFactorAttempt, clientIp);
    if ('error' in twoFactorCheck) {
      return {
        success: false,
        statusCode: twoFactorCheck.statusCode,
        error: twoFactorCheck.error,
      };
    }
  }

  clearFailedAttempts(clientIp);
  const session = createSession(AUTHORIZED_ADMIN_EMAIL);
  logAdminSecurityEvent('admin_login_succeeded', { clientIp, method: 'password' });

  return {
    success: true,
    statusCode: 200,
    session,
  };
}

export async function authenticateAdminWithFirebase(
  idToken: string,
  twoFactorAttempt: string | undefined,
  clientIp: string
): Promise<{
  success: boolean;
  statusCode: number;
  error?: string;
  session?: ServerAdminSession;
}> {
  const rate = checkRateLimit(clientIp);
  if (!rate.allowed) {
    logAdminSecurityEvent('admin_firebase_login_rate_limited', { clientIp });
    return {
      success: false,
      statusCode: 429,
      error: `Too many failed sign-in attempts. Please wait ${rate.retryAfterSeconds} seconds before trying again.`,
    };
  }

  try {
    const verification = await verifyFirebaseAdminIdToken(idToken);
    if ('error' in verification) {
      recordFailedAttempt(clientIp);
      logAdminSecurityEvent('admin_firebase_login_rejected', { clientIp });
      return {
        success: false,
        statusCode: verification.error.includes('Access denied') ? 403 : 401,
        error: verification.error,
      };
    }

    const persisted = readPersistedAdminAuth();
    if (persisted) {
      const twoFactorCheck = verifyTwoFactorChallenge(persisted, twoFactorAttempt, clientIp);
      if ('error' in twoFactorCheck) {
        return {
          success: false,
          statusCode: twoFactorCheck.statusCode,
          error: twoFactorCheck.error,
        };
      }
    }

    clearFailedAttempts(clientIp);
    const session = createSession(verification.claims.email);
    logAdminSecurityEvent('admin_login_succeeded', { clientIp, method: 'firebase_google' });
    return {
      success: true,
      statusCode: 200,
      session,
    };
  } catch (err: any) {
    console.error('[AdminAuth] Firebase owner login verification error:', err);
    return {
      success: false,
      statusCode: 503,
      error: 'Unable to verify Google sign-in token right now. Please try again.',
    };
  }
}

export function getAdminSecurityDetails(
  authHeader?: string,
  cookieHeader?: string
): AdminSecurityInfo | null {
  const session = verifyAdminBearerToken(authHeader, cookieHeader);
  if (!session) return null;

  const envPasscode = getEnvPasscode();
  const persisted = readPersistedAdminAuth();
  const hasTotpSecret = Boolean(decryptTotpSecret(persisted));
  const countdown = 30 - (Math.floor(Date.now() / 1000) % 30);

  // SECURITY: Never re-expose raw totpSecret, otpauthUri, or server-computed live currentTotp
  // on routine Security tab loads. Enrollment secrets are returned ONLY once on enable/rotate.
  return {
    email: AUTHORIZED_ADMIN_EMAIL,
    mode: envPasscode ? 'env' : 'local',
    totpEnabled: Boolean(persisted?.totpEnabled && hasTotpSecret),
    totpConfigured: hasTotpSecret,
    totpSecret: null,
    otpauthUri: null,
    remainingRecoveryCodes: persisted?.recoveryCodeHashes?.length ?? 0,
    currentTotp: null,
    totpCountdown: countdown,
    updatedAt: persisted?.updatedAt || session.verifiedAt,
  };
}

export function changeAdminPassword(
  authHeader: string | undefined,
  currentPassword: string,
  newPassword: string,
  cookieHeader?: string
): { success: boolean; statusCode: number; error?: string } {
  const session = verifyAdminBearerToken(authHeader, cookieHeader);
  if (!session) {
    return { success: false, statusCode: 401, error: 'Active administrator session required.' };
  }

  if (getEnvPasscode()) {
    return {
      success: false,
      statusCode: 409,
      error: 'Admin passcode is currently controlled by the server ADMIN_PASSCODE environment variable. Update it in your deployment environment secrets.',
    };
  }

  const persisted = readPersistedAdminAuth();
  if (!persisted) {
    return { success: false, statusCode: 404, error: 'Admin credential record not found.' };
  }

  const trimmedCurrent = (currentPassword || '').trim();
  const trimmedNew = (newPassword || '').trim();

  if (!verifyScryptHash(trimmedCurrent, persisted.passwordSalt, persisted.passwordHash)) {
    logAdminSecurityEvent('admin_password_change_failed', { reason: 'wrong_current_password' });
    return { success: false, statusCode: 401, error: 'Current master password is incorrect.' };
  }

  if (trimmedNew.length < 8 || trimmedNew.length > 128) {
    return { success: false, statusCode: 400, error: 'New password must be between 8 and 128 characters.' };
  }

  const newSalt = crypto.randomBytes(16).toString('hex');
  const newHash = hashWithScrypt(trimmedNew, newSalt);

  persisted.passwordSalt = newSalt;
  persisted.passwordHash = newHash;
  if (persisted.totpSecret) {
    setEncryptedTotpSecret(persisted, persisted.totpSecret);
  }
  persisted.updatedAt = new Date().toISOString();
  writePersistedAdminAuth(persisted);

  // Revoke all other active sessions except the current caller's token
  const currentToken = session.token;
  for (const token of activeSessions.keys()) {
    if (token !== currentToken) {
      activeSessions.delete(token);
    }
  }

  logAdminSecurityEvent('admin_password_changed', { otherSessionsRevoked: true });
  return { success: true, statusCode: 200 };
}

export function setAdminTwoFactor(
  authHeader: string | undefined,
  enabled: boolean,
  rotateSecret: boolean = false,
  cookieHeader?: string
): { success: boolean; statusCode: number; error?: string; info?: AdminSecurityInfo } {
  const session = verifyAdminBearerToken(authHeader, cookieHeader);
  if (!session) {
    return { success: false, statusCode: 401, error: 'Active administrator session required.' };
  }

  let persisted = readPersistedAdminAuth();
  let newlyRevealedSecret: string | null = null;
  const nowIso = new Date().toISOString();

  if (!persisted) {
    const randomSalt = crypto.randomBytes(16).toString('hex');
    const totpSecret = generateBase32Secret(20);
    const { hashedEntries } = generateRecoveryCodesSet();
    persisted = {
      email: AUTHORIZED_ADMIN_EMAIL,
      passwordSalt: randomSalt,
      passwordHash: hashWithScrypt(crypto.randomBytes(32).toString('hex'), randomSalt),
      totpEnabled: Boolean(enabled),
      lastAcceptedTotpStep: -1,
      recoveryCodeHashes: hashedEntries,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setEncryptedTotpSecret(persisted, totpSecret);
    if (enabled) {
      newlyRevealedSecret = totpSecret;
    }
  } else {
    const existingSecret = decryptTotpSecret(persisted);
    const shouldGenerateNewSecret = !existingSecret || rotateSecret || (enabled && !persisted.totpEnabled);
    if (shouldGenerateNewSecret) {
      const freshSecret = generateBase32Secret(20);
      setEncryptedTotpSecret(persisted, freshSecret);
      persisted.lastAcceptedTotpStep = -1;
      lastAcceptedTotpStepMemory = -1;
      if (enabled) {
        newlyRevealedSecret = freshSecret;
      }
    } else if (persisted.totpSecret && existingSecret) {
      setEncryptedTotpSecret(persisted, existingSecret);
    }
    persisted.totpEnabled = Boolean(enabled);
    persisted.updatedAt = nowIso;
  }

  writePersistedAdminAuth(persisted);
  logAdminSecurityEvent('admin_2fa_updated', {
    totpEnabled: persisted.totpEnabled,
    secretRotated: Boolean(newlyRevealedSecret),
  });

  const baseInfo = getAdminSecurityDetails(authHeader, cookieHeader);
  if (!baseInfo) {
    return { success: false, statusCode: 401, error: 'Active administrator session required.' };
  }

  // One-time reveal of newly provisioned/rotated enrollment secret ONLY in this response
  const info: AdminSecurityInfo = {
    ...baseInfo,
    totpSecret: newlyRevealedSecret,
    otpauthUri: newlyRevealedSecret ? buildOtpAuthUri(newlyRevealedSecret, AUTHORIZED_ADMIN_EMAIL) : null,
    currentTotp: null,
  };
  return { success: true, statusCode: 200, info };
}

export function regenerateAdminRecoveryCodes(
  authHeader: string | undefined,
  cookieHeader?: string
): { success: boolean; statusCode: number; error?: string; recoveryCodes?: string[] } {
  const session = verifyAdminBearerToken(authHeader, cookieHeader);
  if (!session) {
    return { success: false, statusCode: 401, error: 'Active administrator session required.' };
  }

  let persisted = readPersistedAdminAuth();
  if (!persisted) {
    const randomSalt = crypto.randomBytes(16).toString('hex');
    const nowIso = new Date().toISOString();
    persisted = {
      email: AUTHORIZED_ADMIN_EMAIL,
      passwordSalt: randomSalt,
      passwordHash: hashWithScrypt(crypto.randomBytes(32).toString('hex'), randomSalt),
      totpEnabled: false,
      lastAcceptedTotpStep: -1,
      recoveryCodeHashes: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    setEncryptedTotpSecret(persisted, generateBase32Secret(20));
  }

  const { plainCodes, hashedEntries } = generateRecoveryCodesSet();
  persisted.recoveryCodeHashes = hashedEntries;
  if (persisted.totpSecret) {
    setEncryptedTotpSecret(persisted, persisted.totpSecret);
  }
  persisted.updatedAt = new Date().toISOString();
  writePersistedAdminAuth(persisted);
  logAdminSecurityEvent('admin_recovery_codes_regenerated', { count: plainCodes.length });

  return { success: true, statusCode: 200, recoveryCodes: plainCodes };
}
