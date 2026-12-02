import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getFirestore,
  initializeFirestore,
  Firestore,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  collection,
  query,
  orderBy,
  limit,
  getDocs,
  getDocFromServer,
  getCountFromServer,
  addDoc,
  deleteDoc,
  where,
  onSnapshot,
  setLogLevel,
} from 'firebase/firestore';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  User as FirebaseUser,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  AUTHORIZED_ADMIN_EMAIL,
  isAuthorizedAdminEmail,
  getActiveAdminSession,
  clearAdminSession,
  getAdminAuthHeaders,
} from './adminAuth';
import {
  UserRole,
  UserPermission,
  ALL_PERMISSIONS,
  PERMISSION_PRESETS,
  normalizeEmailToDocId,
} from './teamPermissions';

export type { UserRole, UserPermission };
export { ALL_PERMISSIONS, PERMISSION_PRESETS, normalizeEmailToDocId };

/**
 * Returns verified Admin headers if an Admin session is active, otherwise attaches the
 * active Firebase ID token (for Team Staff scoped server endpoints such as URL fetching & approval alerts).
 */
export async function getStaffOrAdminAuthHeaders(): Promise<Record<string, string>> {
  const adminHeaders = getAdminAuthHeaders();
  if (Object.keys(adminHeaders).length > 0 && getActiveAdminSession()) {
    return adminHeaders;
  }
  try {
    const fbUser = auth.currentUser;
    if (fbUser) {
      const idToken = await fbUser.getIdToken();
      if (idToken) {
        return {
          Authorization: `Bearer ${idToken}`,
          'X-Requested-With': 'XMLHttpRequest',
        };
      }
    }
  } catch (err) {
    console.debug('[Auth] Unable to resolve Firebase ID token for staff request:', err);
  }
  return adminHeaders;
}

export function hasUserPermission(user: UserProfile | null | undefined, permission: UserPermission): boolean {
  if (!user) return false;
  if (user.role === 'admin' && Boolean(getActiveAdminSession())) return true;
  if (user.role === 'team' && Array.isArray(user.permissions) && user.permissions.includes(permission)) return true;
  return false;
}

export function isUserAdminOrTeam(user: UserProfile | null | undefined): boolean {
  if (!user) return false;
  if (user.role === 'admin' && Boolean(getActiveAdminSession())) return true;
  if (user.role === 'team') return true;
  return false;
}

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
  id?: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  action: string;
  feature: string;
  frequencyHz?: number;
  brainwaveMode?: string;
  durationSeconds?: number;
  timestamp: string;
  userAgent: string;
}

// Initialize Firebase
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Target designated database ID if provided in config (or use the project's designated database ID)
const designatedDatabaseId =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-aura432hzhealing-85fbf363-4de8-4570-b8b7-2edc94e71319';

function initSanctuaryFirestore(): Firestore {
  // Suppress @firebase/firestore's internal WebChannel retry console.error spam;
  // application-level try/catch and onSnapshot error callbacks still receive all errors.
  try {
    setLogLevel('silent');
  } catch {}
  try {
    return initializeFirestore(
      app,
      { experimentalAutoDetectLongPolling: true },
      designatedDatabaseId || undefined
    );
  } catch {
    return designatedDatabaseId
      ? getFirestore(app, designatedDatabaseId)
      : getFirestore(app);
  }
}

export const db = initSanctuaryFirestore();

export const auth = getAuth(app);
export function getSanctuaryAuth() {
  return auth;
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });
export function getGoogleProvider(): GoogleAuthProvider {
  return googleProvider;
}

import {
  onGuestAuthStateChanged,
  notifyAuthStateListeners,
  getActiveGuestUser,
  saveActiveGuestUser,
  clearActiveGuestUser,
  getOrCreateGuestUid,
} from './guestAuth';

export {
  onGuestAuthStateChanged,
  notifyAuthStateListeners,
  getActiveGuestUser,
  saveActiveGuestUser,
  clearActiveGuestUser,
  getOrCreateGuestUid,
};
export { onAuthStateChanged } from 'firebase/auth';

// Connection test as required by skill guidelines
export async function validateFirestoreConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }
  try {
    await getDocFromServer(doc(db, '_health', 'ping'));
    return true;
  } catch (error: any) {
    if (isFirestoreOfflineError(error)) {
      // Verify Firestore backend reachability via standard HTTPS REST when WebChannel is blocked/interrupted
      const projectId = (firebaseConfig as { projectId?: string }).projectId;
      if (projectId && typeof fetch === 'function') {
        try {
          const controller = new AbortController();
          const timer =
            typeof window !== 'undefined'
              ? window.setTimeout(() => controller.abort(), 5000)
              : null;
          try {
            const dbId = designatedDatabaseId || '(default)';
            const res = await fetch(
              `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
                projectId
              )}/databases/${encodeURIComponent(dbId)}/documents/_health/ping`,
              { method: 'GET', headers: { Accept: 'application/json' }, signal: controller.signal }
            );
            // 200, 403, or 404 from Firestore REST confirms the backend is reachable over HTTPS
            if (res.status >= 200 && res.status < 500) {
              return true;
            }
          } finally {
            if (timer !== null) window.clearTimeout(timer);
          }
        } catch {}
      }
      console.debug('Firebase client is running in offline mode.');
      return false;
    }
    // Any other response (e.g. permission-denied) means connection reached the server
    return true;
  }
}

// Lightweight non-secret presence marker so returning Firebase users rehydrate across refreshes
// (Firebase JS v12 persists auth tokens in IndexedDB rather than localStorage)
export const FIREBASE_SESSION_HINT_KEY = 'aura_fb_session_hint';
export const GOOGLE_REDIRECT_PENDING_KEY = 'aura_google_redirect_pending';
const GOOGLE_REDIRECT_TTL_MS = 10 * 60 * 1000; // 10 minutes

export function markFirebaseSessionActive(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(FIREBASE_SESSION_HINT_KEY, '1');
  } catch {}
}

export function clearFirebaseSessionHint(): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(FIREBASE_SESSION_HINT_KEY);
  } catch {}
}

interface PendingGoogleRedirectRecord {
  mode: 'member' | 'admin';
  startedAt: number;
}

function writePendingGoogleRedirect(mode: 'member' | 'admin'): void {
  const payload = JSON.stringify({ mode, startedAt: Date.now() } satisfies PendingGoogleRedirectRecord);
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, payload);
    }
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(GOOGLE_REDIRECT_PENDING_KEY, payload);
    }
  } catch {}
}

function clearPendingGoogleRedirect(): void {
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    }
  } catch {}
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    }
  } catch {}
}

export function hasPendingGoogleRedirect(): PendingGoogleRedirectRecord | null {
  const readFrom = (storage: Storage | undefined): PendingGoogleRedirectRecord | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(GOOGLE_REDIRECT_PENDING_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PendingGoogleRedirectRecord>;
      if (
        (parsed?.mode === 'member' || parsed?.mode === 'admin') &&
        typeof parsed?.startedAt === 'number' &&
        Date.now() - parsed.startedAt < GOOGLE_REDIRECT_TTL_MS
      ) {
        return { mode: parsed.mode, startedAt: parsed.startedAt };
      }
      storage.removeItem(GOOGLE_REDIRECT_PENDING_KEY);
    } catch {}
    return null;
  };
  return (
    readFrom(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined) ||
    readFrom(typeof localStorage !== 'undefined' ? localStorage : undefined)
  );
}

