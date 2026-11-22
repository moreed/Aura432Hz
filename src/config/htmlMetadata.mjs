import routesConfig from './routes.json' with { type: 'json' };

export const ROUTE_CONFIG = routesConfig;

const ROUTE_BY_PATH = new Map();
for (const [tabKey, meta] of Object.entries(routesConfig.routes)) {
  ROUTE_BY_PATH.set(meta.path, { tabKey, ...meta });
}
ROUTE_BY_PATH.set('/a432hz_admin', {
  tabKey: 'admin',
  ...routesConfig.routes.admin,
  path: '/a432hz_admin',
});

const ALIAS_MAP = new Map(Object.entries(routesConfig.aliases));

/**
 * Escapes text safely for HTML element bodies and attribute values.
 */
export function escapeHtmlAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Returns the canonical unslashed path for a sanctuary tab ('/' for player, '/mixer', etc.).
 */
export function getCanonicalTabPath(tabKey) {
  const entry = routesConfig.routes[tabKey];
  if (entry && entry.path) return entry.path;
  if (!tabKey || tabKey === 'player') return '/';
  return `/${String(tabKey).replace(/^\/+|\/+$/g, '').toLowerCase()}`;
}

/**
 * Normalizes a request pathname and resolves whether it should redirect,
 * serve a canonical route, or return a 404.
 *
 * Returns:
 * - { type: 'redirect', locationPath: string }
 * - { type: 'route', route: { tabKey, path, distFile, indexable, title, description } }
 * - { type: 'not-found' }
 */
export function resolveSitePath(rawPathname) {
  const pathname = typeof rawPathname === 'string' && rawPathname.length > 0 ? rawPathname : '/';

  // Root is always canonical '/'
  if (pathname === '/') {
    return { type: 'route', route: ROUTE_BY_PATH.get('/') };
  }

  // Collapse duplicate leading slashes (prevents protocol-relative //host open redirects)
  const safeLeading = pathname.replace(/^\/+/, '/');
  if (safeLeading === '/') {
    return { type: 'redirect', locationPath: '/' };
  }

  // Collapse one or more trailing slashes (e.g. /mixer/ or /mixer// -> /mixer)
  const trimmed = safeLeading.replace(/\/+$/, '') || '/';
  const lowerTrimmed = trimmed.toLowerCase();
  const hasLeadingDupes = safeLeading !== pathname;
  const hasTrailingSlash = safeLeading !== '/' && safeLeading.endsWith('/');
  const hasUppercaseDiff = trimmed !== lowerTrimmed;

  // Check legacy aliases first (handles /shop and /shop/ in one hop -> /gear)
  if (ALIAS_MAP.has(lowerTrimmed)) {
    return { type: 'redirect', locationPath: ALIAS_MAP.get(lowerTrimmed) };
  }

  // Check canonical routes (handles /mixer/, //mixer/, or /MIXER -> /mixer in one hop)
  if (ROUTE_BY_PATH.has(lowerTrimmed)) {
    if (hasLeadingDupes || hasTrailingSlash || hasUppercaseDiff) {
      return { type: 'redirect', locationPath: lowerTrimmed };
    }
    return { type: 'route', route: ROUTE_BY_PATH.get(lowerTrimmed) };
  }

  // /admin/* or /a432hz_admin/* direct subpaths resolve to non-indexable admin console (unslashed)
  if (lowerTrimmed.startsWith('/admin/') || lowerTrimmed.startsWith('/a432hz_admin/')) {
    if (hasLeadingDupes || hasTrailingSlash || hasUppercaseDiff) {
      return { type: 'redirect', locationPath: lowerTrimmed };
    }
    return { type: 'route', route: ROUTE_BY_PATH.get('/admin') };
  }

  return { type: 'not-found' };
}

/**
 * Injects route-specific <title>, description, OpenGraph, Twitter, canonical, and robots
 * metadata directly into initial HTML so crawlers and users receive accurate head metadata
 * before JavaScript executes.
 */
export function applyRouteHeadMetadata(html, routeMeta, options = {}) {
  const { isNotFound = false } = options;
  const meta = isNotFound ? routesConfig.notFound : routeMeta;
  const escapedTitle = escapeHtmlAttr(meta.title);
  const escapedDescription = escapeHtmlAttr(meta.description);
  const canonicalUrl =
    !isNotFound && meta.indexable
      ? `${routesConfig.baseUrl}${meta.path === '/' ? '/' : meta.path}`
      : null;

  let output = html;

  output = output.replace(/<title>[\s\S]*?<\/title>/i, `<title>${escapedTitle}</title>`);

  output = output.replace(
    /<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="description" content="${escapedDescription}" />`
  );

  output = output.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:title" content="${escapedTitle}" />`
  );

  output = output.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta property="og:description" content="${escapedDescription}" />`
  );

  output = output.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:title" content="${escapedTitle}" />`
  );

  output = output.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i,
    `<meta name="twitter:description" content="${escapedDescription}" />`
  );

  if (canonicalUrl) {
    const escapedUrl = escapeHtmlAttr(canonicalUrl);
    output = output.replace(
      /<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i,
      `<link rel="canonical" href="${escapedUrl}" />`
    );
    output = output.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapedUrl}" />`
    );
    output = output.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" />`
    );
  } else {
    // Remove homepage canonical on non-indexable (admin / 404) documents and enforce noindex
    output = output.replace(/^\s*<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>\r?\n?/im, '');
    output = output.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i,
      `<meta name="robots" content="noindex, nofollow" />`
    );
    output = output.replace(
      /<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i,
      `<meta property="og:url" content="${escapeHtmlAttr(routesConfig.baseUrl + '/')}" />`
    );
  }

  if (isNotFound && !output.includes('window.__AURA_HTTP_STATUS__')) {
    const marker = '<script id="aura-route-status">window.__AURA_HTTP_STATUS__ = 404;</script>';
    if (output.includes('</head>')) {
      output = output.replace('</head>', `    ${marker}\n  </head>`);
    } else {
      output += marker;
    }
  }

  return output;
}
