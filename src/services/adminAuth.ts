/**
 * Server-Verified Admin Authentication & 2-Factor Authentication (2FA) Client Service
 * All credential verification, scrypt hashing, TOTP validation, and session issuance
 * occur exclusively on the backend server. Session tokens are held strictly in memory.
 */

export const AUTHORIZED_ADMIN_EMAIL = 'moreed.raouf@gmail.com';

export interface AdminSession {
  email: string;
  role?: 'admin';
  verifiedAt: string;
  expiresAt: number; // Unix timestamp (ms)
  token: string;
  cookieAuthenticated?: boolean;
}

export interface AdminAuthStatusResponse {
  configured: boolean;
  mode: 'google' | 'env' | 'local' | 'setup';
  require2FA: boolean;
  googleOwnerAuthAvailable?: boolean;
}

export interface AdminSetupResult {
  success: boolean;
  error?: string;
  session?: AdminSession;
  totpSecret?: string;
  otpauthUri?: string;
  recoveryCodes?: string[];
  totpEnabled?: boolean;
}

export interface AdminSecurityDetails {
  email: string;
  mode: 'env' | 'local';
  totpEnabled: boolean;
  totpConfigured?: boolean;
  totpSecret: string | null;
  otpauthUri: string | null;
  remainingRecoveryCodes: number;
  currentTotp: string | null;
  totpCountdown: number;
  updatedAt: string;
}

// Keep verified admin session strictly in memory (never in localStorage)
let activeAdminSession: AdminSession | null = null;

type AdminSessionListener = (session: AdminSession | null) => void;
const sessionListeners: Set<AdminSessionListener> = new Set();

export function onAdminSessionChange(listener: AdminSessionListener): () => void {
  sessionListeners.add(listener);
  return () => {
    sessionListeners.delete(listener);
  };
}

function notifySessionListeners(session: AdminSession | null) {
  sessionListeners.forEach((fn) => {
    try {
      fn(session);
    } catch (e) {
      console.debug('Admin session listener notice:', e);
    }
  });
}

function setActiveAdminSession(session: AdminSession | null) {
  activeAdminSession = session;
  // Clean up any legacy insecure storage keys if present from older builds
  if (typeof localStorage !== 'undefined') {
    try {
      localStorage.removeItem('aura_secure_admin_session');
      localStorage.removeItem('aura_secure_admin_creds');
      localStorage.removeItem('aura_admin_totp_secret');
    } catch {}
  }
  notifySessionListeners(session);
}

/**
 * Standard otpauth:// URI formatter for an explicit server-provided Base32 secret
 */
export function getGoogleAuthenticatorUri(
  secret: string,
  email: string = 'admin@aura432hz.com',
  issuer: string = 'Aura 432Hz Sanctuary'
): string {
  const cleanSecret = secret.toUpperCase().replace(/[= ]/g, '');
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(email)}?secret=${cleanSecret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}

async function readJsonSafe(res: Response): Promise<Record<string, any> | null> {
  try {
    return (await res.json()) as Record<string, any>;
  } catch {
    return null;
  }
}

/**
 * Check whether server-side admin credentials are configured or awaiting first-run setup
 */
export async function fetchAdminAuthStatus(): Promise<AdminAuthStatusResponse> {
  const res = await fetch('/api/admin/auth/status', {
    method: 'GET',
    credentials: 'include',
    cache: 'no-store',
  });
  const data = await readJsonSafe(res);
  if (!res.ok || !data?.success) {
    if (res.status === 404) {
      throw new Error(
        data?.error ||
          'Admin authentication API endpoint is not deployed on this host yet (HTTP 404).'
      );
    }
    throw new Error(data?.error || `Could not check admin authentication status (HTTP ${res.status}).`);
  }
  return {
    configured: Boolean(data.configured),
    mode: data.mode || 'google',
    require2FA: Boolean(data.require2FA),
    googleOwnerAuthAvailable: Boolean(data.googleOwnerAuthAvailable),
  };
}

/**
 * Complete one-time first-run setup to claim admin access with a server-hashed master password
 */
export async function setupAdminAccount(
  email: string,
  password: string,
  enable2FA: boolean = false
): Promise<AdminSetupResult> {
  try {
    const res = await fetch('/api/admin/auth/setup', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ email, password, enable2FA }),
    });
    const data = (await res.json()) as Record<string, any>;
    if (!res.ok || !data?.success || !data?.session) {
      return {
        success: false,
        error: data?.error || 'Failed to complete initial admin setup.',
      };
    }

    setActiveAdminSession(data.session as AdminSession);

    return {
      success: true,
      session: data.session as AdminSession,
      totpSecret: data.totpSecret,
      otpauthUri: data.otpauthUri,
      recoveryCodes: data.recoveryCodes,
      totpEnabled: Boolean(data.totpEnabled),
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unable to reach authentication server.',
    };
  }
}

/**
 * Authenticate administrator against backend server (scrypt / env passcode + optional 2FA)
 */