// 1-Click Google Sign-In with explicit parameter validation, mobile/popup-blocked redirect fallback,
// account-collision handling, and unauthorized-domain diagnostics
export async function signInWithGoogleOneClick(
  redirectMode: 'member' | 'admin' = 'member'
): Promise<UserProfile> {
  const activeAuth = getSanctuaryAuth();
  const activeProvider = getGoogleProvider();

  if (!activeAuth || typeof activeAuth !== 'object' || !('app' in activeAuth)) {
    throw new Error('Firebase authentication service is not initialized. Please reload and try again.');
  }
  if (!(activeProvider instanceof GoogleAuthProvider)) {
    throw new Error('Google authentication provider is invalid. Please reload and try again.');
  }

  try {
    const result = await signInWithPopup(activeAuth, activeProvider);
    if (!result?.user) {
      throw new Error('Google sign-in completed without returning a user profile.');
    }
    markFirebaseSessionActive();
    clearActiveGuestUser();
    const profile = await syncUserProfile(result.user);
    notifyAuthStateListeners(profile as any);
    return profile;
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      writePendingGoogleRedirect(redirectMode);
      await signInWithRedirect(activeAuth, activeProvider);
      const redirectErr: any = new Error('Redirecting to Google Sign-In...');
      redirectErr.code = 'auth/redirect-initiated';
      throw redirectErr;
    }
    if (code === 'auth/account-exists-with-different-credential') {
      const collisionErr: any = new Error(
        'An account already exists with this email using a different sign-in method (such as Email Link). Please sign in with that method first.'
      );
      collisionErr.code = 'auth/account-exists-with-different-credential';
      throw collisionErr;
    }
    if (
      code === 'auth/unauthorized-domain' ||
      (err?.message && err.message.includes('unauthorized-domain'))
    ) {
      const hostname = typeof window !== 'undefined' ? window.location.hostname : 'current preview domain';
      const unauthorizedError: any = new Error(
        `Firebase: Error (auth/unauthorized-domain). The domain "${hostname}" is not authorized for Google Sign-In in Firebase Console.`
      );
      unauthorizedError.code = 'auth/unauthorized-domain';
      unauthorizedError.hostname = hostname;
      throw unauthorizedError;
    }
    throw err;
  }
}

export async function completeGoogleRedirectSignIn(): Promise<
  | { status: 'completed'; mode: 'member' | 'admin'; user: UserProfile; idToken?: string }
  | { status: 'none' }
  | { status: 'error'; mode: 'member' | 'admin'; error: string; code?: string }
> {
  const pending = hasPendingGoogleRedirect();
  if (!pending) return { status: 'none' };

  const activeAuth = getSanctuaryAuth();
  if (!activeAuth || typeof activeAuth !== 'object' || !('app' in activeAuth)) {
    clearPendingGoogleRedirect();
    return { status: 'none' };
  }

  try {
    const result = await getRedirectResult(activeAuth);
    if (!result?.user) {
      return { status: 'none' };
    }
    markFirebaseSessionActive();
    clearActiveGuestUser();
    const profile = await syncUserProfile(result.user);
    notifyAuthStateListeners(profile as any);
    const idToken = pending.mode === 'admin' ? await result.user.getIdToken(true) : undefined;
    return { status: 'completed', mode: pending.mode, user: profile, idToken };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : 'auth/unknown';
    if (code === 'auth/account-exists-with-different-credential') {
      return {
        status: 'error',
        mode: pending.mode,
        code,
        error:
          'An account already exists with this email using a different sign-in method (such as Email Link). Please sign in with that method first.',
      };
    }
    return {
      status: 'error',
      mode: pending.mode,
      code,
      error: err?.message || 'Google sign-in redirect could not be completed. Please try again.',
    };
  } finally {
    clearPendingGoogleRedirect();
  }
}

// ==========================================
// Firebase Email Link (Passwordless) Sign-In
// ==========================================
const EMAIL_LINK_STORAGE_KEY = 'aura_email_link_pending';
const EMAIL_LINK_RESEND_COOLDOWN_MS = 60_000;
const EMAIL_LINK_TTL_MS = 60 * 60 * 1000; // 1 hour

interface PendingEmailLinkRecord {
  email: string;
  displayName?: string;
  sentAt: number;
}

function readPendingEmailLink(): PendingEmailLinkRecord | null {
  const readFrom = (storage: Storage | undefined): PendingEmailLinkRecord | null => {
    if (!storage) return null;
    try {
      const raw = storage.getItem(EMAIL_LINK_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PendingEmailLinkRecord>;
      const sentAt = typeof parsed?.sentAt === 'number' ? parsed.sentAt : 0;
      if (sentAt > 0 && Date.now() - sentAt > EMAIL_LINK_TTL_MS) {
        storage.removeItem(EMAIL_LINK_STORAGE_KEY);
        return null;
      }
      if (typeof parsed?.email === 'string' && parsed.email.includes('@')) {
        return {
          email: parsed.email,
          displayName: typeof parsed.displayName === 'string' ? parsed.displayName : undefined,
          sentAt,
        };
      }
    } catch {}
    return null;
  };
  return (
    readFrom(typeof localStorage !== 'undefined' ? localStorage : undefined) ||
    readFrom(typeof sessionStorage !== 'undefined' ? sessionStorage : undefined)
  );
}

function writePendingEmailLink(record: PendingEmailLinkRecord): void {
  const serialized = JSON.stringify(record);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(EMAIL_LINK_STORAGE_KEY, serialized);
    }
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(EMAIL_LINK_STORAGE_KEY, serialized);
    }
  } catch {}
}

function clearPendingEmailLink(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
    }
  } catch {}
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem(EMAIL_LINK_STORAGE_KEY);
    }
  } catch {}
}

export function getPendingEmailLinkAddress(): { email: string; displayName?: string; sentAt: number } | null {
  return readPendingEmailLink();
}

export function stripEmailLinkParamsFromUrl(): void {
  if (typeof window === 'undefined' || !window.history?.replaceState) return;
  try {
    const current = new URL(window.location.href);
    const sensitiveParams = ['apiKey', 'oobCode', 'mode', 'lang', 'continueUrl', 'tenantId'];
    let changed = false;
    for (const param of sensitiveParams) {
      if (current.searchParams.has(param)) {
        current.searchParams.delete(param);
        changed = true;
      }
    }
    if (changed) {
      const cleanPath = `${current.pathname}${current.searchParams.toString() ? `?${current.searchParams.toString()}` : ''}${current.hash}`;
      window.history.replaceState(null, '', cleanPath);
    }
  } catch {}
}

function buildSafeEmailLinkContinueUrl(): string {
  if (typeof window === 'undefined') return 'https://aura432hz.com/';
  // Strictly lock continuation target to the current application origin root (prevents open redirects)
  return `${window.location.origin}/`;
}

export function isIncomingEmailSignInLink(url?: string): boolean {
  if (typeof window === 'undefined') return false;
  const activeAuth = getSanctuaryAuth();
  if (!activeAuth || typeof activeAuth !== 'object' || !('app' in activeAuth)) return false;
  try {
    return isSignInWithEmailLink(activeAuth, url || window.location.href);
  } catch {
    return false;
  }
}

