import {
  getActiveGuestUser,
  clearActiveGuestUser,
  onGuestAuthStateChanged,
  saveActiveGuestUser,
} from './guestAuth';
import {
  getActiveAdminSession,
  onAdminSessionChange,
  restoreAdminSessionFromServer,
  AUTHORIZED_ADMIN_EMAIL,
} from './adminAuth';
import { isCategoryAllowed } from './cookieConsent';

import type { UserRole, UserPermission } from './teamPermissions';
export type { UserRole, UserPermission };
export {
  ALL_PERMISSIONS,
  PERMISSION_PRESETS,
  getMatchingPermissionPreset,
  hasEffectivePermission,
  getPermittedStudioTabs,
  canAccessTeamStudio,
  isActiveTeamMember,
} from './teamPermissions';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  photoURL: string;
  role: UserRole;
  permissions?: UserPermission[];
  status: 'active' | 'suspended';
  totalVisits: number;
  totalDurationSeconds: number;
  createdAt: string;
  lastLoginAt: string;
  isGuest?: boolean;
  lifetimeWavTracksDownloaded?: number;
  lifetimeWavMinutesDownloaded?: number;
}

export interface VisitLogEntry {
  userId?: string;
  userName?: string;
  userEmail?: string;
  role?: string;
  action: string;
  feature?: string;
  frequencyHz?: number;
  brainwaveMode?: string;
  durationSeconds?: number;
  timestamp?: string;
  userAgent?: string;
}

export { getActiveGuestUser, clearActiveGuestUser, onGuestAuthStateChanged, saveActiveGuestUser };

const createAdminProfile = (email?: string): UserProfile => ({
  uid: 'admin_sanctuary_master',
  email: email || AUTHORIZED_ADMIN_EMAIL,
  displayName: 'Sanctuary Lead',
  photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=admin-sanctuary',
  role: 'admin',
  status: 'active',
  totalVisits: 1,
  totalDurationSeconds: 0,
  createdAt: new Date().toISOString(),
  lastLoginAt: new Date().toISOString(),
});

/**
 * Non-blocking deferred auth subscription.
 * Delivers immediate admin / guest state from localStorage on first paint with zero network cost.
 * Initializes Firebase Auth in background/idle time without delaying LCP or blocking main thread.
 */
export function subscribeToSanctuaryAuth(
  onUserChange: (user: UserProfile | null) => void
): () => void {
  let unsubFirebase: (() => void) | null = null;
  let isCancelled = false;

  // 1. Immediately reflect cached admin or guest session
  const initialAdmin = getActiveAdminSession();
  if (initialAdmin) {
    onUserChange(createAdminProfile(initialAdmin.email));
  } else {
    const initialGuest = getActiveGuestUser();
    if (initialGuest) {
      onUserChange(initialGuest as unknown as UserProfile);
    }
  }

  // 2. Restore server-verified HttpOnly cookie admin session across page refreshes (non-blocking)
  if (!initialAdmin && typeof window !== 'undefined') {
    restoreAdminSessionFromServer().catch(() => {});
  }

  // 3. Listen to admin 2FA session changes
  const unsubAdmin = onAdminSessionChange((session) => {
    if (isCancelled) return;
    if (session) {
      onUserChange(createAdminProfile(session.email));
    } else {
      const guest = getActiveGuestUser();
      onUserChange(guest as unknown as UserProfile | null);
    }
  });

  // 4. Listen to guest auth events (instant local storage events)
  const unsubGuest = onGuestAuthStateChanged((guest) => {
    if (!isCancelled && guest && !getActiveAdminSession()) {
      onUserChange(guest as unknown as UserProfile);
    }
  });

  // 5. Deferred Firebase initialization: rehydrate returning Firebase users (IndexedDB / session hint / legacy localStorage)
  // while keeping 0 KB Firebase JS download for first-time anonymous visitors
  let hasTriggered = false;

  const triggerFirebaseInit = async () => {
    if (hasTriggered || isCancelled) return;
    hasTriggered = true;

    try {
      const { initFirebaseSession } = await import('./firebaseAuthService');
      const unsub = await initFirebaseSession(
        onUserChange,
        clearActiveGuestUser,
        createAdminProfile,
        getActiveAdminSession,
        getActiveGuestUser
      );
      if (unsub && !isCancelled) {
        unsubFirebase = unsub;
      }
    } catch (err) {
      console.warn('Deferred auth initialization notice:', err);
    }
  };

  const scheduleFirebaseInit = () => {
    if (isCancelled || hasTriggered) return;
    if ('requestIdleCallback' in window) {
      (window as any).requestIdleCallback(() => triggerFirebaseInit(), { timeout: 2500 });
    } else {
      setTimeout(triggerFirebaseInit, 1200);
    }
  };

  if (typeof window !== 'undefined') {
    let hasStoredSession = false;
    try {
      if (localStorage.getItem('aura_fb_session_hint') === '1') {
        hasStoredSession = true;
      } else {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (key && key.startsWith('firebase:authUser:')) {
            hasStoredSession = true;
            break;
          }
        }
      }
    } catch {}

    if (hasStoredSession) {
      scheduleFirebaseInit();
    } else if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
      // Detect existing returning Firebase JS v12 users whose session lives in IndexedDB
      indexedDB
        .databases()
        .then((dbs) => {
          if (
            !isCancelled &&
            Array.isArray(dbs) &&
            dbs.some((dbInfo) => dbInfo?.name === 'firebaseLocalStorageDb')
          ) {
            scheduleFirebaseInit();
          }
        })
        .catch(() => {});
    }
  }

  return () => {
    isCancelled = true;
    if (unsubFirebase) unsubFirebase();
    if (unsubAdmin) unsubAdmin();
    if (unsubGuest) unsubGuest();
  };
}

let lastUsageEventKey = '';
let lastUsageEventAt = 0;

/**
 * Non-blocking, consent-aware telemetry event logger.
 * Sends asynchronous application/json beacon or keepalive fetch without loading heavy client SDKs.
 */
export function logSanctuaryUsageEvent(entry: Omit<VisitLogEntry, 'timestamp' | 'userAgent'>): void {
  if (typeof window === 'undefined') return;
  if (!isCategoryAllowed('analytics')) return;

  const action = typeof entry.action === 'string' ? entry.action.trim() : '';
  if (!action) return;

  // Deduplicate rapid identical events (e.g., StrictMode double-effects or rapid tab re-triggers)
  const dedupeKey = `${action}:${entry.feature || ''}:${entry.frequencyHz ?? ''}:${entry.brainwaveMode || ''}`;
  const now = Date.now();
  if (dedupeKey === lastUsageEventKey && now - lastUsageEventAt < 1500) {
    return;
  }
  lastUsageEventKey = dedupeKey;
  lastUsageEventAt = now;

  try {
    const payload = JSON.stringify({
      ...entry,
      action,
      timestamp: new Date().toISOString(),
      userAgent: navigator.userAgent,
    });
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const blob = new Blob([payload], { type: 'application/json' });
      const queued = navigator.sendBeacon('/api/usage-event', blob);
      if (queued) return;
    }
    fetch('/api/usage-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: payload,
      keepalive: true,
    }).catch(() => {});
  } catch {}
}
