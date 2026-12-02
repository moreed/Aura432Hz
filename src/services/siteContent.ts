import { useState, useEffect } from 'react';
import firebaseConfig from '../../firebase-applet-config.json';
import { getActiveAdminSession, getAdminAuthHeaders, isAuthorizedAdminEmail } from './adminAuth';

const FIRESTORE_PROJECT_ID =
  typeof firebaseConfig?.projectId === 'string' && firebaseConfig.projectId.trim()
    ? firebaseConfig.projectId.trim()
    : '';

const FIRESTORE_DATABASE_ID =
  (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId ||
  'ai-studio-aura432hzhealing-85fbf363-4de8-4570-b8b7-2edc94e71319';

export interface CustomSocialLink {
  id: string;
  label: string;
  url: string;
  visible?: boolean;
}

export interface SocialLinksConfig {
  facebookUrl: string;
  instagramUrl: string;
  tiktokUrl: string;
  youtubeUrl: string;
  twitterUrl: string;
  telegramUrl: string;
  spotifyUrl: string;
  socialHeadline: string;
  socialSubtext: string;
  customLinks?: CustomSocialLink[];
}

export interface SocialVisibilityConfig {
  facebook: boolean;
  instagram: boolean;
  tiktok: boolean;
  youtube: boolean;
  twitter: boolean;
  telegram: boolean;
  spotify: boolean;
}

export interface SiteFlagsConfig {
  announcementBar: boolean;
  dailyAffirmation: boolean;
  socialSection: boolean;
  offlineDownloadsEnabled: boolean;
  communityFeaturesEnabled: boolean;
}

export interface UnderConstructionConfig {
  enabled: boolean;
  title: string;
  subtitle: string;
  stayTunedMessage: string;
  quote: string;
  quoteAuthor: string;
  contactEmail: string;
  launchDate: string; // ISO 8601 string
  showCountdown: boolean;
  showVisualizer: boolean; // Purely silent 432Hz harmonic wave visualizer (zero audio/sound)
  showBreathingOrb: boolean; // Relaxing guided visual breathwork orb (zero audio/sound)
  showNewsletterSignup: boolean;
  showSocialBanner?: boolean; // Displays sacred social media icons banner in under construction mode
  socialHeadline?: string; // Optional custom headline for social banner during under construction
  backgroundVibe: 'deep_sanctuary' | 'celestial' | 'ambient_dawn';
}

export interface SiteContentConfig {
  // Social Media Links & Individual Platform Toggles
  social: SocialLinksConfig;
  socialVisibility: SocialVisibilityConfig;
  
  // Site-wide content and feature flags
  flags: SiteFlagsConfig;

  // Under Construction / Maintenance mode configuration
  underConstruction: UnderConstructionConfig;

  // Hero & Announcement (announcementEnabled kept in sync with flags.announcementBar)
  announcementEnabled: boolean;
  announcementBadge: string;
  announcementText: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;

  // Footer & Sanctuary Info
  brandName: string;
  footerTagline: string;
  dailyAffirmation: string;
  contactEmail: string;

  // Shop Live Visibility Setting (false = Launching Soon, true = Live Shop)
  shopLive: boolean;
  shopLiveChangedAt?: string | null;
  shopLiveChangedBy?: string | null;

  // Metadata
  updatedAt: string;
  lastUpdatedBy: string;
}

export const DEFAULT_UNDER_CONSTRUCTION: UnderConstructionConfig = {
  enabled: false,
  title: 'A Sanctuary for Deep Stillness is Awakening',
  subtitle: 'We are quietly crafting a realm of pure natural resonance and mindful peace. Stay close as our sanctuary doors prepare to open.',
  stayTunedMessage:
    'We are preparing a sacred realm of timeless stillness and mindful presence. Stay close as our doors prepare to open.',
  quote: 'Silence is the language of God, all else is poor translation.',
  quoteAuthor: 'Rumi',
  contactEmail: 'admin@aura432hz.com',
  // Default to 14 days from now
  launchDate: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
  showCountdown: true,
  showVisualizer: true,
  showBreathingOrb: true,
  showNewsletterSignup: true,
  showSocialBanner: true,
  socialHeadline: 'Connect with our Sanctuary Community • Follow our Reopening Journey',
  backgroundVibe: 'deep_sanctuary',
};

export const DEFAULT_SOCIAL_VISIBILITY: SocialVisibilityConfig = {
  facebook: true,
  instagram: true,
  tiktok: true,
  youtube: true,
  twitter: true,
  telegram: false,
  spotify: true,
};

export const DEFAULT_SITE_FLAGS: SiteFlagsConfig = {
  announcementBar: true,
  dailyAffirmation: true,
  socialSection: true,
  offlineDownloadsEnabled: true,
  communityFeaturesEnabled: true,
};

export const DEFAULT_SITE_CONTENT: SiteContentConfig = {
  social: {
    facebookUrl: 'https://facebook.com',
    instagramUrl: 'https://instagram.com',
    tiktokUrl: 'https://tiktok.com',
    youtubeUrl: 'https://www.youtube.com/@Aura432Hz-d1g',
    twitterUrl: 'https://x.com',
    telegramUrl: '',
    spotifyUrl: 'https://open.spotify.com/artist/aura432hz',
    socialHeadline: 'Connect with the Global Sacred Community',
    socialSubtext: '',
    customLinks: [],
  },
  socialVisibility: DEFAULT_SOCIAL_VISIBILITY,
  flags: DEFAULT_SITE_FLAGS,
  underConstruction: DEFAULT_UNDER_CONSTRUCTION,
  announcementEnabled: true,
  announcementBadge: 'Live Frequency',
  announcementText: '✨ Experience Pure 432Hz Organic Solfeggio Resonance & Binaural Brainwave Entrainment',
  heroBadge: '432Hz Ambient Sound & Meditation Sanctuary',
  heroTitle: 'Sound • Relaxation • Meditation • Breathwork',
  heroSubtitle:
    'Immerse in pure 432Hz acoustic tuning, calming Solfeggio soundscapes, guided breathwork, and relaxing ambient nature audio.',
  brandName: 'Aura 432Hz Sanctuary',
  footerTagline: 'Ambient Sound, Meditation & Breathwork Sanctuary',
  dailyAffirmation:
    'In every 432Hz ambient soundscape lies an invitation to peaceful stillness, mindful presence, and harmonious calm.',
  contactEmail: 'contact@aura432hz.com',
  shopLive: false,
  shopLiveChangedAt: null,
  shopLiveChangedBy: null,
  updatedAt: new Date().toISOString(),
  lastUpdatedBy: 'sanctuary-admin',
};

const SITE_CONTENT_STORAGE_KEY = 'aura432_site_content_v2';
const SITE_CONTENT_EVENT = 'aura_site_content_updated';

/**
 * Migrate any legacy pre-seeded Spotify custom link (e.g. id "custom_1") into the
 * first-class `spotifyUrl` + `socialVisibility.spotify` fields without creating duplicates.
 */
function normalizeLegacySpotify(
  social: SocialLinksConfig,
  socialVisibility: SocialVisibilityConfig,
  hasExplicitSpotifyUrl: boolean,
  hasExplicitSpotifyVis: boolean
): { social: SocialLinksConfig; socialVisibility: SocialVisibilityConfig } {
  const customLinks = Array.isArray(social.customLinks) ? social.customLinks : [];
  const legacyIndex = customLinks.findIndex((link) => {
    if (!link) return false;
    const label = (link.label || '').toLowerCase();
    const url = (link.url || '').toLowerCase();
    const isSpotify = label.includes('spotify') || url.includes('spotify.com');
    if (!isSpotify) return false;
    return link.id === 'custom_1' || !hasExplicitSpotifyUrl;
  });

  if (legacyIndex === -1) {
    return { social, socialVisibility };
  }

  const legacy = customLinks[legacyIndex];
  const remainingCustomLinks = customLinks.filter((_, i) => i !== legacyIndex);
  return {
    social: {
      ...social,
      spotifyUrl: hasExplicitSpotifyUrl ? social.spotifyUrl : (legacy.url || social.spotifyUrl || ''),
      customLinks: remainingCustomLinks,
    },
    socialVisibility: {
      ...socialVisibility,
      spotify: hasExplicitSpotifyVis ? socialVisibility.spotify : legacy.visible !== false,
    },
  };
}

function parseUpdatedAtMs(value?: string | null): number {
  if (!value || typeof value !== 'string') return 0;
  const ms = Date.parse(value);
  return Number.isFinite(ms) ? ms : 0;
}

function decodeFirestoreRestValue(val: any): any {
  if (!val || typeof val !== 'object') return null;
  if ('stringValue' in val) return val.stringValue;
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return val.timestampValue;
  if ('nullValue' in val) return null;
  if ('arrayValue' in val) {
    return Array.isArray(val.arrayValue?.values)
      ? val.arrayValue.values.map(decodeFirestoreRestValue)
      : [];
  }
  if ('mapValue' in val) {
    const out: Record<string, any> = {};
    const fields = val.mapValue?.fields || {};
    for (const [k, v] of Object.entries(fields)) {
      out[k] = decodeFirestoreRestValue(v);
    }
    return out;
  }
  return null;
}

/**
 * Lightweight zero-SDK public reader for Firestore `system_settings/site_content`
 * (allowed for public `get` in firestore.rules) so visitors receive live Admin Studio
 * updates immediately without downloading the Firebase client SDK.
 */
async function fetchPublicFirestoreSiteContent(): Promise<Partial<SiteContentConfig> | null> {
  if (!FIRESTORE_PROJECT_ID) return null;
  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      FIRESTORE_PROJECT_ID
    )}/databases/${encodeURIComponent(FIRESTORE_DATABASE_ID)}/documents/system_settings/site_content`;
    const res = await fetch(url, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const doc: any = await res.json();
    if (!doc || !doc.fields || typeof doc.fields !== 'object') return null;
    const decoded = decodeFirestoreRestValue({ mapValue: { fields: doc.fields } });
    return decoded && typeof decoded === 'object' ? (decoded as Partial<SiteContentConfig>) : null;
  } catch (e) {
    console.debug('Public Firestore REST site_content fetch notice:', e);
    return null;
  }
}

function mergeTwoSiteContentSources(
  older: Partial<SiteContentConfig> | null,
  newer: Partial<SiteContentConfig> | null
): Partial<SiteContentConfig> {
  if (!older && !newer) return {};
  if (!older) return newer || {};
  if (!newer) return older;
  return {
    ...older,
    ...newer,
    social: {
      ...(older.social || {}),
      ...(newer.social || {}),
      customLinks:
        newer.social?.customLinks !== undefined
          ? newer.social.customLinks
          : older.social?.customLinks,
    } as SocialLinksConfig,
    socialVisibility: {
      ...(older.socialVisibility || {}),
      ...(newer.socialVisibility || {}),
    } as SocialVisibilityConfig,
    flags: {
      ...(older.flags || {}),
      ...(newer.flags || {}),
    } as SiteFlagsConfig,
    underConstruction: {
      ...(older.underConstruction || {}),
      ...(newer.underConstruction || {}),
    } as UnderConstructionConfig,
  };
}

/**
 * Synchronous local retrieval for instant render without flicker.
 * Prefers whichever of localStorage cache vs injected server state has the newer `updatedAt`.
 */
export function getLocalSiteContent(): SiteContentConfig {
  try {
    let localParsed: Partial<SiteContentConfig> | null = null;
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SITE_CONTENT_STORAGE_KEY);
      if (raw) {
        try {
          localParsed = JSON.parse(raw);
        } catch {}
      }
    }

    const injected = typeof window !== 'undefined' ? (window as any).__AURA_INITIAL_SITE_CONTENT__ : null;

    const localTs = parseUpdatedAtMs(localParsed?.updatedAt);
    const injectedTs = parseUpdatedAtMs(injected?.updatedAt);
    const combined =
      localParsed && injected
        ? localTs > injectedTs
          ? mergeTwoSiteContentSources(injected, localParsed)
          : mergeTwoSiteContentSources(localParsed, injected)
        : injected || localParsed || {};

    const hasExplicitSpotifyUrl = combined?.social?.spotifyUrl !== undefined;
    const hasExplicitSpotifyVis = combined?.socialVisibility?.spotify !== undefined;

    const rawSocial: SocialLinksConfig = {
      ...DEFAULT_SITE_CONTENT.social,
      ...(combined?.social || {}),
      customLinks: combined?.social?.customLinks ?? [],
    };
    const rawVisibility: SocialVisibilityConfig = {
      ...DEFAULT_SOCIAL_VISIBILITY,
      ...(combined?.socialVisibility || {}),
    };
    const normalized = normalizeLegacySpotify(
      rawSocial,
      rawVisibility,
      hasExplicitSpotifyUrl,
      hasExplicitSpotifyVis
    );

    const merged: SiteContentConfig = {
      ...DEFAULT_SITE_CONTENT,
      ...combined,
      shopLive: combined?.shopLive === true,
      shopLiveChangedAt:
        typeof combined?.shopLiveChangedAt === 'string' ? combined.shopLiveChangedAt : null,
      shopLiveChangedBy:
        typeof combined?.shopLiveChangedBy === 'string' ? combined.shopLiveChangedBy : null,
      social: normalized.social,
      socialVisibility: normalized.socialVisibility,
      flags: {
        ...DEFAULT_SITE_FLAGS,
        ...(combined?.flags || {}),
      },
      underConstruction: {
        ...DEFAULT_UNDER_CONSTRUCTION,
        ...(combined?.underConstruction || {}),
      },
    };

    return merged;
  } catch (e) {
    console.debug('Failed to read local site content cache', e);
  }
  return DEFAULT_SITE_CONTENT;
}

/**
 * Fetch latest site content from Server API and Firestore system_settings/site_content in parallel,
 * choosing whichever authoritative remote source has the newer `updatedAt` timestamp.
 */
export async function fetchSiteContent(): Promise<SiteContentConfig> {
  const local = getLocalSiteContent();

  // Fetch /api/site-content, /api/shop/status (no-store), and public Firestore REST document in parallel
  const [serverContent, shopStatus, firestoreContent] = await Promise.all([
    (async (): Promise<Partial<SiteContentConfig> | null> => {
      try {
        const res = await fetch('/api/site-content', { cache: 'no-store' });
        if (res.ok) {
          const data: any = await res.json();
          if (data && data.content && typeof data.content === 'object') {
            return data.content;
          }
        }
      } catch (err) {
        console.debug('Server site content fetch notice:', err);
      }
      return null;
    })(),
    (async (): Promise<{
      shopLive: boolean;
      changedAt: string | null;
      changedBy: string | null;
    } | null> => {
      try {
        const res = await fetch('/api/shop/status', { cache: 'no-store' });
        if (res.ok) {
          const data: any = await res.json();
          if (data && data.success && typeof data.shopLive === 'boolean') {
            return {
              shopLive: data.shopLive === true,
              changedAt: typeof data.changedAt === 'string' ? data.changedAt : null,
              changedBy: typeof data.changedBy === 'string' ? data.changedBy : null,
            };
          }
        }
      } catch (err) {
        console.debug('Shop status fetch notice:', err);
      }
      return null;
    })(),
    fetchPublicFirestoreSiteContent(),
  ]);

  let remote: Partial<SiteContentConfig> = {};
  if (firestoreContent && serverContent) {
    const fsTs = parseUpdatedAtMs(firestoreContent.updatedAt);
    const srvTs = parseUpdatedAtMs(serverContent.updatedAt);
    // Prefer whichever remote source was updated more recently (Firestore wins on tie since static JSON is fallback)
    remote =
      fsTs >= srvTs
        ? mergeTwoSiteContentSources(serverContent, firestoreContent)
        : mergeTwoSiteContentSources(firestoreContent, serverContent);
  } else if (firestoreContent) {
    remote = firestoreContent;
  } else if (serverContent) {
    remote = serverContent;
  }

  // Reconcile shopLive by comparing dedicated shopLiveChangedAt across /api/shop/status, /api/site-content, and Firestore
  const shopCandidates: Array<{
    shopLive: boolean;
    changedAt: string | null;
    changedBy: string | null;
    ts: number;
  }> = [];
  if (shopStatus) {
    shopCandidates.push({
      shopLive: shopStatus.shopLive === true,
      changedAt: shopStatus.changedAt,
      changedBy: shopStatus.changedBy,
      ts: parseUpdatedAtMs(shopStatus.changedAt),
    });
  }
  if (serverContent && typeof serverContent.shopLive === 'boolean') {
    shopCandidates.push({
      shopLive: serverContent.shopLive === true,
      changedAt:
        typeof serverContent.shopLiveChangedAt === 'string' ? serverContent.shopLiveChangedAt : null,
      changedBy:
        typeof serverContent.shopLiveChangedBy === 'string' ? serverContent.shopLiveChangedBy : null,
      ts: parseUpdatedAtMs(serverContent.shopLiveChangedAt),
    });
  }
  if (firestoreContent && typeof firestoreContent.shopLive === 'boolean') {
    shopCandidates.push({
      shopLive: firestoreContent.shopLive === true,
      changedAt:
        typeof firestoreContent.shopLiveChangedAt === 'string'
          ? firestoreContent.shopLiveChangedAt
          : null,
      changedBy:
        typeof firestoreContent.shopLiveChangedBy === 'string'
          ? firestoreContent.shopLiveChangedBy
          : null,
      ts: parseUpdatedAtMs(firestoreContent.shopLiveChangedAt),
    });
  }

  let resolvedShopLive = remote.shopLive === true;
  let resolvedShopLiveChangedAt =
    typeof remote.shopLiveChangedAt === 'string' ? remote.shopLiveChangedAt : null;
  let resolvedShopLiveChangedBy =
    typeof remote.shopLiveChangedBy === 'string' ? remote.shopLiveChangedBy : null;

  if (shopCandidates.length > 0) {
    let bestShopCandidate = shopCandidates[0];
    for (let i = 1; i < shopCandidates.length; i++) {
      if (shopCandidates[i].ts > bestShopCandidate.ts) {
        bestShopCandidate = shopCandidates[i];
      }
    }
    resolvedShopLive = bestShopCandidate.shopLive;
    resolvedShopLiveChangedAt = bestShopCandidate.changedAt;
    resolvedShopLiveChangedBy = bestShopCandidate.changedBy;
  }

  if (Object.keys(remote).length > 0 || shopStatus) {
    const hasExplicitSpotifyUrl = remote.social?.spotifyUrl !== undefined;
    const hasExplicitSpotifyVis = remote.socialVisibility?.spotify !== undefined;
    const rawSocial: SocialLinksConfig = {
      ...DEFAULT_SITE_CONTENT.social,
      ...(remote.social || {}),
      customLinks: remote.social?.customLinks ?? local.social?.customLinks ?? [],
    };
    const rawVisibility: SocialVisibilityConfig = {
      ...DEFAULT_SOCIAL_VISIBILITY,
      ...(remote.socialVisibility || {}),
    };
    const normalized = normalizeLegacySpotify(
      rawSocial,
      rawVisibility,
      hasExplicitSpotifyUrl,
      hasExplicitSpotifyVis
    );

    const merged: SiteContentConfig = {
      ...DEFAULT_SITE_CONTENT,
      ...remote,
      shopLive: resolvedShopLive,
      shopLiveChangedAt: resolvedShopLiveChangedAt,
      shopLiveChangedBy: resolvedShopLiveChangedBy,
      social: normalized.social,
      socialVisibility: normalized.socialVisibility,
      flags: {
        ...DEFAULT_SITE_FLAGS,
        ...(remote.flags || {}),
      },
      underConstruction: {
        ...DEFAULT_UNDER_CONSTRUCTION,
        ...(remote.underConstruction || {}),
      },
      announcementEnabled:
        typeof remote.flags?.announcementBar === 'boolean'
          ? remote.flags.announcementBar
          : typeof remote.announcementEnabled === 'boolean'
            ? remote.announcementEnabled
            : DEFAULT_SITE_CONTENT.announcementEnabled,
      updatedAt: remote.updatedAt || resolvedShopLiveChangedAt || new Date().toISOString(),
    };
    let prevSerialized: string | null = null;
    try {
      prevSerialized = localStorage.getItem(SITE_CONTENT_STORAGE_KEY);
    } catch {}
    const nextSerialized = JSON.stringify(merged);
    if (typeof window !== 'undefined') {
      (window as any).__AURA_INITIAL_SITE_CONTENT__ = merged;
    }
    if (prevSerialized !== nextSerialized) {
      try {
        localStorage.setItem(SITE_CONTENT_STORAGE_KEY, nextSerialized);
      } catch {}
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(SITE_CONTENT_EVENT, { detail: merged }));
      }
    }
    return merged;
  }

  return local;
}

/**
 * Save updated site content to Server API, Firestore, and localStorage, notifying all active listeners.
 * STRICT SECURITY: Only the authenticated sanctuary administrator can modify settings.
 */
export async function updateSiteContent(
  updates: Partial<SiteContentConfig>,
  adminEmail?: string
): Promise<SiteContentConfig> {
  const current = getLocalSiteContent();

  // Strict Admin Gate: Require an active, server-verified admin session (Bearer or HttpOnly cookie)
  const activeSession = getActiveAdminSession();
  const isAuthorized = Boolean(
    activeSession && isAuthorizedAdminEmail(activeSession.email)
  );

  if (!isAuthorized || !activeSession) {
    console.warn(
      '[Aura Security] Blocked unauthorized attempt to change site settings. Active verified admin session is required.'
    );
    return current;
  }

  const mergedFlags: SiteFlagsConfig = {
    ...current.flags,
    ...(updates.flags || {}),
    ...(typeof updates.announcementEnabled === 'boolean'
      ? { announcementBar: updates.announcementEnabled }
      : {}),
  };

  const merged: SiteContentConfig = {
    ...current,
    ...updates,
    social: {
      ...current.social,
      ...(updates.social || {}),
      customLinks: updates.social?.customLinks !== undefined
        ? updates.social.customLinks
        : (current.social?.customLinks || []),
    },
    socialVisibility: {
      ...current.socialVisibility,
      ...(updates.socialVisibility || {}),
    },
    flags: mergedFlags,
    underConstruction: {
      ...current.underConstruction,
      ...(updates.underConstruction || {}),
    },
    announcementEnabled: mergedFlags.announcementBar,
    updatedAt: new Date().toISOString(),
    lastUpdatedBy: activeSession.email || adminEmail || 'sanctuary-admin',
  };

  // Keep in-memory window snapshot strictly updated
  if (typeof window !== 'undefined') {
    (window as any).__AURA_INITIAL_SITE_CONTENT__ = merged;
  }

  // 1. Save to localStorage immediately
  try {
    localStorage.setItem(SITE_CONTENT_STORAGE_KEY, JSON.stringify(merged));
  } catch (e) {
    console.error('Failed to save site content locally', e);
  }

  // 2. Dispatch event for instant UI reactive updates
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(SITE_CONTENT_EVENT, { detail: merged })
    );
  }

  // 3 & 4. Persist to Server API and Firestore system_settings/site_content in parallel
  const [serverSaved, firestoreResult] = await Promise.all([
    (async (): Promise<boolean> => {
      try {
        const res = await fetch('/api/site-content', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...getAdminAuthHeaders(),
          },
          body: JSON.stringify(merged),
        });
        if (res.ok) return true;
        console.debug('Server site content API returned status:', res.status);
        return false;
      } catch (err) {
        console.debug('Failed to post to server site content API:', err);
        return false;
      }
    })(),
    (async (): Promise<{ ok: boolean; error?: string }> => {
      try {
        const { saveFirestoreSiteContent } = await import('./adminFirestoreContent');
        return await saveFirestoreSiteContent(merged);
      } catch (e: any) {
        console.warn('Firestore remote sync error:', e);
        return { ok: false, error: e?.message || 'Firestore sync failed' };
      }
    })(),
  ]);

  if (!serverSaved && !firestoreResult.ok) {
    throw new Error(
      firestoreResult.error
        ? `Could not persist changes remotely (${firestoreResult.error}). Sign in with your authorized Google admin account and retry.`
        : 'Could not persist changes to the server or Firestore database. Please re-authenticate and retry.'
    );
  }

  return merged;
}

/**
 * Bulk toggle all social media links visibility in a single action
 */
export async function bulkToggleAllSocialVisibility(
  visible: boolean,
  adminEmail: string = 'sanctuary-admin'
): Promise<SiteContentConfig> {
  const current = getLocalSiteContent();
  const newVisibility: SocialVisibilityConfig = {
    facebook: visible,
    instagram: visible,
    tiktok: visible,
    youtube: visible,
    twitter: visible,
    telegram: visible,
    spotify: visible,
  };
  const updatedCustomLinks = (current.social?.customLinks || []).map((link) => ({
    ...link,
    visible,
  }));
  return updateSiteContent(
    {
      socialVisibility: newVisibility,
      social: {
        ...current.social,
        customLinks: updatedCustomLinks,
      },
    },
    adminEmail
  );
}

/**
 * Bulk reset all site-wide content flags and social visibility to sanctuary defaults in a single action
 */
export async function bulkResetSiteFlags(
  adminEmail: string = 'sanctuary-admin'
): Promise<SiteContentConfig> {
  return updateSiteContent(
    {
      flags: DEFAULT_SITE_FLAGS,
      socialVisibility: DEFAULT_SOCIAL_VISIBILITY,
      announcementEnabled: DEFAULT_SITE_FLAGS.announcementBar,
    },
    adminEmail
  );
}

/**
 * Bulk update content flags in a single action
 */
export async function bulkUpdateContentFlags(
  flagUpdates: Partial<SiteFlagsConfig>,
  adminEmail: string = 'sanctuary-admin'
): Promise<SiteContentConfig> {
  return updateSiteContent({ flags: { ...getLocalSiteContent().flags, ...flagUpdates } }, adminEmail);
}

/**
 * Reset site content back to sanctuary defaults
 */
export async function resetSiteContent(adminEmail: string): Promise<SiteContentConfig> {
  return updateSiteContent(DEFAULT_SITE_CONTENT, adminEmail);
}

// Shared ref-counted poller so visitors receive remote settings changes (e.g. shopLive) within seconds
let activeHookSubscribers = 0;
let pollIntervalId: ReturnType<typeof setInterval> | null = null;
let visibilityHandlerAttached = false;

const handleVisibilityRefresh = () => {
  if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
    void fetchSiteContent();
  }
};

function startSharedSiteContentPolling() {
  if (typeof window === 'undefined') return;
  if (pollIntervalId === null) {
    pollIntervalId = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState !== 'hidden') {
        void fetchSiteContent();
      }
    }, 4000);
  }
  if (!visibilityHandlerAttached && typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', handleVisibilityRefresh);
    visibilityHandlerAttached = true;
  }
}

function stopSharedSiteContentPolling() {
  if (pollIntervalId !== null) {
    clearInterval(pollIntervalId);
    pollIntervalId = null;
  }
  if (visibilityHandlerAttached && typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', handleVisibilityRefresh);
    visibilityHandlerAttached = false;
  }
}

/**
 * Owner-only switch to toggle public Shop visibility (OFF = Launching Soon, ON = Real Shop).
 * Server strictly rejects anyone who is not the Sanctuary Owner.
 */
export async function setShopLiveStatus(enabled: boolean): Promise<SiteContentConfig> {
  const activeSession = getActiveAdminSession();
  const isOwner = Boolean(
    activeSession && activeSession.role === 'admin' && isAuthorizedAdminEmail(activeSession.email)
  );
  if (!isOwner || !activeSession) {
    throw new Error('Forbidden: Only the Sanctuary Owner can change the Shop visibility.');
  }

  let firebaseIdToken: string | null = null;
  try {
    const { auth } = await import('./firebase');
    if (auth?.currentUser) {
      firebaseIdToken = await auth.currentUser.getIdToken(false);
    }
  } catch {}

  const targetState = Boolean(enabled);
  let res: Response;
  try {
    res = await fetch('/api/shop/live', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...getAdminAuthHeaders(),
        ...(firebaseIdToken ? { 'X-Firebase-Id-Token': firebaseIdToken } : {}),
      },
      body: JSON.stringify({ shopLive: targetState }),
    });
  } catch (networkErr: any) {
    await fetchSiteContent().catch(() => null);
    throw new Error(
      `Network error saving Shop visibility: ${networkErr?.message || 'Unable to reach server.'}`
    );
  }

  let data: any = null;
  try {
    data = await res.json();
  } catch {}

  if (!res.ok || !data?.success || !data?.content) {
    // Re-sync with the real saved server state so the UI never displays an unsaved toggle state
    await fetchSiteContent().catch(() => null);
    const reason =
      data?.error ||
      `HTTP ${res.status}${res.statusText ? ` (${res.statusText})` : ''}`;
    throw new Error(`Could not save Shop setting: ${reason}`);
  }

  const current = getLocalSiteContent();
  const serverContent = data.content as Partial<SiteContentConfig>;
  let savedConfig: SiteContentConfig = {
    ...current,
    ...serverContent,
    shopLive: serverContent.shopLive === true,
    shopLiveChangedAt:
      typeof serverContent.shopLiveChangedAt === 'string' ? serverContent.shopLiveChangedAt : null,
    shopLiveChangedBy:
      typeof serverContent.shopLiveChangedBy === 'string' ? serverContent.shopLiveChangedBy : null,
    updatedAt: serverContent.updatedAt || new Date().toISOString(),
    lastUpdatedBy: serverContent.lastUpdatedBy || activeSession.email,
  };

  // Sync Firestore client document too if Owner Firebase session is active (non-hanging if Firestore offline)
  try {
    const { saveFirestoreSiteContent } = await import('./adminFirestoreContent');
    await Promise.race([
      saveFirestoreSiteContent(savedConfig),
      new Promise<void>((resolve) => setTimeout(resolve, 2500)),
    ]);
  } catch (e) {
    console.debug('Firestore shopLive sync notice:', e);
  }

  // Read the real saved state back from the server after saving
  try {
    const statusRes = await fetch('/api/shop/status', { cache: 'no-store' });
    if (statusRes.ok) {
      const statusData: any = await statusRes.json();
      if (statusData && statusData.success && typeof statusData.shopLive === 'boolean') {
        savedConfig = {
          ...savedConfig,
          shopLive: statusData.shopLive === true,
          shopLiveChangedAt:
            typeof statusData.changedAt === 'string'
              ? statusData.changedAt
              : savedConfig.shopLiveChangedAt,
          shopLiveChangedBy:
            typeof statusData.changedBy === 'string'
              ? statusData.changedBy
              : savedConfig.shopLiveChangedBy,
        };
      }
    }
  } catch (readbackErr) {
    console.debug('Shop status readback notice:', readbackErr);
  }

  if (typeof window !== 'undefined') {
    (window as any).__AURA_INITIAL_SITE_CONTENT__ = savedConfig;
  }
  try {
    localStorage.setItem(SITE_CONTENT_STORAGE_KEY, JSON.stringify(savedConfig));
  } catch {}
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SITE_CONTENT_EVENT, { detail: savedConfig }));
  }

  if (savedConfig.shopLive !== targetState) {
    throw new Error(
      `Could not confirm Shop change on server (server still reports ${savedConfig.shopLive ? 'ON' : 'OFF'}).`
    );
  }

  return savedConfig;
}

/**
 * React Hook for consuming live SiteContent anywhere in the application
 */
export function useSiteContent() {
  const [content, setContent] = useState<SiteContentConfig>(() => getLocalSiteContent());

  useEffect(() => {
    activeHookSubscribers += 1;
    startSharedSiteContentPolling();

    // Initial fetch from Server & Firestore
    fetchSiteContent().then((latest) => {
      setContent(latest);
    });

    // Event listener for in-app updates
    const handleUpdate = (e: Event) => {
      const customEvent = e as CustomEvent<SiteContentConfig>;
      if (customEvent.detail) {
        setContent(customEvent.detail);
      }
    };

    // Sync across open tabs in the same browser
    const handleStorage = (e: StorageEvent) => {
      if (e.key === SITE_CONTENT_STORAGE_KEY && e.newValue) {
        setContent(getLocalSiteContent());
      }
    };

    window.addEventListener(SITE_CONTENT_EVENT, handleUpdate);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(SITE_CONTENT_EVENT, handleUpdate);
      window.removeEventListener('storage', handleStorage);
      activeHookSubscribers = Math.max(0, activeHookSubscribers - 1);
      if (activeHookSubscribers === 0) {
        stopSharedSiteContentPolling();
      }
    };
  }, []);

  return content;
}

/**
 * 1-Click quick toggle for Under Construction mode
 */
export async function toggleUnderConstruction(
  enabled: boolean,
  adminEmail: string = 'sanctuary-admin'
): Promise<SiteContentConfig> {
  const current = getLocalSiteContent();
  return updateSiteContent(
    {
      underConstruction: {
        ...current.underConstruction,
        enabled,
      },
    },
    adminEmail
  );
}

export interface ConstructionSubscriber {
  id?: string;
  email: string;
  timestamp: string;
  userAgent?: string;
}

const LOCAL_WAITLIST_KEY = 'aura432_construction_subscribers_local';

/**
 * Subscribe a visitor's email for sanctuary reopening launch notification
 */
export async function subscribeToConstructionWaitlist(email: string): Promise<{ success: boolean; message: string }> {
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@') || !trimmed.includes('.')) {
    return { success: false, message: 'Please enter a valid email address.' };
  }

  const subscriber: ConstructionSubscriber = {
    email: trimmed,
    timestamp: new Date().toISOString(),
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : '',
  };

  // 1. Save locally
  try {
    const raw = localStorage.getItem(LOCAL_WAITLIST_KEY);
    const list: ConstructionSubscriber[] = raw ? JSON.parse(raw) : [];
    if (!list.some((s) => s.email === trimmed)) {
      list.push(subscriber);
      localStorage.setItem(LOCAL_WAITLIST_KEY, JSON.stringify(list));
    }
  } catch (e) {
    console.debug('Local subscriber save error:', e);
  }

  // 2. Persist to Firestore construction_subscribers collection
  try {
    const { saveConstructionSubscriberToFirestore } = await import('./adminFirestoreContent');
    await saveConstructionSubscriberToFirestore(subscriber);
  } catch (e) {
    console.debug('Firestore subscriber save error (local saved):', e);
  }

  return { success: true, message: "You're on the sanctuary launch waitlist! We will notify you the moment we reopen." };
}

/**
 * Fetch construction subscribers for admin review
 */
export async function fetchConstructionSubscribers(): Promise<ConstructionSubscriber[]> {
  try {
    const { fetchConstructionSubscribersFromFirestore } = await import('./adminFirestoreContent');
    const subscribers = await fetchConstructionSubscribersFromFirestore();
    if (subscribers && subscribers.length > 0) {
      return subscribers;
    }
  } catch (e) {
    console.debug('Firestore subscribers query fallback to local:', e);
  }

  try {
    const raw = localStorage.getItem(LOCAL_WAITLIST_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}