export async function sendEmailSignInLink(
  email: string,
  displayName?: string
): Promise<{
  success: boolean;
  message: string;
  cooldownRemainingSeconds?: number;
  code?: string;
}> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || cleanEmail.length > 254) {
    return {
      success: false,
      message: 'Please enter a valid email address.',
      code: 'auth/invalid-email',
    };
  }

  const pending = readPendingEmailLink();
  if (pending && pending.sentAt > 0) {
    const elapsed = Date.now() - pending.sentAt;
    if (elapsed < EMAIL_LINK_RESEND_COOLDOWN_MS) {
      const remaining = Math.max(1, Math.ceil((EMAIL_LINK_RESEND_COOLDOWN_MS - elapsed) / 1000));
      return {
        success: false,
        message: `Please wait ${remaining} seconds before requesting another sign-in link.`,
        cooldownRemainingSeconds: remaining,
        code: 'auth/cooldown',
      };
    }
  }

  const activeAuth = getSanctuaryAuth();
  if (!activeAuth || typeof activeAuth !== 'object' || !('app' in activeAuth)) {
    return {
      success: false,
      message: 'Authentication service is unavailable right now. Please reload and try again.',
      code: 'auth/not-initialized',
    };
  }

  const cleanName = typeof displayName === 'string' ? displayName.trim().slice(0, 80) : undefined;
  const actionCodeSettings = {
    url: buildSafeEmailLinkContinueUrl(),
    handleCodeInApp: true,
  };

  try {
    await sendSignInLinkToEmail(activeAuth, cleanEmail, actionCodeSettings);
    writePendingEmailLink({
      email: cleanEmail,
      displayName: cleanName || undefined,
      sentAt: Date.now(),
    });
    // Uniform non-enumerating confirmation message
    return {
      success: true,
      message:
        'If this email can receive messages, a single-use sign-in link has been sent. Open the link from your inbox to finish signing in.',
      cooldownRemainingSeconds: Math.ceil(EMAIL_LINK_RESEND_COOLDOWN_MS / 1000),
    };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : 'auth/unknown';
    if (code === 'auth/operation-not-allowed') {
      return {
        success: false,
        code,
        message:
          'Passwordless Email Link sign-in is not yet enabled in Firebase Console (Authentication → Sign-in method → Email/Password → Email link). Use Google Sign-In or Guest mode in the meantime.',
      };
    }
    if (code === 'auth/unauthorized-continue-uri' || code === 'auth/invalid-continue-uri') {
      return {
        success: false,
        code,
        message:
          'This domain is not yet authorized for Email Link sign-in in Firebase Console. Please use Google Sign-In or add this domain under Firebase Authorized Domains.',
      };
    }
    if (code === 'auth/too-many-requests') {
      return {
        success: false,
        code,
        message: 'Too many sign-in link requests. Please wait a few minutes before trying again.',
      };
    }
    return {
      success: false,
      code,
      message: 'Unable to send a sign-in link right now. Please try again shortly.',
    };
  }
}

export async function completeEmailLinkSignIn(
  providedEmail?: string,
  providedName?: string
): Promise<
  | { status: 'completed'; user: UserProfile }
  | { status: 'needs_email' }
  | { status: 'not_email_link' }
  | { status: 'error'; error: string; code?: string }
> {
  if (typeof window === 'undefined') return { status: 'not_email_link' };
  const href = window.location.href;
  const activeAuth = getSanctuaryAuth();
  if (!activeAuth || !isSignInWithEmailLink(activeAuth, href)) {
    return { status: 'not_email_link' };
  }

  const pending = readPendingEmailLink();
  const cleanEmail = (providedEmail || pending?.email || '').trim().toLowerCase();
  if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    // Link was opened on a different device/browser: ask user to confirm their email before consuming the link
    return { status: 'needs_email' };
  }

  const preferredName = (providedName || pending?.displayName || '').trim().slice(0, 80);

  try {
    const result = await signInWithEmailLink(activeAuth, cleanEmail, href);
    if (!result?.user) {
      return {
        status: 'error',
        error: 'Sign-in link verification completed without a user session. Please request a fresh link.',
      };
    }

    markFirebaseSessionActive();
    clearActiveGuestUser();
    const profile = await syncUserProfile(
      result.user,
      preferredName ? { displayName: preferredName } : undefined
    );
    notifyAuthStateListeners(profile as any);
    return { status: 'completed', user: profile };
  } catch (err: any) {
    const code = typeof err?.code === 'string' ? err.code : 'auth/unknown';
    if (code === 'auth/expired-action-code') {
      return {
        status: 'error',
        code,
        error: 'This sign-in link has expired. Enter your email below to request a new single-use link.',
      };
    }
    if (code === 'auth/invalid-action-code') {
      return {
        status: 'error',
        code,
        error: 'This sign-in link has already been used or is invalid. Request a fresh link below.',
      };
    }
    if (code === 'auth/invalid-email') {
      return {
        status: 'error',
        code,
        error: 'The email address does not match this sign-in link. Please request a fresh link.',
      };
    }
    return {
      status: 'error',
      code,
      error: 'Unable to verify this sign-in link. Please request a fresh single-use link.',
    };
  } finally {
    // Always remove sensitive oobCode/apiKey query parameters from the URL and clear pending session email
    stripEmailLinkParamsFromUrl();
    clearPendingEmailLink();
  }
}

// 1-Click Fast Registered Member Sign-In (Sanctuary Account with 50-minute / 5-track offline WAV export rights)
// Allows members to create a local listening profile even if popup OAuth is unavailable.
// SECURITY: Never grants 'admin' role from an unverified client profile.
export async function signInAsRegisteredMember(
  customEmail?: string,
  customDisplayName?: string
): Promise<UserProfile> {
  const storedUid = typeof localStorage !== 'undefined' ? localStorage.getItem('aura_registered_member_uid') : null;
  const memberUid = storedUid || `member_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem('aura_registered_member_uid', memberUid);
  }

  const now = new Date().toISOString();
  let existingProfile: UserProfile | null = null;
  try {
    const userRef = doc(db, 'users', memberUid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      existingProfile = snap.data() as UserProfile;
    }
  } catch (readErr) {
    console.debug('Firestore read notice during registered member login:', readErr);
  }

  const email = customEmail?.trim() || existingProfile?.email || `member_${memberUid.slice(0, 6)}@aura432.com`;
  const displayName = customDisplayName?.trim() || existingProfile?.displayName || 'Registered Sanctuary Member';
  const photoURL =
    existingProfile?.photoURL ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${memberUid}`;

  const registeredProfile: UserProfile = {
    uid: memberUid,
    email,
    displayName,
    photoURL,
    // Strictly standard user role — admin privileges require server-verified admin authentication
    role: 'user',
    status: 'active',
    isGuest: false,
    totalVisits: (existingProfile?.totalVisits || 0) + 1,
    totalDurationSeconds: existingProfile?.totalDurationSeconds || 0,
    createdAt: existingProfile?.createdAt || now,
    lastLoginAt: now,
    lifetimeWavTracksDownloaded: existingProfile?.lifetimeWavTracksDownloaded || 0,
    lifetimeWavMinutesDownloaded: existingProfile?.lifetimeWavMinutesDownloaded || 0,
  };

  try {
    const userRef = doc(db, 'users', memberUid);
    await setDoc(userRef, registeredProfile, { merge: true });
  } catch (writeErr) {
    console.debug('Firestore write notice during registered member session:', writeErr);
  }

  clearActiveGuestUser();
  saveActiveGuestUser(registeredProfile);
  notifyAuthStateListeners(registeredProfile as any);
  return registeredProfile;
}

