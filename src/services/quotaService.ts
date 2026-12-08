import { getActiveAdminSession, getAdminAuthHeaders } from './adminAuth';

export const MAX_FREE_DOWNLOADS = 5;
export const LIFETIME_MAX_TRACKS = MAX_FREE_DOWNLOADS;
export const DOWNLOAD_CLIP_SECONDS = 60;
export const DOWNLOAD_FADE_IN_SECONDS = 0.5;
export const DOWNLOAD_FADE_OUT_SECONDS = 1.5;

export const DOWNLOAD_DEPLETED_MESSAGE =
  'You have used your 5 free downloads. You can still listen to every tone here on the site.';
export const DOWNLOAD_UNAVAILABLE_MESSAGE =
  'Download count is unavailable from the server. New downloads are paused until connection succeeds.';

const LEGACY_QUOTA_PREFIX = 'aura_wav_quota_';
const LEGACY_QUOTA_GUEST_KEY = 'aura_wav_quota_guest';

/**
 * Remove any legacy client-side download quota keys from localStorage and sessionStorage.
 * Download counts and unlocked track IDs live exclusively in Firestore on the server.
 */
export function purgeLegacyDownloadQuotaStorage(): void {
  if (typeof window === 'undefined') return;
  const storages: Storage[] = [];
  try {
    if (window.localStorage) storages.push(window.localStorage);
  } catch {}
  try {
    if (window.sessionStorage) storages.push(window.sessionStorage);
  } catch {}

  for (const storage of storages) {
    try {
      storage.removeItem(LEGACY_QUOTA_GUEST_KEY);
      const keysToRemove: string[] = [];
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (key && key.startsWith(LEGACY_QUOTA_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      for (const key of keysToRemove) {
        storage.removeItem(key);
      }
    } catch {}
  }
}

// Immediately scrub legacy browser storage keys on module load
purgeLegacyDownloadQuotaStorage();

export type QuotaStatus = 'signed_out' | 'loading' | 'ready' | 'unavailable';

export interface WavDownloadReceipt {
  id: string;
  trackId: string;
  timestamp: string;
  durationSeconds: number;
  freqHz: number;
  brainwaveMode: string;
  presetName?: string;
  fileName: string;
  format?: 'wav' | 'mp3';
}

export interface UserWavQuota {
  userId: string;
  status: QuotaStatus;
  usedCount: number;
  remainingTracks: number;
  maxTracks: number;
  downloadedTrackIds: string[];
  receipts: WavDownloadReceipt[];
  lastDownloadedAt?: string;
  isSignedIn: boolean;
  isAdmin?: boolean;
}

export const EMPTY_SIGNED_OUT_QUOTA: UserWavQuota = {
  userId: '',
  status: 'signed_out',
  usedCount: 0,
  remainingTracks: MAX_FREE_DOWNLOADS,
  maxTracks: MAX_FREE_DOWNLOADS,
  downloadedTrackIds: [],
  receipts: [],
  isSignedIn: false,
  isAdmin: false,
};

export const UNAVAILABLE_QUOTA: UserWavQuota = {
  userId: '',
  status: 'unavailable',
  usedCount: 0,
  remainingTracks: 0,
  maxTracks: MAX_FREE_DOWNLOADS,
  downloadedTrackIds: [],
  receipts: [],
  isSignedIn: true,
  isAdmin: false,
};

export function isAdminUser(
  user: { role?: string } | null | undefined
): boolean {
  return user?.role === 'admin';
}

/**
 * Determine if a user profile represents a guest / anonymous session rather than a signed-in account.
 */
export function isGuestUser(
  user: { uid?: string; isGuest?: boolean; email?: string | null; role?: string } | null | undefined
): boolean {
  if (!user || typeof user !== 'object') return true;
  if (user.role === 'admin') return false;
  if (!user.uid || typeof user.uid !== 'string') return true;
  if (user.isGuest === true) return true;
  if (
    user.uid === 'guest' ||
    user.uid.startsWith('guest_') ||
    user.uid.startsWith('member_') ||
    user.uid === 'admin_sanctuary_master'
  ) {
    return true;
  }
  if (typeof user.email === 'string' && user.email.includes('@aura432.sanctuary')) return true;
  return false;
}

/**
 * Build a deterministic canonical track identifier from the active audio configuration
 * so downloading the same tone again is recognized by the server and never consumes another slot.
 */
export function buildCanonicalTrackId(params: {
  baseFreq?: number;
  brainwaveMode?: string;
  isMusicalMode?: boolean;
  activeNatureSounds?: Array<{ id?: string; enabled?: boolean; volume?: number }>;
}): string {
  const safeFreq =
    typeof params.baseFreq === 'number' && Number.isFinite(params.baseFreq) && params.baseFreq > 0
      ? Number(params.baseFreq.toFixed(2))
      : 432;
  const rawMode =
    typeof params.brainwaveMode === 'string' && params.brainwaveMode.trim()
      ? params.brainwaveMode.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
      : 'alpha_healing';
  const musicFlag = params.isMusicalMode ? '1' : '0';
  const layers = Array.isArray(params.activeNatureSounds)
    ? params.activeNatureSounds
        .filter((s) => s && s.enabled && typeof s.id === 'string' && s.id.trim())
        .map((s) => {
          const cleanId = String(s.id).trim().replace(/[^a-zA-Z0-9_-]/g, '_');
          const vol =
            typeof s.volume === 'number' && Number.isFinite(s.volume)
              ? Number(s.volume).toFixed(2)
              : '0.50';
          return `${cleanId}:${vol}`;
        })
        .sort()
        .join(',')
    : '';
  const raw = `${safeFreq}hz|${rawMode}|music:${musicFlag}|layers:${layers || 'none'}`;
  return raw.slice(0, 200);
}

/**
 * Resolve authentication headers for the active signed-in Firebase user or verified Admin session.
 */
async function getVerifiedQuotaAuth(): Promise<{
  uid: string;
  headers: Record<string, string>;
  useCredentials: boolean;
} | null> {
  const adminSess = getActiveAdminSession();
  if (adminSess) {
    return {
      uid: `admin:${adminSess.email.trim().toLowerCase()}`,
      headers: getAdminAuthHeaders(),
      useCredentials: true,
    };
  }
  try {
    const { auth } = await import('./firebase');
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.uid || fbUser.isAnonymous) return null;
    const idToken = await fbUser.getIdToken();
    if (!idToken) return null;
    return {
      uid: fbUser.uid,
      headers: { Authorization: `Bearer ${idToken}` },
      useCredentials: false,
    };
  } catch {
    return null;
  }
}

export async function hasActiveVerifiedFirebaseUser(): Promise<boolean> {
  const cred = await getVerifiedQuotaAuth();
  return cred !== null;
}

function normalizeServerQuota(raw: any, fallbackUid: string): UserWavQuota {
  const isAdmin = Boolean(raw?.isAdmin);
  const usedCount = isAdmin
    ? 0
    : Math.max(
        0,
        Math.min(
          MAX_FREE_DOWNLOADS,
          typeof raw?.usedCount === 'number' && Number.isFinite(raw.usedCount) ? raw.usedCount : 0
        )
      );
  const downloadedTrackIds = Array.isArray(raw?.downloadedTrackIds)
    ? raw.downloadedTrackIds.filter((t: unknown): t is string => typeof t === 'string')
    : [];
  const remainingTracks = isAdmin
    ? MAX_FREE_DOWNLOADS
    : Math.max(
        0,
        Math.min(
          MAX_FREE_DOWNLOADS,
          typeof raw?.remainingTracks === 'number' && Number.isFinite(raw.remainingTracks)
            ? raw.remainingTracks
            : MAX_FREE_DOWNLOADS - usedCount
        )
      );
  return {
    userId: typeof raw?.userId === 'string' && raw.userId ? raw.userId : fallbackUid,
    status: 'ready',
    usedCount,
    remainingTracks,
    maxTracks: MAX_FREE_DOWNLOADS,
    downloadedTrackIds,
    receipts: Array.isArray(raw?.receipts) ? raw.receipts : [],
    lastDownloadedAt: typeof raw?.lastDownloadedAt === 'string' ? raw.lastDownloadedAt : undefined,
    isSignedIn: true,
    isAdmin,
  };
}

function dispatchQuotaChanged(quota: UserWavQuota): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aura-wav-quota-changed', { detail: quota }));
  }
}

