/**
 * Aura 432Hz Sanctuary — Shared Team Roles, Permissions & Presets Registry
 * Lightweight zero-Firebase module so cold-loaded client chunks never pull in vendor-firebase.
 */

export type UserRole = 'admin' | 'team' | 'user';

export type UserPermission =
  | 'manage_shop'        // Edit & manage Shop page, create & fetch affiliate products (Draft/Staging)
  | 'manage_blog'        // Edit & manage Science & Blog page, create & fetch articles (Draft/Staging)
  | 'manage_content'     // Edit Site Content, Hero, Quotes, Socials
  | 'manage_soundscapes' // Curate Soundscapes & Presets
  | 'export_audio'       // Studio WAV Exporter Quota Exemption
  | 'manage_newsletter'  // Newsletters & Welcome Emails
  | 'moderate_community' // Moderate Gratitude & Testimonials
  | 'view_analytics'     // View Audit Logs & Usage Metrics
  | 'manage_users';      // User Management (Admin only by default)

export interface PermissionMeta {
  id: UserPermission;
  label: string;
  desc: string;
  requiresApprovalForTeam?: boolean;
}

export const ALL_PERMISSIONS: PermissionMeta[] = [
  {
    id: 'manage_shop',
    label: 'Shop & Affiliate Catalog',
    desc: 'Edit & manage Shop page, create and fetch affiliate products into Staging for Admin approval',
    requiresApprovalForTeam: true,
  },
  {
    id: 'manage_blog',
    label: 'Science & Blog Editorial',
    desc: 'Edit & manage Science & Blog page, create and fetch articles into Staging for Admin approval',
    requiresApprovalForTeam: true,
  },
  {
    id: 'manage_content',
    label: 'Site Content & Socials',
    desc: 'Edit hero text, branding quotes, and social media links',
  },
  {
    id: 'manage_soundscapes',
    label: 'Soundscapes & Presets',
    desc: 'Create, curate, and configure acoustic soundscape blends',
  },
  {
    id: 'export_audio',
    label: 'Studio WAV Audio Exporter',
    desc: 'Unlimited uncompressed 44.1kHz studio WAV audio exports',
  },
  {
    id: 'manage_newsletter',
    label: 'Newsletters & Welcome Letters',
    desc: 'Send monthly community letters and welcome emails',
  },
  {
    id: 'moderate_community',
    label: 'Community & Editorial',
    desc: 'Review, publish, and moderate gratitude & testimonials',
  },
  {
    id: 'view_analytics',
    label: 'Visits & Usages Audit',
    desc: 'Inspect real-time telemetry, session metrics, and logs',
  },
  {
    id: 'manage_users',
    label: 'User Directory & Access',
    desc: 'Manage registered users and assign team permissions',
  },
];

export interface PermissionPreset {
  id: string;
  name: string;
  shortLabel: string;
  description: string;
  permissions: UserPermission[];
  highlight?: boolean;
  approvalGated?: boolean;
}

export const PERMISSION_PRESETS: PermissionPreset[] = [
  {
    id: 'shop_editor',
    name: 'Shop Editor',
    shortLabel: 'Shop Editor',
    description: 'Edit & manage Shop page, create and fetch affiliate products (Draft & Staging until Admin approval)',
    permissions: ['manage_shop'],
    highlight: true,
    approvalGated: true,
  },
  {
    id: 'blog_editor',
    name: 'Blog & Science Editor',
    shortLabel: 'Blog Editor',
    description: 'Edit & manage Science page, create and fetch research articles (Draft & Staging until Admin approval)',
    permissions: ['manage_blog'],
    highlight: true,
    approvalGated: true,
  },
  {
    id: 'shop_science_editor',
    name: 'Shop & Science Editor',
    shortLabel: 'Shop + Science',
    description: 'Combined preset: manage Shop & Science pages, create and fetch affiliate products and articles (Draft & Staging)',
    permissions: ['manage_shop', 'manage_blog'],
    highlight: true,
    approvalGated: true,
  },
  {
    id: 'content_soundscapes',
    name: 'Content & Soundscapes',
    shortLabel: 'Content & Audio',
    description: 'Site content, socials, soundscape presets, and studio WAV exporter access',
    permissions: ['manage_content', 'manage_soundscapes', 'export_audio'],
  },
  {
    id: 'community_newsletter',
    name: 'Community & Newsletter',
    shortLabel: 'Community & Mail',
    description: 'Moderate community stories and draft monthly sanctuary newsletters',
    permissions: ['moderate_community', 'manage_newsletter'],
  },
  {
    id: 'analytics_auditor',
    name: 'Analytics & Insights',
    shortLabel: 'Analytics',
    description: 'Read-only access to visits, session metrics, and feature usage logs',
    permissions: ['view_analytics'],
  },
  {
    id: 'full_team_staff',
    name: 'Full Team Staff',
    shortLabel: 'Full Staff',
    description: 'All granular team permissions enabled (Shop & Science changes remain approval-gated)',
    permissions: ALL_PERMISSIONS.map((p) => p.id),
    approvalGated: true,
  },
];