// 1-Click Fast Guest / Meditator Sign-In
// Directly establishes persistent guest session with zero network errors or admin-restricted restrictions
export async function signInAsGuestOneClick(_requestedRole: 'user' = 'user'): Promise<UserProfile> {
  const guestUid = getOrCreateGuestUid(false);
  const now = new Date().toISOString();

  let existingProfile: UserProfile | null = getActiveGuestUser() as any;
  if (!existingProfile) {
    try {
      const userRef = doc(db, 'users', guestUid);
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        existingProfile = snap.data() as UserProfile;
      }
    } catch (readErr) {
      console.debug('Firestore read notice during guest session initialization:', readErr);
    }
  }

  const email = existingProfile?.email || `guest_${guestUid.slice(0, 6)}@aura432.sanctuary`;
  const displayName = existingProfile?.displayName || 'Mindful Traveler (Guest)';
  const photoURL =
    existingProfile?.photoURL ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${guestUid}`;

  const guestProfile: UserProfile = {
    uid: guestUid,
    email,
    displayName,
    photoURL,
    role: 'user', // Guests are strictly standard users. Admin requires 2FA & Password
    status: 'active',
    totalVisits: (existingProfile?.totalVisits || 0) + 1,
    totalDurationSeconds: existingProfile?.totalDurationSeconds || 0,
    createdAt: existingProfile?.createdAt || now,
    lastLoginAt: now,
  };

  // Attempt to persist profile to Firestore
  try {
    const userRef = doc(db, 'users', guestUid);
    await setDoc(userRef, guestProfile, { merge: true });
  } catch (dbErr) {
    console.debug('Notice: guest profile synced locally (Firestore notice):', dbErr);
  }

  saveActiveGuestUser(guestProfile as any);
  notifyAuthStateListeners(guestProfile as any);
  return guestProfile;
}

function decodeFirestoreRestValue(val: any): any {
  if (!val || typeof val !== 'object') return undefined;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('nullValue' in val) return null;
  if ('timestampValue' in val) return val.timestampValue;
  if ('arrayValue' in val) {
    const vals = Array.isArray(val.arrayValue?.values) ? val.arrayValue.values : [];
    return vals.map(decodeFirestoreRestValue);
  }
  if ('mapValue' in val) {
    const fields = val.mapValue?.fields || {};
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return undefined;
}

async function fetchFirestoreDocViaRest(
  collectionName: string,
  docId: string,
  idToken: string
): Promise<Record<string, any> | null> {
  const projectId = (firebaseConfig as { projectId?: string }).projectId;
  if (!projectId || !idToken || !docId) return null;
  const dbId = designatedDatabaseId || '(default)';
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/${encodeURIComponent(collectionName)}/${encodeURIComponent(docId)}`;
  try {
    const controller = new AbortController();
    const timer = typeof window !== 'undefined' ? window.setTimeout(() => controller.abort(), 8000) : null;
    try {
      const res = await fetch(url, {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${idToken}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { fields?: Record<string, any> } | null;
      const fields = json?.fields;
      if (!fields || typeof fields !== 'object') return null;
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries(fields)) {
        out[k] = decodeFirestoreRestValue(v);
      }
      return out;
    } finally {
      if (timer !== null) window.clearTimeout(timer);
    }
  } catch {
    return null;
  }
}