/**
 * Non-persistent in-memory initial state helper (never grants a fake 5-download count while loading).
 */
export function getInitialUserWavQuota(
  isSignedIn = false,
  userId = '',
  isAdmin = false
): UserWavQuota {
  if (!isSignedIn) {
    return EMPTY_SIGNED_OUT_QUOTA;
  }
  if (isAdmin) {
    return {
      userId,
      status: 'ready',
      usedCount: 0,
      remainingTracks: MAX_FREE_DOWNLOADS,
      maxTracks: MAX_FREE_DOWNLOADS,
      downloadedTrackIds: [],
      receipts: [],
      isSignedIn: true,
      isAdmin: true,
    };
  }
  return {
    userId,
    status: 'loading',
    usedCount: 0,
    remainingTracks: 0,
    maxTracks: MAX_FREE_DOWNLOADS,
    downloadedTrackIds: [],
    receipts: [],
    isSignedIn: true,
    isAdmin: false,
  };
}

export class DownloadLimitReachedError extends Error {
  quota: UserWavQuota;
  constructor(message: string, quota: UserWavQuota) {
    super(message);
    this.name = 'DownloadLimitReachedError';
    this.quota = quota;
  }
}

export class SignInRequiredError extends Error {
  constructor(message = 'Please sign in to download tracks.') {
    super(message);
    this.name = 'SignInRequiredError';
  }
}