export type StudioSubTab =
  | 'overview'
  | 'ga4'
  | 'fetcher'
  | 'earnings'
  | 'affiliate'
  | 'editorial'
  | 'content'
  | 'construction'
  | 'newsletter'
  | 'users'
  | 'logs'
  | 'export'
  | 'security'
  | 'deployment';

export interface MinimalPermissionUser {
  uid?: string;
  email?: string;
  displayName?: string;
  role?: UserRole;
  permissions?: UserPermission[];
  status?: 'active' | 'suspended';
}

/**
 * Normalizes an email into a deterministic, Firestore-safe document ID for team_invites.
 * Matches /^[a-zA-Z0-9._-]+$/ (validates against firestore.rules isValidId).
 */
export function normalizeEmailToDocId(email: string): string {
  const clean = String(email || '').trim().toLowerCase();
  return clean.replace(/[^a-z0-9._-]/g, '_').slice(0, 120);
}

/**
 * Finds the PermissionPreset whose permissions match the given array exactly (order-insensitive).
 */
export function getMatchingPermissionPreset(
  permissions: UserPermission[] | undefined | null
): PermissionPreset | null {
  if (!Array.isArray(permissions) || permissions.length === 0) return null;
  const normalized = [...new Set(permissions)].sort();
  for (const preset of PERMISSION_PRESETS) {
    const presetSorted = [...new Set(preset.permissions)].sort();
    if (
      presetSorted.length === normalized.length &&
      presetSorted.every((perm, idx) => perm === normalized[idx])
    ) {
      return preset;
    }
  }
  return null;
}

export function isActiveTeamMember(user: MinimalPermissionUser | null | undefined): boolean {
  return Boolean(
    user &&
      user.role === 'team' &&
      user.status !== 'suspended' &&
      Array.isArray(user.permissions) &&
      user.permissions.length > 0
  );
}

export function hasEffectivePermission(
  user: MinimalPermissionUser | null | undefined,
  permission: UserPermission,
  isFullAdmin: boolean
): boolean {
  if (isFullAdmin) return true;
  if (!isActiveTeamMember(user)) return false;
  return Boolean(user?.permissions?.includes(permission));
}

export function getPermittedStudioTabs(
  user: MinimalPermissionUser | null | undefined,
  isFullAdmin: boolean
): StudioSubTab[] {
  if (isFullAdmin) {
    return [
      'overview',
      'ga4',
      'fetcher',
      'earnings',
      'affiliate',
      'editorial',
      'content',
      'construction',
      'newsletter',
      'users',
      'logs',
      'export',
      'security',
      'deployment',
    ];
  }
  if (!isActiveTeamMember(user)) return [];
  const perms = new Set(user?.permissions || []);
  const tabs: StudioSubTab[] = [];
  if (perms.has('manage_shop') || perms.has('manage_blog')) {
    tabs.push('fetcher');
  }
  if (perms.has('manage_shop')) {
    tabs.push('affiliate');
  }
  if (perms.has('manage_blog')) {
    tabs.push('editorial');
  }
  if (perms.has('manage_content')) {
    tabs.push('content');
  }
  if (perms.has('manage_newsletter')) {
    tabs.push('newsletter');
  }
  if (perms.has('view_analytics')) {
    tabs.push('logs');
  }
  if (perms.has('export_audio')) {
    tabs.push('export');
  }
  return tabs;
}

export function canAccessTeamStudio(
  user: MinimalPermissionUser | null | undefined,
  isFullAdmin: boolean
): boolean {
  return getPermittedStudioTabs(user, isFullAdmin).length > 0;
}