export async function verifyAdminLogin(
  email: string,
  passwordAttempt: string,
  twoFactorAttempt?: string
): Promise<{ success: boolean; error?: string; session?: AdminSession }> {
  try {
    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        email,
        password: passwordAttempt,
        twoFactorCode: twoFactorAttempt || '',
      }),
    });
    const data = (await res.json()) as Record<string, any>;
    if (!res.ok || !data?.success || !data?.session) {
      return {
        success: false,
        error: data?.error || 'Administrator authentication failed.',
      };
    }

    setActiveAdminSession(data.session as AdminSession);

    return {
      success: true,
      session: data.session as AdminSession,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unable to reach authentication server.',
    };
  }
}

/**
 * Authenticate authorized sanctuary owner using a server-verified Firebase ID token
 */
export async function verifyAdminFirebaseLogin(
  idToken: string,
  twoFactorAttempt?: string
): Promise<{ success: boolean; error?: string; session?: AdminSession }> {
  try {
    const res = await fetch('/api/admin/auth/firebase-login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({
        idToken,
        twoFactorCode: twoFactorAttempt || '',
      }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok || !data?.success || !data?.session) {
      if (res.status === 404) {
        return {
          success: false,
          error:
            data?.error ||
            'Admin authentication API endpoint is not deployed on this host yet (HTTP 404).',
        };
      }
      return {
        success: false,
        error: data?.error || `Google owner verification failed (HTTP ${res.status}).`,
      };
    }

    const sessionData = data.session as AdminSession;
    if (
      (sessionData.role && sessionData.role !== 'admin') ||
      !isAuthorizedAdminEmail(sessionData.email)
    ) {
      setActiveAdminSession(null);
      return {
        success: false,
        error: 'Access denied. Administrator role is required.',
      };
    }

    const normalizedSession: AdminSession = {
      ...sessionData,
      role: 'admin',
    };
    setActiveAdminSession(normalizedSession);

    return {
      success: true,
      session: normalizedSession,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unable to reach authentication server.',
    };
  }
}

export type AutoAdminUnlockResult =
  | { status: 'unlocked'; session: AdminSession }
  | { status: 'requires_2fa' }
  | { status: 'not_admin' }
  | { status: 'error'; error: string };

let pendingAutoUnlockPromise: Promise<AutoAdminUnlockResult> | null = null;

/**
 * Automatically exchanges an already-authenticated authorized admin Firebase Google user's
 * fresh ID token for a server-verified HttpOnly Studio session cookie (unless 2FA is required).
 */
export async function autoUnlockAdminFromFirebaseUser(
  firebaseUser: { email?: string | null; getIdToken: (forceRefresh?: boolean) => Promise<string> } | null | undefined
): Promise<AutoAdminUnlockResult> {
  const existing = getActiveAdminSession();
  if (existing) {
    return { status: 'unlocked', session: existing };
  }

  if (pendingAutoUnlockPromise) {
    return pendingAutoUnlockPromise;
  }

  pendingAutoUnlockPromise = (async (): Promise<AutoAdminUnlockResult> => {
    try {
      // First check if a valid HttpOnly admin cookie already exists
      const restored = await restoreAdminSessionFromServer();
      if (restored) {
        return { status: 'unlocked', session: restored };
      }

      if (!firebaseUser || !isAuthorizedAdminEmail(firebaseUser.email)) {
        return { status: 'not_admin' };
      }

      const status = await fetchAdminAuthStatus();
      if (status.require2FA) {
        return { status: 'requires_2fa' };
      }

      const idToken = await firebaseUser.getIdToken(true);
      const res = await verifyAdminFirebaseLogin(idToken);
      if (res.success && res.session) {
        return { status: 'unlocked', session: res.session };
      }
      return {
        status: 'error',
        error: res.error || 'Administrator Google verification failed.',
      };
    } catch (err: any) {
      return {
        status: 'error',
        error: err?.message || 'Unable to verify administrator session with server.',
      };
    } finally {
      pendingAutoUnlockPromise = null;
    }
  })();

  return pendingAutoUnlockPromise;
}

/**
 * Returns the active, unexpired in-memory AdminSession, or null if none
 */
export function getActiveAdminSession(): AdminSession | null {
  if (!activeAdminSession) return null;
  if (
    (activeAdminSession.role && activeAdminSession.role !== 'admin') ||
    !isAuthorizedAdminEmail(activeAdminSession.email)
  ) {
    setActiveAdminSession(null);
    return null;
  }
  if (Date.now() >= activeAdminSession.expiresAt) {
    setActiveAdminSession(null);
    return null;
  }
  return activeAdminSession;
}

let pendingRestorePromise: Promise<AdminSession | null> | null = null;

/**
 * Restores an active server-verified admin session from the HttpOnly Secure cookie across page refreshes.
 * Never exposes the raw session secret into client storage.
 */
