export const MAX_FREE_DOWNLOADS = 5;
export const LIFETIME_MAX_TRACKS = MAX_FREE_DOWNLOADS;
export const DOWNLOAD_CLIP_SECONDS = 60;
export const DOWNLOAD_FADE_IN_SECONDS = 0.5;
export const DOWNLOAD_FADE_OUT_SECONDS = 1.5;

export const DOWNLOAD_DEPLETED_MESSAGE =
  'You have used your 5 free downloads. You can still listen to every tone here on the site.';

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
  usedCount: number;
  remainingTracks: number;
  maxTracks: number;
  downloadedTrackIds: string[];
  receipts: WavDownloadReceipt[];
  lastDownloadedAt?: string;
  isSignedIn: boolean;
}

export const EMPTY_SIGNED_OUT_QUOTA: UserWavQuota = {
  userId: '',
  usedCount: 0,
  remainingTracks: MAX_FREE_DOWNLOADS,
  maxTracks: MAX_FREE_DOWNLOADS,
  downloadedTrackIds: [],
  receipts: [],
  isSignedIn: false,
};

/**
 * Determine if a user profile represents a guest / anonymous session rather than a signed-in account.
 */
export function isGuestUser(
  user: { uid?: string; isGuest?: boolean; email?: string | null } | null | undefined
): boolean {
  if (!user || typeof user !== 'object') return true;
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
 * Resolve a fresh Firebase ID token for the active signed-in Firebase user.
 */
async function getVerifiedFirebaseIdToken(): Promise<{ uid: string; idToken: string } | null> {
  try {
    const { auth } = await import('./firebase');
    const fbUser = auth.currentUser;
    if (!fbUser || !fbUser.uid || fbUser.isAnonymous) return null;
    const idToken = await fbUser.getIdToken();
    if (!idToken) return null;
    return { uid: fbUser.uid, idToken };
  } catch {
    return null;
  }
}

export async function hasActiveVerifiedFirebaseUser(): Promise<boolean> {
  const cred = await getVerifiedFirebaseIdToken();
  return cred !== null;
}

function normalizeServerQuota(raw: any, fallbackUid: string): UserWavQuota {
  const usedCount = Math.max(
    0,
    Math.min(
      MAX_FREE_DOWNLOADS,
      typeof raw?.usedCount === 'number' && Number.isFinite(raw.usedCount) ? raw.usedCount : 0
    )
  );
  const downloadedTrackIds = Array.isArray(raw?.downloadedTrackIds)
    ? raw.downloadedTrackIds.filter((t: unknown): t is string => typeof t === 'string')
    : [];
  const remainingTracks = Math.max(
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
    usedCount,
    remainingTracks,
    maxTracks: MAX_FREE_DOWNLOADS,
    downloadedTrackIds,
    receipts: Array.isArray(raw?.receipts) ? raw.receipts : [],
    lastDownloadedAt: typeof raw?.lastDownloadedAt === 'string' ? raw.lastDownloadedAt : undefined,
    isSignedIn: true,
  };
}

function dispatchQuotaChanged(quota: UserWavQuota): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('aura-wav-quota-changed', { detail: quota }));
  }
}

/**
 * Non-persistent in-memory default helper.
 */
export function getInitialUserWavQuota(isSignedIn = false, userId = ''): UserWavQuota {
  return {
    userId: isSignedIn ? userId : '',
    usedCount: 0,
    remainingTracks: MAX_FREE_DOWNLOADS,
    maxTracks: MAX_FREE_DOWNLOADS,
    downloadedTrackIds: [],
    receipts: [],
    isSignedIn,
  };
}

/**
 * Fetch authoritative download quota from the server, keyed by verified Firebase UID.
 */
export async function fetchUserWavQuota(): Promise<UserWavQuota> {
  const cred = await getVerifiedFirebaseIdToken();
  if (!cred) {
    return EMPTY_SIGNED_OUT_QUOTA;
  }

  const res = await fetch('/api/downloads/quota', {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${cred.idToken}`,
      Accept: 'application/json',
    },
    cache: 'no-store',
  });

  if (res.status === 401) {
    return EMPTY_SIGNED_OUT_QUOTA;
  }

  const data = (await res.json().catch(() => null)) as Record<string, any> | null;
  if (!res.ok || !data?.success || !data?.quota) {
    throw new Error(data?.error || 'Unable to verify download quota from server.');
  }

  const quota = normalizeServerQuota(data.quota, cred.uid);
  dispatchQuotaChanged(quota);
  return quota;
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

/**
 * Authorize & record a track download on the server for the signed-in user.
 * Distinct tracks are counted once; re-downloading an unlocked track returns alreadyUnlocked: true
 * without consuming another slot.
 */
export async function recordWavDownload(params: {
  trackId: string;
  freqHz: number;
  brainwaveMode: string;
  presetName?: string;
  fileName: string;
  format?: 'wav' | 'mp3';
}): Promise<{ quota: UserWavQuota; alreadyUnlocked: boolean }> {
  const cred = await getVerifiedFirebaseIdToken();
  if (!cred) {
    throw new SignInRequiredError();
  }

  const res = await fetch('/api/downloads/record', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${cred.idToken}`,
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

  if (res.status === 401) {
    throw new SignInRequiredError();
  }

  const data = (await res.json().catch(() => null)) as Record<string, any> | null;
  if (res.status === 403 && data?.limitReached) {
    const quota = normalizeServerQuota(data.quota, cred.uid);
    dispatchQuotaChanged(quota);
    throw new DownloadLimitReachedError(data.error || DOWNLOAD_DEPLETED_MESSAGE, quota);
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