export class QuotaUnavailableError extends Error {
  quota: UserWavQuota;
  constructor(message = DOWNLOAD_UNAVAILABLE_MESSAGE, quota: UserWavQuota = UNAVAILABLE_QUOTA) {
    super(message);
    this.name = 'QuotaUnavailableError';
    this.quota = quota;
  }
}

/**
 * Fetch authoritative download quota from Firestore via the server, keyed by verified user identity.
 * Fails closed: on any read failure, dispatches UNAVAILABLE_QUOTA and throws QuotaUnavailableError.
 */
export async function fetchUserWavQuota(): Promise<UserWavQuota> {
  purgeLegacyDownloadQuotaStorage();

  const cred = await getVerifiedQuotaAuth();
  if (!cred) {
    dispatchQuotaChanged(EMPTY_SIGNED_OUT_QUOTA);
    return EMPTY_SIGNED_OUT_QUOTA;
  }

  let res: Response;
  try {
    res = await fetch('/api/downloads/quota', {
      method: 'GET',
      credentials: cred.useCredentials ? 'include' : 'same-origin',
      headers: {
        ...cred.headers,
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
  } catch {
    const unavailableQuota: UserWavQuota = { ...UNAVAILABLE_QUOTA, userId: cred.uid };
    dispatchQuotaChanged(unavailableQuota);
    throw new QuotaUnavailableError(DOWNLOAD_UNAVAILABLE_MESSAGE, unavailableQuota);
  }

  if (res.status === 401) {
    dispatchQuotaChanged(EMPTY_SIGNED_OUT_QUOTA);
    return EMPTY_SIGNED_OUT_QUOTA;
  }

  const data = (await res.json().catch(() => null)) as Record<string, any> | null;
  if (!res.ok || !data?.success || !data?.quota) {
    const unavailableQuota: UserWavQuota = { ...UNAVAILABLE_QUOTA, userId: cred.uid };
    dispatchQuotaChanged(unavailableQuota);
    throw new QuotaUnavailableError(
      data?.error || DOWNLOAD_UNAVAILABLE_MESSAGE,
      unavailableQuota
    );
  }

  const quota = normalizeServerQuota(data.quota, cred.uid);
  dispatchQuotaChanged(quota);
  return quota;
}

/**
 * Authorize & record a track download in Firestore on the server for the signed-in user.
 * Admin accounts are skipped by the server before counting; non-admin accounts count distinct tracks once.
 * Fails closed: if Firestore is unavailable, blocks the download with QuotaUnavailableError.
 */
export async function recordWavDownload(params: {
  trackId: string;
  freqHz: number;
  brainwaveMode: string;
  presetName?: string;
  fileName: string;
  format?: 'wav' | 'mp3';
}): Promise<{ quota: UserWavQuota; alreadyUnlocked: boolean }> {
  purgeLegacyDownloadQuotaStorage();

  const cred = await getVerifiedQuotaAuth();
  if (!cred) {
    throw new SignInRequiredError();
  }

  let res: Response;
  try {
    res = await fetch('/api/downloads/record', {
      method: 'POST',
      credentials: cred.useCredentials ? 'include' : 'same-origin',
      headers: {
        ...cred.headers,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        trackId: params.trackId,
        freqHz: params.freqHz,
        brainwaveMode: params.brainwaveMode,
        presetName: params.presetName,
        fileName: params.fileName,
        format: params.format || 'wav',
      }),
    });
  } catch {
    const unavailableQuota: UserWavQuota = { ...UNAVAILABLE_QUOTA, userId: cred.uid };
    dispatchQuotaChanged(unavailableQuota);
    throw new QuotaUnavailableError(DOWNLOAD_UNAVAILABLE_MESSAGE, unavailableQuota);
  }

  if (res.status === 401) {
    throw new SignInRequiredError();
  }

  const data = (await res.json().catch(() => null)) as Record<string, any> | null;
  if (res.status === 403 && data?.limitReached) {
    const quota = normalizeServerQuota(data.quota, cred.uid);
    dispatchQuotaChanged(quota);
    throw new DownloadLimitReachedError(data.error || DOWNLOAD_DEPLETED_MESSAGE, quota);
  }

  if (res.status === 503 || data?.unavailable) {
    const unavailableQuota: UserWavQuota = { ...UNAVAILABLE_QUOTA, userId: cred.uid };
    dispatchQuotaChanged(unavailableQuota);
    throw new QuotaUnavailableError(
      data?.error || DOWNLOAD_UNAVAILABLE_MESSAGE,
      unavailableQuota
    );
  }

  if (!res.ok || !data?.success || !data?.quota) {
    throw new Error(data?.error || 'Could not record download on server.');
  }

  const quota = normalizeServerQuota(data.quota, cred.uid);
  dispatchQuotaChanged(quota);
  return {
    quota,
    alreadyUnlocked: Boolean(data.alreadyUnlocked),
  };
}