export async function restoreAdminSessionFromServer(): Promise<AdminSession | null> {
  const existing = getActiveAdminSession();
  if (existing) return existing;
  if (pendingRestorePromise) return pendingRestorePromise;

  pendingRestorePromise = (async () => {
    try {
      const res = await fetch('/api/admin/auth/session', {
        method: 'GET',
        credentials: 'include',
        cache: 'no-store',
      });
      if (!res.ok) return null;
      const data = (await res.json()) as Record<string, any>;
      if (data?.authenticated !== true || !data?.session) {
        return null;
      }
      if (
        data?.success &&
        data?.session?.email &&
        data?.session?.role === 'admin' &&
        isAuthorizedAdminEmail(data.session.email)
      ) {
        const restored: AdminSession = {
          email: data.session.email,
          role: 'admin',
          verifiedAt: data.session.verifiedAt || new Date().toISOString(),
          expiresAt: typeof data.session.expiresAt === 'number' ? data.session.expiresAt : Date.now() + 60 * 60 * 1000,
          token: typeof data.session.token === 'string' ? data.session.token : '',
          cookieAuthenticated: Boolean(data.session.cookieAuthenticated || !data.session.token),
        };
        setActiveAdminSession(restored);
        return restored;
      }
      return null;
    } catch {
      return null;
    } finally {
      pendingRestorePromise = null;
    }
  })();

  return pendingRestorePromise;
}

/**
 * Authorization headers helper for authenticated admin API requests
 * Includes same-origin CSRF header and Bearer token when held in memory.
 */
export function getAdminAuthHeaders(): Record<string, string> {
  const session = getActiveAdminSession();
  if (!session) return {};
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (session.token) {
    headers.Authorization = `Bearer ${session.token}`;
  }
  return headers;
}

/**
 * Immediately revokes the server session, clears the HttpOnly cookie, and clears in-memory admin credentials
 */
export function clearAdminSession(): void {
  const existing = activeAdminSession;
  setActiveAdminSession(null);
  const headers: Record<string, string> = {
    'X-Requested-With': 'XMLHttpRequest',
  };
  if (existing?.token) {
    headers.Authorization = `Bearer ${existing.token}`;
  }
  fetch('/api/admin/auth/logout', {
    method: 'POST',
    credentials: 'include',
    headers,
  }).catch(() => {});
}

/**
 * Fetch authenticated admin security details (TOTP status, QR URI, recovery count)
 */
export async function fetchAdminSecurityInfo(): Promise<AdminSecurityDetails> {
  if (!getActiveAdminSession()) {
    throw new Error('Active administrator session required.');
  }
  const headers = getAdminAuthHeaders();
  const res = await fetch('/api/admin/auth/security', {
    method: 'GET',
    credentials: 'include',
    headers,
    cache: 'no-store',
  });
  const data = (await res.json()) as Record<string, any>;
  if (res.status === 401) {
    setActiveAdminSession(null);
  }
  if (!res.ok || !data?.success || !data?.security) {
    throw new Error(data?.error || 'Failed to load security configuration.');
  }
  return data.security as AdminSecurityDetails;
}

/**
 * Rotate server-hashed master password (requires current password)
 */
export async function updateAdminPassword(
  currentPassword: string,
  newPassword: string
): Promise<void> {
  if (!getActiveAdminSession()) {
    throw new Error('Active administrator session required.');
  }
  const headers = getAdminAuthHeaders();
  const res = await fetch('/api/admin/auth/change-password', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ currentPassword, newPassword }),
  });
  const data = (await res.json()) as Record<string, any>;
  if (res.status === 401 && data?.error?.includes('session')) {
    setActiveAdminSession(null);
  }
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || 'Failed to update master password.');
  }
}

/**
 * Toggle 2FA requirement or explicitly rotate TOTP secret on server-stored admin credentials
 */
export async function setAdminTwoFactorEnabled(
  enabled: boolean,
  rotateSecret: boolean = false
): Promise<AdminSecurityDetails> {
  if (!getActiveAdminSession()) {
    throw new Error('Active administrator session required.');
  }
  const headers = getAdminAuthHeaders();
  const res = await fetch('/api/admin/auth/2fa', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
    body: JSON.stringify({ enabled, rotateSecret }),
  });
  const data = (await res.json()) as Record<string, any>;
  if (!res.ok || !data?.success || !data?.security) {
    throw new Error(data?.error || 'Failed to update 2FA setting.');
  }
  return data.security as AdminSecurityDetails;
}

/**
 * Generate a fresh set of one-time recovery codes (returned once)
 */
export async function regenerateAdminRecoveryCodes(): Promise<string[]> {
  if (!getActiveAdminSession()) {
    throw new Error('Active administrator session required.');
  }
  const headers = getAdminAuthHeaders();
  const res = await fetch('/api/admin/auth/recovery-codes/regenerate', {
    method: 'POST',
    credentials: 'include',
    headers,
  });
  const data = (await res.json()) as Record<string, any>;
  if (!res.ok || !data?.success || !Array.isArray(data?.recoveryCodes)) {
    throw new Error(data?.error || 'Failed to regenerate recovery codes.');
  }
  return data.recoveryCodes as string[];
}

/**
 * Checks if a given email matches the designated sanctuary administrator
 */
export function isAuthorizedAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase();
}