function readCachedUserProfile(uid: string): Partial<UserProfile> | null {
  if (typeof localStorage === 'undefined' || !uid) return null;
  try {
    const raw = localStorage.getItem(`aura_fb_profile_cache_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Partial<UserProfile>) : null;
  } catch {
    return null;
  }
}

function writeCachedUserProfile(profile: UserProfile): void {
  if (typeof localStorage === 'undefined' || !profile?.uid) return;
  try {
    localStorage.setItem(`aura_fb_profile_cache_${profile.uid}`, JSON.stringify(profile));
  } catch {}
}

function isFirestoreOfflineError(err: any): boolean {
  const code = typeof err?.code === 'string' ? err.code.toLowerCase() : '';
  const msg = typeof err?.message === 'string' ? err.message.toLowerCase() : '';
  return (
    code === 'unavailable' ||
    code === 'failed-precondition' ||
    msg.includes('client is offline') ||
    msg.includes('offline') ||
    msg.includes('could not reach cloud firestore')
  );
}

// Sync or create user profile in Firestore (with REST + offline-safe fallback)
export async function syncUserProfile(
  fbUser: FirebaseUser,
  overrides?: Partial<FirebaseUser>,
  forcedRole?: 'admin' | 'user'
): Promise<UserProfile> {
  const userRef = doc(db, 'users', fbUser.uid);
  let existingFromDb: UserProfile | null = null;
  let firestoreReachable = true;

  try {
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      existingFromDb = snap.data() as UserProfile;
    }
  } catch (err: any) {
    firestoreReachable = false;
    if (!isFirestoreOfflineError(err)) {
      console.debug('[Auth] Firestore user profile read notice:', err?.message || err);
    }
    // Fallback to authenticated Firestore REST API (bypasses WebChannel/proxy blocks)
    try {
      const idToken = await fbUser.getIdToken();
      const restDoc = await fetchFirestoreDocViaRest('users', fbUser.uid, idToken);
      if (restDoc) {
        existingFromDb = normalizeUserProfile(fbUser.uid, restDoc as Partial<UserProfile>);
      }
    } catch {}
  }

  const cachedProfile = !existingFromDb ? readCachedUserProfile(fbUser.uid) : null;
  const email =
    overrides?.email ||
    fbUser.email ||
    existingFromDb?.email ||
    cachedProfile?.email ||
    `user_${fbUser.uid.slice(0, 6)}@aura432.sanctuary`;
  const displayName =
    overrides?.displayName ||
    fbUser.displayName ||
    existingFromDb?.displayName ||
    cachedProfile?.displayName ||
    email.split('@')[0];
  const photoURL =
    fbUser.photoURL ||
    existingFromDb?.photoURL ||
    cachedProfile?.photoURL ||
    `https://api.dicebear.com/7.x/bottts/svg?seed=${fbUser.uid}`;

  // STRICT SECURITY INVARIANT: Only the authorized administrator with active server-verified session can be Admin
  const isDefaultAdmin = isAuthorizedAdminEmail(email) && (forcedRole === 'admin' || !!getActiveAdminSession());

  const now = new Date().toISOString();

  // Check if the Sanctuary Administrator pre-assigned a Team Staff role & permissions for this email
  let invitedTeamPermissions: UserPermission[] | null = null;
  if (!isDefaultAdmin && email && email.includes('@')) {
    try {
      const inviteDocId = normalizeEmailToDocId(email);
      if (inviteDocId) {
        let inviteData: { role?: string; permissions?: UserPermission[]; status?: string } | null = null;
        if (firestoreReachable) {
          const inviteSnap = await getDoc(doc(db, 'team_invites', inviteDocId));
          if (inviteSnap.exists()) {
            inviteData = inviteSnap.data() as any;
          }
        } else {
          const idToken = await fbUser.getIdToken();
          inviteData = (await fetchFirestoreDocViaRest('team_invites', inviteDocId, idToken)) as any;
        }
        if (
          inviteData?.role === 'team' &&
          inviteData?.status !== 'suspended' &&
          Array.isArray(inviteData.permissions)
        ) {
          invitedTeamPermissions = inviteData.permissions;
        }
      }
    } catch (inviteErr) {
      console.debug('[Auth] Team invite lookup notice:', inviteErr);
    }
  }

  const existing = existingFromDb || (cachedProfile ? normalizeUserProfile(fbUser.uid, cachedProfile) : null);

  if (existing) {
    const persistedRole: UserRole =
      existing.role === 'admin' && isAuthorizedAdminEmail(existing.email)
        ? 'admin'
        : invitedTeamPermissions !== null
        ? 'team'
        : existing.role === 'team'
        ? 'team'
        : 'user';
    const effectivePermissions =
      invitedTeamPermissions !== null
        ? invitedTeamPermissions
        : persistedRole === 'team'
        ? existing.permissions || []
        : existing.permissions;
    const updatedForDb: UserProfile = {
      ...existing,
      email,
      displayName,
      photoURL: existing.photoURL || photoURL,
      lastLoginAt: now,
      totalVisits: (existing.totalVisits || 0) + 1,
      role: isDefaultAdmin ? 'admin' : persistedRole,
      ...(effectivePermissions !== undefined ? { permissions: effectivePermissions } : {}),
    };

    if (firestoreReachable) {
      try {
        await setDoc(userRef, updatedForDb, { merge: true });
      } catch (writeErr) {
        console.debug('[Auth] Deferred Firestore profile update notice:', writeErr);
      }
    }

    // Enforce server-verified admin session on the active runtime profile without mutating stored DB role
    const runtimeProfile: UserProfile = {
      ...updatedForDb,
      role: isDefaultAdmin ? 'admin' : persistedRole === 'team' ? 'team' : 'user',
    };
    writeCachedUserProfile(runtimeProfile);
    return runtimeProfile;
  } else {
    const assignedRole: UserRole = isDefaultAdmin
      ? 'admin'
      : invitedTeamPermissions !== null
      ? 'team'
      : 'user';
    const newUser: UserProfile = {
      uid: fbUser.uid,
      email,
      displayName,
      photoURL,
      role: assignedRole,
      ...(assignedRole === 'team' && invitedTeamPermissions
        ? { permissions: invitedTeamPermissions }
        : {}),
      status: 'active',
      totalVisits: 1,
      totalDurationSeconds: 0,
      createdAt: now,
      lastLoginAt: now,
    };

    if (firestoreReachable) {
      try {
        await setDoc(userRef, newUser);
        // Automated Welcome Email System for all newly registered users
        import('./emailService')
          .then(({ sendWelcomeEmail }) => sendWelcomeEmail(newUser))
          .catch((e) => console.debug('Welcome email auto-dispatch notice:', e));
      } catch (writeErr) {
        console.debug('[Auth] Deferred Firestore new profile write notice:', writeErr);
      }
    }

    writeCachedUserProfile(newUser);
    return newUser;
  }
}

// Sign out
export async function logOut(): Promise<void> {
  clearFirebaseSessionHint();
  clearPendingGoogleRedirect();
  clearActiveGuestUser();
  clearAdminSession();
  notifyAuthStateListeners(null);
  try {
    await signOut(auth);
  } catch (err) {
    console.debug('Firebase signOut notice:', err);
  }
}

// Track application usage and visits
export async function logUsageEvent(event: {
  userId: string;
  userName: string;
  userEmail: string;
  role: string;
  action: string;
  feature: string;
  frequencyHz?: number;
  brainwaveMode?: string;
  durationSeconds?: number;
}): Promise<void> {
  try {
    const logsRef = collection(db, 'visit_logs');
    const newEntry: VisitLogEntry = {
      ...event,
      timestamp: new Date().toISOString(),
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'Unknown',
    };
    await addDoc(logsRef, newEntry);

    // Bridge Sanctuary navigation & feature activity directly to Google Analytics 4 (G-D8TKJBBET7)
    if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
      try {
        if (event.action === 'view_tab') {
          (window as any).gtag('event', 'page_view', {
            page_title: `Aura 432Hz - ${event.feature}`,
            page_path: `/${event.feature === 'player' ? '' : event.feature}`,
            sanctuary_feature: event.feature,
          });
        } else {
          (window as any).gtag('event', `sanctuary_${event.action}`, {
            feature: event.feature,
            frequency_hz: event.frequencyHz,
            brainwave_mode: event.brainwaveMode,
            duration_seconds: event.durationSeconds,
          });
        }
      } catch {}
    }

    // Update user total session duration if provided
    if (event.durationSeconds && event.durationSeconds > 0 && event.userId) {
      const uRef = doc(db, 'users', event.userId);
      const uSnap = await getDoc(uRef);
      if (uSnap.exists()) {
        const curDur = (uSnap.data().totalDurationSeconds || 0) + event.durationSeconds;
        await updateDoc(uRef, { totalDurationSeconds: curDur });
      }
    }
  } catch (err) {
    // Audit logging fails gracefully without interrupting meditation audio
    console.debug('Logging event notice:', err);
  }
}

function normalizeUserProfile(docId: string, raw: Partial<UserProfile>): UserProfile {
  const email = typeof raw.email === 'string' ? raw.email : '';
  const displayName =
    typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName
      : email
      ? email.split('@')[0]
      : 'Sanctuary Member';
  return {
    uid: raw.uid || docId,
    email,
    displayName,
    photoURL: raw.photoURL,
    role: raw.role || 'user',
    permissions: Array.isArray(raw.permissions) ? raw.permissions : [],
    status: raw.status || 'active',
    createdAt: raw.createdAt || '',
    lastLoginAt: raw.lastLoginAt || raw.createdAt || '',
    totalVisits: typeof raw.totalVisits === 'number' ? raw.totalVisits : 1,
    totalDurationSeconds: typeof raw.totalDurationSeconds === 'number' ? raw.totalDurationSeconds : 0,
  };
}

function normalizeVisitLog(docId: string, raw: Partial<VisitLogEntry>): VisitLogEntry {
  return {
    id: raw.id || docId,
    userId: raw.userId || 'anonymous',
    userName: raw.userName || 'Sanctuary Visitor',
    userEmail: raw.userEmail || '',
    role: raw.role || 'guest',
    action: raw.action || 'view_tab',
    feature: raw.feature || 'player',
    frequencyHz: raw.frequencyHz,
    brainwaveMode: raw.brainwaveMode,
    durationSeconds: typeof raw.durationSeconds === 'number' ? raw.durationSeconds : 0,
    timestamp: raw.timestamp || new Date(0).toISOString(),
    userAgent: raw.userAgent,
  };
}

// Admin: Fetch all registered users
export async function fetchAllUsers(): Promise<UserProfile[]> {
  const users: UserProfile[] = [];
  try {
    const usersRef = collection(db, 'users');
    let snap;
    try {
      const q = query(usersRef, orderBy('lastLoginAt', 'desc'), limit(150));
      snap = await getDocs(q);
    } catch {
      // Fallback without ordering in case index or field is missing
      snap = await getDocs(query(usersRef, limit(150)));
    }
    snap.forEach((d) => {
      users.push(normalizeUserProfile(d.id, d.data() as Partial<UserProfile>));
    });
  } catch (err: any) {
    console.warn('Notice fetching users from Firestore:', err?.message || err);
  }

  // Merge locally created team / user entries
  try {
    const LOCAL_USERS_KEY = 'aura_directory_users_local';
    const localUsers: UserProfile[] = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    localUsers.forEach((rawLu) => {
      const lu = normalizeUserProfile(rawLu?.uid || `local_${Math.random()}`, rawLu || {});
      if (
        !users.some(
          (u) =>
            u.uid === lu.uid ||
            (Boolean(u.email) && Boolean(lu.email) && u.email.toLowerCase() === lu.email.toLowerCase())
        )
      ) {
        users.push(lu);
      }
    });
  } catch {}

  return users;
}

// Admin: Add new user or team member with specific permission grants
export async function createUserWithPermissions(userData: {
  email: string;
  displayName: string;
  role: UserRole;
  permissions?: UserPermission[];
  status?: 'active' | 'suspended';
}): Promise<UserProfile> {
  const email = userData.email.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new Error('Please enter a valid email address.');
  }

  // Strictly check admin role: only authorized admin email can hold full admin
  if (userData.role === 'admin' && !isAuthorizedAdminEmail(email)) {
    throw new Error('Admin role is strictly restricted to the authorized sanctuary administrator. For other staff, use Team role with specific permissions.');
  }

  const uid = `usr_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  const effectivePermissions =
    userData.role === 'admin'
      ? ALL_PERMISSIONS.map((p) => p.id)
      : userData.role === 'team'
      ? userData.permissions || []
      : [];

  const newUser: UserProfile = {
    uid,
    email,
    displayName: userData.displayName.trim() || email.split('@')[0],
    photoURL: `https://api.dicebear.com/7.x/bottts/svg?seed=${uid}`,
    role: userData.role,
    permissions: effectivePermissions,
    status: userData.status || 'active',
    createdAt: new Date().toISOString(),
    lastLoginAt: new Date().toISOString(),
    totalVisits: 1,
    totalDurationSeconds: 60,
  };

  try {
    const uRef = doc(db, 'users', uid);
    await setDoc(uRef, newUser);
    const inviteDocId = normalizeEmailToDocId(email);
    if (inviteDocId) {
      if (newUser.role === 'team') {
        await setDoc(doc(db, 'team_invites', inviteDocId), {
          email,
          displayName: newUser.displayName,
          role: 'team',
          permissions: effectivePermissions,
          status: newUser.status,
          updatedAt: new Date().toISOString(),
        });
      } else {
        await deleteDoc(doc(db, 'team_invites', inviteDocId)).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('Notice saving user to Firestore (persisting to local storage fallback):', err);
  }

  try {
    const LOCAL_USERS_KEY = 'aura_directory_users_local';
    const localUsers: UserProfile[] = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    localUsers.unshift(newUser);
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(localUsers));
  } catch {}

  return newUser;
}

// Admin: Update user role and specific permissions
export async function updateUserRoleAndPermissions(
  uid: string,
  role: UserRole,
  permissions: UserPermission[]
): Promise<void> {
  const effectivePermissions =
    role === 'admin'
      ? ALL_PERMISSIONS.map((p) => p.id)
      : role === 'team'
      ? permissions
      : [];

  const uRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(uRef);
    let userEmail = '';
    let userDisplayName = '';
    let userStatus: 'active' | 'suspended' = 'active';
    if (snap.exists()) {
      const data = snap.data();
      userEmail = String(data.email || '').trim().toLowerCase();
      userDisplayName = String(data.displayName || '');
      userStatus = data.status === 'suspended' ? 'suspended' : 'active';
      if (role === 'admin' && !isAuthorizedAdminEmail(data.email)) {
        throw new Error('Only the authorized sanctuary administrator can be designated as full Administrator.');
      }
    }
    await updateDoc(uRef, {
      role,
      permissions: effectivePermissions,
      updatedAt: new Date().toISOString(),
    });
    if (userEmail) {
      const inviteDocId = normalizeEmailToDocId(userEmail);
      if (inviteDocId) {
        if (role === 'team') {
          await setDoc(doc(db, 'team_invites', inviteDocId), {
            email: userEmail,
            displayName: userDisplayName || userEmail.split('@')[0],
            role: 'team',
            permissions: effectivePermissions,
            status: userStatus,
            updatedAt: new Date().toISOString(),
          });
        } else {
          await deleteDoc(doc(db, 'team_invites', inviteDocId)).catch(() => {});
        }
      }
    }
  } catch (err: any) {
    console.warn('Notice updating user in Firestore:', err);
  }

  try {
    const LOCAL_USERS_KEY = 'aura_directory_users_local';
    const localUsers: UserProfile[] = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    const idx = localUsers.findIndex((u) => u.uid === uid);
    if (idx !== -1) {
      localUsers[idx].role = role;
      localUsers[idx].permissions = effectivePermissions;
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(localUsers));
    }
  } catch {}
}

// Admin: Convenience function to update user role
export async function updateUserRole(uid: string, role: UserRole): Promise<void> {
  return updateUserRoleAndPermissions(
    uid,
    role,
    role === 'admin' ? ALL_PERMISSIONS.map((p) => p.id) : []
  );
}

// Admin: Delete user from directory
export async function deleteUserFromDirectory(uid: string): Promise<void> {
  try {
    const uRef = doc(db, 'users', uid);
    const snap = await getDoc(uRef).catch(() => null);
    const userEmail = snap?.exists() ? String(snap.data()?.email || '').trim().toLowerCase() : '';
    await deleteDoc(uRef);
    if (userEmail) {
      const inviteDocId = normalizeEmailToDocId(userEmail);
      if (inviteDocId) {
        await deleteDoc(doc(db, 'team_invites', inviteDocId)).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('Notice deleting user from Firestore:', err);
  }
  try {
    const LOCAL_USERS_KEY = 'aura_directory_users_local';
    const localUsers: UserProfile[] = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    const filtered = localUsers.filter((u) => u.uid !== uid);
    localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(filtered));
  } catch {}
}

// Admin: Update user status
export async function updateUserStatus(uid: string, status: 'active' | 'suspended'): Promise<void> {
  const uRef = doc(db, 'users', uid);
  try {
    const snap = await getDoc(uRef).catch(() => null);
    await updateDoc(uRef, { status });
    if (snap?.exists()) {
      const data = snap.data();
      const userEmail = String(data?.email || '').trim().toLowerCase();
      if (data?.role === 'team' && userEmail) {
        const inviteDocId = normalizeEmailToDocId(userEmail);
        if (inviteDocId) {
          await setDoc(
            doc(db, 'team_invites', inviteDocId),
            { status, updatedAt: new Date().toISOString() },
            { merge: true }
          ).catch(() => {});
        }
      }
    }
  } catch (err) {
    console.warn('Notice updating user status in Firestore:', err);
  }
  try {
    const LOCAL_USERS_KEY = 'aura_directory_users_local';
    const localUsers: UserProfile[] = JSON.parse(localStorage.getItem(LOCAL_USERS_KEY) || '[]');
    const idx = localUsers.findIndex((u) => u.uid === uid);
    if (idx !== -1) {
      localUsers[idx].status = status;
      localStorage.setItem(LOCAL_USERS_KEY, JSON.stringify(localUsers));
    }
  } catch {}
}

export interface FeatureUsageMetric {
  feature: string;
  label: string;
  count: number;
  percentage: number;
  color: string;
}

export interface FrequencyUsageMetric {
  frequencyHz: number;
  label: string;
  desc: string;
  count: number;
  percentage: number;
  color: string;
}

export interface SanctuaryAnalyticsSummary {
  totalVisitsCount: number;
  totalDurationMinutes: number;
  totalRegisteredUsers: number;
  adminCount: number;
  teamCount: number;
  memberCount: number;
  featuresBreakdown: FeatureUsageMetric[];
  frequenciesBreakdown: FrequencyUsageMetric[];
  actionsBreakdown: Record<string, number>;
  uniqueVisitorCount: number;
  lastSyncedAt: string;
}

export const FEATURE_META: Record<string, { label: string; color: string }> = {
  player: { label: '432Hz Sanctuary Player', color: 'bg-sky-400' },
  admin: { label: 'Sanctuary Control Center', color: 'bg-indigo-400' },
  gear: { label: 'Sacred Gear & Audio Shop', color: 'bg-emerald-400' },
  mixer: { label: 'Nature & Musical Mixer', color: 'bg-teal-400' },
  blog: { label: 'Science & Research Articles', color: 'bg-amber-400' },
  breath: { label: 'Breath Pacer (4-7-8 & Box)', color: 'bg-cyan-400' },
  contact: { label: 'Contact Us & Inquiries', color: 'bg-blue-400' },
  community: { label: 'Community Sanctuary', color: 'bg-purple-400' },
  musical: { label: 'Crystal Sound Harp & Chords', color: 'bg-yellow-400' },
  gratitude: { label: 'Daily Gratitude Journal', color: 'bg-rose-400' },
};

export const FREQUENCY_META: Record<number, { label: string; desc: string; color: string }> = {
  432: { label: '432Hz Harmonic Natural Tuning', desc: 'Golden ratio universal harmonic', color: 'text-sky-400' },
  174: { label: '174Hz Somatic Foundation', desc: 'Grounding acoustic physical release', color: 'text-amber-400' },
  285: { label: '285Hz Cellular Restoration', desc: 'Harmonic acoustic rejuvenation', color: 'text-teal-400' },
  396: { label: '396Hz Root Chakra Liberation', desc: 'Easing tension & mental grounding', color: 'text-rose-400' },
  528: { label: '528Hz Harmonic Soundscape', desc: 'Heart-centered acoustic equilibrium', color: 'text-emerald-400' },
  639: { label: '639Hz Heart Coherence & Harmony', desc: 'Interpersonal peace & connection', color: 'text-rose-400' },
  741: { label: '741Hz Intuitive Awakening', desc: 'Mental clarity & expressive presence', color: 'text-cyan-400' },
  852: { label: '852Hz Third Eye Intuition', desc: 'Spiritual stillness & order', color: 'text-indigo-400' },
  963: { label: '963Hz Crown Cosmic Connection', desc: 'Transcendental awareness & peace', color: 'text-purple-400' },
};

// Admin: Fetch visit and usage logs
export async function fetchVisitLogs(limitCount = 300): Promise<VisitLogEntry[]> {
  try {
    const logsRef = collection(db, 'visit_logs');
    let snap;
    try {
      const q = query(logsRef, orderBy('timestamp', 'desc'), limit(limitCount));
      snap = await getDocs(q);
    } catch {
      // Fallback without ordering in case index or field is missing
      snap = await getDocs(query(logsRef, limit(limitCount)));
    }
    const logs: VisitLogEntry[] = [];
    snap.forEach((d) => {
      logs.push(normalizeVisitLog(d.id, d.data() as Partial<VisitLogEntry>));
    });
    logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    return logs;
  } catch (err: any) {
    console.warn('Notice fetching visit logs:', err?.message || err);
    return [];
  }
}

// Admin: Fetch exact real-time visit count directly from Firestore
export async function fetchVisitLogsTotalCount(): Promise<number> {
  try {
    const snap = await getCountFromServer(collection(db, 'visit_logs'));
    return snap.data().count;
  } catch (err) {
    console.warn('Notice getting visit_logs count:', err);
    return 0;
  }
}

// Admin: Fetch comprehensive real-world analytics summary across all database records
export async function fetchSanctuaryAnalyticsSummary(): Promise<SanctuaryAnalyticsSummary> {
  const [totalCount, users, sampleLogs] = await Promise.all([
    fetchVisitLogsTotalCount(),
    fetchAllUsers(),
    fetchVisitLogs(1000),
  ]);

  const featureCounts: Record<string, number> = {};
  const frequencyCounts: Record<number, number> = {};
  const actionsBreakdown: Record<string, number> = {};
  const uniqueUsers = new Set<string>();
  let durationSecondsSum = 0;

  sampleLogs.forEach((l) => {
    if (l.userId) uniqueUsers.add(l.userId);
    if (l.durationSeconds && l.durationSeconds > 0) {
      durationSecondsSum += Number(l.durationSeconds);
    }
    const feat = l.feature || 'player';
    featureCounts[feat] = (featureCounts[feat] || 0) + 1;

    if (l.frequencyHz) {
      const freq = Math.round(Number(l.frequencyHz));
      frequencyCounts[freq] = (frequencyCounts[freq] || 0) + 1;
    }

    const action = l.action || 'view_tab';
    actionsBreakdown[action] = (actionsBreakdown[action] || 0) + 1;
  });

  // Calculate real total meditation minutes combining logged sessions & users
  const userDurationSeconds = users.reduce((acc, u) => acc + (u.totalDurationSeconds || 0), 0);
  const totalDurationMinutes = Math.max(1, Math.round((durationSecondsSum + userDurationSeconds) / 60));

  // Build features breakdown with proper percentages and labels
  const totalFeatureActions = Math.max(sampleLogs.length, 1);
  const featuresBreakdown: FeatureUsageMetric[] = Object.entries(featureCounts)
    .map(([feature, count]) => {
      const meta = FEATURE_META[feature] || {
        label: feature.charAt(0).toUpperCase() + feature.slice(1),
        color: 'bg-indigo-400',
      };
      return {
        feature,
        label: meta.label,
        count,
        percentage: Math.round((count / totalFeatureActions) * 100),
        color: meta.color,
      };
    })
    .sort((a, b) => b.count - a.count);

  // Build frequencies breakdown with real percentages
  const totalFrequencyTones = Object.values(frequencyCounts).reduce((a, b) => a + b, 0) || 1;
  const frequenciesBreakdown: FrequencyUsageMetric[] = Object.entries(frequencyCounts)
    .map(([freqStr, count]) => {
      const freq = Number(freqStr);
      const meta = FREQUENCY_META[freq] || {
        label: `${freq}Hz Acoustic Harmonic`,
        desc: 'Custom harmonic tuning soundscape',
        color: 'text-sky-400',
      };
      return {
        frequencyHz: freq,
        label: meta.label,
        desc: meta.desc,
        count,
        percentage: Math.round((count / totalFrequencyTones) * 100),
        color: meta.color,
      };
    })
    .sort((a, b) => b.count - a.count);

  const adminCount = users.filter((u) => u.role === 'admin' || isAuthorizedAdminEmail(u.email)).length;
  const teamCount = users.filter((u) => u.role === 'team').length;
  const memberCount = users.filter((u) => u.role === 'user').length;

  return {
    totalVisitsCount: Math.max(totalCount, sampleLogs.length),
    totalDurationMinutes,
    totalRegisteredUsers: users.length,
    adminCount,
    teamCount,
    memberCount,
    featuresBreakdown,
    frequenciesBreakdown,
    actionsBreakdown,
    uniqueVisitorCount: Math.max(uniqueUsers.size, users.length),
    lastSyncedAt: new Date().toISOString(),
  };
}

// Admin: Real-time listener on live audit trail entries
export function subscribeToLiveAuditLogs(
  limitCount = 100,
  onUpdate: (logs: VisitLogEntry[]) => void,
  onError?: (err: any) => void
): () => void {
  const logsRef = collection(db, 'visit_logs');
  try {
    const q = query(logsRef, orderBy('timestamp', 'desc'), limit(limitCount));
    return onSnapshot(
      q,
      (snapshot) => {
        const logs: VisitLogEntry[] = [];
        snapshot.forEach((d) => {
          logs.push(normalizeVisitLog(d.id, d.data() as Partial<VisitLogEntry>));
        });
        logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
        onUpdate(logs);
      },
      (error) => {
        console.warn('onSnapshot orderBy error, falling back to basic query:', error);
        try {
          return onSnapshot(query(logsRef, limit(limitCount)), (s2) => {
            const logs: VisitLogEntry[] = [];
            s2.forEach((d) => {
              logs.push(normalizeVisitLog(d.id, d.data() as Partial<VisitLogEntry>));
            });
            logs.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
            onUpdate(logs);
          });
        } catch (e) {
          if (onError) onError(e);
        }
      }
    );
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

// Admin: Real-time listener on registered users collection
export function subscribeToLiveUsers(
  onUpdate: (users: UserProfile[]) => void,
  onError?: (err: any) => void
): () => void {
  const usersRef = collection(db, 'users');
  try {
    return onSnapshot(
      usersRef,
      (snapshot) => {
        const users: UserProfile[] = [];
        snapshot.forEach((d) => {
          users.push(normalizeUserProfile(d.id, d.data() as Partial<UserProfile>));
        });
        users.sort((a, b) => new Date(b.lastLoginAt || 0).getTime() - new Date(a.lastLoginAt || 0).getTime());
        onUpdate(users);
      },
      (err) => {
        console.warn('subscribeToLiveUsers notice:', err);
        if (onError) onError(err);
      }
    );
  } catch (err) {
    if (onError) onError(err);
    return () => {};
  }
}

// ==========================================
// Contact Us: Messages System
// ==========================================
export interface ContactMessage {
  id?: string;
  name: string;
  email: string;
  subject: string;
  category: string;
  message: string;
  status: 'new' | 'read' | 'resolved';
  createdAt: string;
  userId?: string;
}

export async function sendContactMessage(
  data: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>
): Promise<{ success: boolean; id?: string; error?: string }> {
  const fullMsg: ContactMessage = {
    ...data,
    status: 'new',
    createdAt: new Date().toISOString(),
  };

  try {
    const colRef = collection(db, 'contact_messages');
    const docRef = await addDoc(colRef, fullMsg);
    return { success: true, id: docRef.id };
  } catch (err: any) {
    console.warn('Error sending contact message to Firestore:', err?.message || err);
    // Offline local fallback
    try {
      const LOCAL_KEY = 'aura_offline_contact_messages';
      const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
      const localMsg = { ...fullMsg, id: `local_${Date.now()}` };
      existing.unshift(localMsg);
      localStorage.setItem(LOCAL_KEY, JSON.stringify(existing));
      return { success: true, id: localMsg.id };
    } catch {
      return { success: false, error: err?.message || 'Failed to send message' };
    }
  }
}

export async function fetchContactMessages(): Promise<ContactMessage[]> {
  try {
    const colRef = collection(db, 'contact_messages');
    let snap;
    try {
      const q = query(colRef, orderBy('createdAt', 'desc'), limit(50));
      snap = await getDocs(q);
    } catch {
      snap = await getDocs(query(colRef, limit(50)));
    }
    const messages: ContactMessage[] = [];
    snap.forEach((d) => {
      messages.push({ id: d.id, ...(d.data() as ContactMessage) });
    });
    return messages;
  } catch (err) {
    console.warn('Notice fetching contact messages:', err);
    try {
      const LOCAL_KEY = 'aura_offline_contact_messages';
      return JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
    } catch {
      return [];
    }
  }
}

// ==========================================
// Live Sanctuary Chat System
// ==========================================
export interface ChatMessage {
  id?: string;
  channelId: string;
  senderId: string;
  senderName: string;
  senderRole: 'user' | 'agent' | 'concierge';
  text: string;
  timestamp: string;
  suggestedPresetId?: string;
}

export async function sendChatMessage(
  msg: Omit<ChatMessage, 'id' | 'timestamp'>
): Promise<{ success: boolean; id?: string }> {
  const fullMsg: ChatMessage = {
    ...msg,
    timestamp: new Date().toISOString(),
  };

  try {
    const colRef = collection(db, 'chat_messages');
    const docRef = await addDoc(colRef, fullMsg);
    return { success: true, id: docRef.id };
  } catch (err: any) {
    console.warn('Error sending chat message to Firestore:', err?.message || err);
    return { success: false };
  }
}

export function subscribeToChatMessages(
  channelId: string,
  callback: (messages: ChatMessage[]) => void
): () => void {
  try {
    const colRef = collection(db, 'chat_messages');
    const q = query(
      colRef,
      where('channelId', '==', channelId),
      orderBy('timestamp', 'asc'),
      limit(60)
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const msgs: ChatMessage[] = [];
        snapshot.forEach((d) => {
          msgs.push({ id: d.id, ...(d.data() as ChatMessage) });
        });
        callback(msgs);
      },
      (error) => {
        console.warn('Chat subscription notice:', error.message);
      }
    );
  } catch (err) {
    console.warn('Could not establish live chat listener:', err);
    return () => {};
  }
}

// ==========================================
// Newsletter Subscription System
// ==========================================
export async function subscribeToNewsletter(email: string, name?: string): Promise<{ success: boolean; id?: string }> {
  const subscriber = {
    email: email.trim().toLowerCase(),
    name: name?.trim() || '',
    status: 'subscribed',
    subscribedAt: new Date().toISOString(),
    source: 'sanctuary_footer',
  };

  try {
    const colRef = collection(db, 'newsletter_subscribers');
    const docRef = await addDoc(colRef, subscriber);
    return { success: true, id: docRef.id };
  } catch (err: any) {
    console.warn('Notice saving newsletter subscriber to Firestore:', err?.message || err);
    try {
      const LOCAL_KEY = 'aura_offline_newsletter_subscribers';
      const existing = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]');
      existing.unshift({ ...subscriber, id: `local_${Date.now()}` });
      localStorage.setItem(LOCAL_KEY, JSON.stringify(existing));
      return { success: true };
    } catch {
      return { success: false };
    }
  }
}
