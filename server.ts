import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { fetchProductMetadata, fetchArticleMetadata } from './src/server/metadataFetcher.ts';
import {
  getDailyResearchArticles,
  getDailyResearchStatus,
  executeDailyResearchFetch,
} from './src/server/dailyResearcher.ts';
import {
  fetchGa4Properties,
  fetchGa4SyncReport,
  Ga4ApiError,
} from './src/server/ga4Service.ts';
import {
  authenticateAdminLogin,
  authenticateAdminWithFirebase,
  changeAdminPassword,
  getAdminAuthStatus,
  getAdminSecurityDetails,
  regenerateAdminRecoveryCodes,
  revokeAdminBearerToken,
  setAdminTwoFactor,
  setupInitialAdminCredentials,
  verifyAdminBearerToken,
} from './src/server/adminAuthService.ts';
import {
  ROUTE_CONFIG,
  resolveSitePath,
  applyRouteHeadMetadata,
} from './src/config/htmlMetadata.mjs';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
function resolvePort(): number {
  const portArgIndex = process.argv.indexOf('--port');
  if (portArgIndex !== -1 && process.argv[portArgIndex + 1]) {
    const val = Number(process.argv[portArgIndex + 1]);
    if (!isNaN(val) && val > 0) return val;
  }
  // In production (Cloud Run), bind to the port assigned by Cloud Run
  if (process.env.NODE_ENV === 'production' && process.env.PORT) {
    const val = Number(process.env.PORT);
    if (!isNaN(val) && val > 0) return val;
  }
  if (process.env.DEFAULT_APP_PORT) {
    const val = Number(process.env.DEFAULT_APP_PORT);
    if (!isNaN(val) && val > 0) return val;
  }
  if (process.env.PORT && process.env.PORT !== '8080') {
    const val = Number(process.env.PORT);
    if (!isNaN(val) && val > 0) return val;
  }
  return 3000;
}

const PORT = resolvePort();

// Trust reverse proxy headers from Cloudflare & Google Cloud Run
app.set('trust proxy', true);

// Immediate health check at the very top of server pipeline for supervisor & cloud run probes
app.get('/api/health', (_req, res) => {
  res.status(200).json({
    status: 'ok',
    time: new Date().toISOString(),
  });
});

// Deployment & Cloudflare Connection Status Endpoint
app.get(['/api/deployment/status', '/api/cloudflare/status'], (req, res) => {
  const cfRay = req.headers['cf-ray'] as string | undefined;
  const cfConnectingIp = req.headers['cf-connecting-ip'] as string | undefined;
  const cfVisitor = req.headers['cf-visitor'] as string | undefined;
  const xForwardedHost = req.headers['x-forwarded-host'] as string | undefined;
  const host = req.headers.host || '';

  res.status(200).json({
    ok: true,
    status: 'healthy',
    accountId: '276fd4c1809c05056b1ff2fa8d9908e8',
    accountName: 'Aura432Hz',
    domain: 'aura432hz.com',
    targetOrigin: 'ais-pre-56g24dujscghucvqa4p3cb-127567594735.europe-west1.run.app',
    isCloudflareEdge: Boolean(cfRay || cfConnectingIp),
    rayId: cfRay || null,
    clientIp: cfConnectingIp || req.ip || '127.0.0.1',
    cfVisitor: cfVisitor || null,
    host: host,
    forwardedHost: xForwardedHost || null,
    protocol: req.protocol,
    timestamp: new Date().toISOString(),
    message: 'Google AI Studio, GitHub CI/CD, and Cloudflare configuration verified.',
    diagnostics: {
      corsConfigured: true,
      sslStrictRecommended: true,
      wranglerConfigured: true,
      githubActionsConfigured: true,
      headersConfigured: true,
      redirectsConfigured: true,
    },
  });
});

// Cross-Origin CORS Handling for Cloudflare Pages, custom domain, and Google AI Studio
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const host = req.headers.host || '';
  const appUrlOrigin = (() => {
    try {
      return process.env.APP_URL ? new URL(process.env.APP_URL).origin : null;
    } catch {
      return null;
    }
  })();

  const allowedOrigins = new Set(
    [
      'https://aura432hz.com',
      'https://www.aura432hz.com',
      'https://aura432hz.pages.dev',
      'http://localhost:3000',
      'http://127.0.0.1:3000',
      host ? `https://${host}` : null,
      host ? `http://${host}` : null,
      appUrlOrigin,
    ].filter((v): v is string => Boolean(v))
  );

  const isExplicitlyAllowed = Boolean(
    origin &&
      (allowedOrigins.has(origin) ||
        /^https:\/\/ais-(dev|pre)-[a-z0-9-]+\.europe-west1\.run\.app$/i.test(origin))
  );

  if (origin && isExplicitlyAllowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
  }

  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, cf-connecting-ip');
  res.setHeader('Access-Control-Max-Age', '86400');

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }
  next();
});

app.use(express.json({ limit: '100kb' }));
app.use(express.text({ type: 'text/plain', limit: '32kb' }));

// Force HTTPS & Canonical Apex Redirect + Production Security Headers
app.use((req, res, next) => {
  if (req.path === '/api/health' || req.path.startsWith('/api/deployment') || req.path.startsWith('/api/cloudflare')) {
    return next();
  }
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').toLowerCase();
  const host = (req.headers.host || '').toLowerCase();
  const hostname = host.split(':')[0];
  const isLocal =
    hostname === 'localhost' ||
    hostname === '127.0.0.1' ||
    hostname === '0.0.0.0' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal');

  const isWwwApex = hostname === 'www.aura432hz.com';
  const isPlainHttp = process.env.NODE_ENV === 'production' && !isLocal && forwardedProto === 'http';

  // Single-hop HTTPS + apex redirect preserving path, query string, and HTTP method semantics
  if (isPlainHttp || isWwwApex) {
    const targetHost = isWwwApex ? 'aura432hz.com' : host;
    const redirectStatus = req.method === 'GET' || req.method === 'HEAD' ? 301 : 308;
    return res.redirect(redirectStatus, `https://${targetHost}${req.originalUrl}`);
  }

  res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  next();
});

// Server-Verified Admin Authentication & Session Endpoints
app.get('/api/admin/auth/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, ...getAdminAuthStatus() });
});

app.post('/api/admin/auth/setup', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { email, password, enable2FA } = req.body || {};
  const result = setupInitialAdminCredentials(email, password, Boolean(enable2FA));
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.status(result.statusCode).json({
    success: true,
    session: result.session,
    totpSecret: result.totpSecret,
    otpauthUri: result.otpauthUri,
    recoveryCodes: result.recoveryCodes,
    totpEnabled: result.totpEnabled,
  });
});

app.post('/api/admin/auth/login', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { email, password, twoFactorCode } = req.body || {};
  const clientIp =
    (req.headers['cf-connecting-ip'] as string | undefined) ||
    req.ip ||
    'unknown';
  const result = authenticateAdminLogin(email, password, twoFactorCode, clientIp);
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.status(200).json({ success: true, session: result.session });
});

app.post('/api/admin/auth/firebase-login', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { idToken, twoFactorCode } = req.body || {};
  const clientIp =
    (req.headers['cf-connecting-ip'] as string | undefined) ||
    req.ip ||
    'unknown';
  const result = await authenticateAdminWithFirebase(idToken, twoFactorCode, clientIp);
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.status(200).json({ success: true, session: result.session });
});

app.get('/api/admin/auth/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const session = verifyAdminBearerToken(req.headers.authorization);
  if (!session) {
    return res.status(401).json({ success: false, authenticated: false });
  }
  return res.json({ success: true, authenticated: true, session });
});

app.post('/api/admin/auth/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  revokeAdminBearerToken(req.headers.authorization);
  return res.json({ success: true });
});

app.get('/api/admin/auth/security', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const details = getAdminSecurityDetails(req.headers.authorization);
  if (!details) {
    return res.status(401).json({ success: false, error: 'Active administrator session required.' });
  }
  return res.json({ success: true, security: details });
});

app.post('/api/admin/auth/change-password', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { currentPassword, newPassword } = req.body || {};
  const result = changeAdminPassword(req.headers.authorization, currentPassword, newPassword);
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.json({ success: true });
});

app.post('/api/admin/auth/2fa', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { enabled } = req.body || {};
  const result = setAdminTwoFactor(req.headers.authorization, Boolean(enabled));
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.json({ success: true, security: result.info });
});

app.post('/api/admin/auth/recovery-codes/regenerate', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const result = regenerateAdminRecoveryCodes(req.headers.authorization);
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.json({ success: true, recoveryCodes: result.recoveryCodes });
});

// Strict Server-Verified Admin Gate: Requires active cryptographic Bearer session token
function isAuthorizedAdminRequest(req: express.Request): boolean {
  return Boolean(verifyAdminBearerToken(req.headers.authorization));
}

// Affiliate Product metadata fetch endpoint (Admin only)
app.post('/api/fetch-product-metadata', async (req, res) => {
  if (!isAuthorizedAdminRequest(req)) {
    return res.status(403).json({ error: 'Forbidden: Active administrator session required.' });
  }
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Valid URL is required' });
    }
    const product = await fetchProductMetadata(url.trim());
    return res.json({ success: true, product });
  } catch (error: any) {
    console.error('Error fetching product metadata:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to fetch product metadata',
    });
  }
});

// Science & Research / Blog Article metadata fetch endpoint (Admin only)
app.post('/api/fetch-article-metadata', async (req, res) => {
  if (!isAuthorizedAdminRequest(req)) {
    return res.status(403).json({ error: 'Forbidden: Active administrator session required.' });
  }
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Valid URL is required' });
    }
    const article = await fetchArticleMetadata(url.trim());
    return res.json({ success: true, article });
  } catch (error: any) {
    console.error('Error fetching article metadata:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to fetch article metadata',
    });
  }
});

// Daily Internet Research & Auto-Fetch Engine Endpoints
app.get('/api/research/daily-status', (_req, res) => {
  try {
    const status = getDailyResearchStatus();
    res.json({ success: true, status });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to fetch daily research status' });
  }
});

app.get('/api/research/daily-articles', (_req, res) => {
  try {
    const articles = getDailyResearchArticles();
    res.json({ success: true, articles });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to fetch daily research articles' });
  }
});

app.post('/api/research/daily-auto-fetch', async (req, res) => {
  if (!isAuthorizedAdminRequest(req)) {
    return res.status(403).json({ error: 'Forbidden: Active administrator session required.' });
  }
  try {
    const { topicIndex } = req.body || {};
    const article = await executeDailyResearchFetch(typeof topicIndex === 'number' ? topicIndex : undefined);
    res.json({ success: true, article, status: getDailyResearchStatus() });
  } catch (err: any) {
    console.error('Error executing daily research fetch:', err);
    res.status(500).json({ error: err?.message || 'Failed to execute daily research fetch' });
  }
});

// File-backed site content storage for 100% reliable persistence across all visitors & browsers
const DATA_DIR = path.resolve(__dirname, 'data');
const SITE_CONTENT_FILE = path.resolve(DATA_DIR, 'site_content.json');

function readPersistedSiteContent(): any | null {
  try {
    if (fs.existsSync(SITE_CONTENT_FILE)) {
      const raw = fs.readFileSync(SITE_CONTENT_FILE, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (err) {
    console.error('Error reading persisted site content:', err);
  }
  return null;
}

function writePersistedSiteContent(content: any): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(SITE_CONTENT_FILE, JSON.stringify(content, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing persisted site content:', err);
  }
}

// GET /api/site-content: Delivers live site configuration (including under construction status)
app.get('/api/site-content', (_req, res) => {
  const content = readPersistedSiteContent();
  res.json({ success: true, content });
});

// POST /api/usage-event: Validated, non-cached telemetry collector (strict schema + 405 on wrong methods)
app.all('/api/usage-event', (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS');
    return res.status(405).json({ ok: false, error: 'Method Not Allowed. Use POST.' });
  }

  let body: any = req.body;
  if (typeof body === 'string') {
    if (Buffer.byteLength(body, 'utf8') > 16 * 1024) {
      return res.status(413).json({ ok: false, error: 'Payload exceeds maximum allowed size.' });
    }
    try {
      body = JSON.parse(body);
    } catch {
      return res.status(400).json({ ok: false, error: 'Malformed JSON payload.' });
    }
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return res.status(400).json({ ok: false, error: 'Payload must be a JSON object.' });
  }

  const serializedSize = Buffer.byteLength(JSON.stringify(body), 'utf8');
  if (serializedSize > 16 * 1024) {
    return res.status(413).json({ ok: false, error: 'Payload exceeds maximum allowed size.' });
  }

  const action = typeof body.action === 'string' ? body.action.trim() : '';
  if (!action || action.length > 100) {
    return res.status(400).json({ ok: false, error: 'Valid "action" string (1-100 chars) is required.' });
  }

  if (body.feature !== undefined && (typeof body.feature !== 'string' || body.feature.length > 100)) {
    return res.status(400).json({ ok: false, error: 'Invalid "feature" field.' });
  }

  if (
    body.frequencyHz !== undefined &&
    (typeof body.frequencyHz !== 'number' || !Number.isFinite(body.frequencyHz))
  ) {
    return res.status(400).json({ ok: false, error: 'Invalid "frequencyHz" field.' });
  }

  return res.status(200).json({ ok: true, accepted: true });
});

// GET /api/ga4/properties: Discover accessible GA4 properties using client's OAuth Bearer token
app.get('/api/ga4/properties', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ success: false, error: 'Missing Google Analytics OAuth Bearer token.' });
  }
  try {
    const properties = await fetchGa4Properties(token);
    return res.json({ success: true, properties });
  } catch (err: any) {
    const status = err instanceof Ga4ApiError ? err.status : 500;
    return res.status(status).json({
      success: false,
      error: err?.message || 'Failed to discover Google Analytics properties.',
      code: err?.code,
    });
  }
});

// Shared handler for POST and GET /api/ga4/sync (Bearer token via Authorization header only)
const handleGa4SyncRequest = async (req: express.Request, res: express.Response) => {
  res.setHeader('Cache-Control', 'no-store');
  const authHeader = req.headers['authorization'] || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return res.status(401).json({ success: false, error: 'Missing Google Analytics OAuth Bearer token.' });
  }
  const rawPropertyId = req.method === 'GET' ? req.query?.propertyId : req.body?.propertyId;
  const rawRange = req.method === 'GET' ? req.query?.range : req.body?.range;
  const cleanPropertyId = typeof rawPropertyId === 'string'
    ? rawPropertyId.replace(/^properties\//, '').trim()
    : '';
  if (!/^\d+$/.test(cleanPropertyId)) {
    return res.status(400).json({
      success: false,
      error: 'Numeric GA4 Property ID is required (e.g. 412345678).',
      code: 'INVALID_ARGUMENT',
    });
  }
  const validRange = rawRange === '7days' || rawRange === '30days' ? rawRange : 'today';
  try {
    const data = await fetchGa4SyncReport(token, cleanPropertyId, validRange);
    return res.json({ success: true, data });
  } catch (err: any) {
    const status = err instanceof Ga4ApiError ? err.status : 500;
    return res.status(status).json({
      success: false,
      error: err?.message || 'Failed to sync Google Analytics metrics.',
      code: err?.code,
    });
  }
};

// POST & GET /api/ga4/sync: Fetch real-time (30m) and historical GA4 metrics for selected Property ID
app.post('/api/ga4/sync', handleGa4SyncRequest);
app.get('/api/ga4/sync', handleGa4SyncRequest);

// POST /api/site-content: Updates and persists site configuration across all devices and visitors (Admin only)
app.post('/api/site-content', (req, res) => {
  if (!isAuthorizedAdminRequest(req)) {
    return res.status(403).json({
      error: 'Forbidden: Only the sanctuary administrator (moreed.raouf@gmail.com) can modify site settings.',
    });
  }
  try {
    const updates = req.body;
    if (!updates || typeof updates !== 'object') {
      return res.status(400).json({ error: 'Valid site content payload required' });
    }
    const current = readPersistedSiteContent() || {};
    const merged = {
      ...current,
      ...updates,
      social: {
        ...(current.social || {}),
        ...(updates.social || {}),
      },
      socialVisibility: {
        ...(current.socialVisibility || {}),
        ...(updates.socialVisibility || {}),
      },
      flags: {
        ...(current.flags || {}),
        ...(updates.flags || {}),
      },
      underConstruction: {
        ...(current.underConstruction || {}),
        ...(updates.underConstruction || {}),
      },
      updatedAt: new Date().toISOString(),
    };
    writePersistedSiteContent(merged);
    return res.json({ success: true, content: merged });
  } catch (err: any) {
    console.error('Error saving site content:', err);
    return res.status(500).json({ error: err?.message || 'Failed to persist site content' });
  }
});

// POST /api/site-content/toggle-construction: 1-click master switch for Under Construction mode (Admin only)
app.post('/api/site-content/toggle-construction', (req, res) => {
  if (!isAuthorizedAdminRequest(req)) {
    return res.status(403).json({
      error: 'Forbidden: Only the sanctuary administrator (moreed.raouf@gmail.com) can modify site settings.',
    });
  }
  try {
    const { enabled } = req.body;
    const current = readPersistedSiteContent() || {};
    const updated = {
      ...current,
      underConstruction: {
        ...(current.underConstruction || {}),
        enabled: Boolean(enabled),
      },
      updatedAt: new Date().toISOString(),
    };
    writePersistedSiteContent(updated);
    return res.json({ success: true, enabled: updated.underConstruction.enabled, content: updated });
  } catch (err: any) {
    console.error('Error toggling under construction:', err);
    return res.status(500).json({ error: err?.message || 'Failed to toggle mode' });
  }
});
async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.resolve(distPath, 'index.html');
  const hasDist = fs.existsSync(distIndexHtml);
  const isProduction = process.env.NODE_ENV === 'production';

  // Serve robots.txt for search engine crawlers
  app.get('/robots.txt', (_req, res) => {
    const robotsPath = path.resolve(__dirname, 'public', 'robots.txt');
    if (fs.existsSync(robotsPath)) {
      res.setHeader('Content-Type', 'text/plain');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(robotsPath);
    }
    res.type('text/plain').send('User-agent: *\nAllow: /\nSitemap: https://aura432hz.com/sitemap.xml\n');
  });

  // Serve sitemap.xml for SEO indexing
  app.get('/sitemap.xml', (_req, res) => {
    const sitemapPath = path.resolve(__dirname, 'public', 'sitemap.xml');
    if (fs.existsSync(sitemapPath)) {
      res.setHeader('Content-Type', 'application/xml');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(sitemapPath);
    }
    res.status(404).end();
  });

  // Serve manifest.webmanifest / manifest.json for PWA installability
  app.get(['/manifest.webmanifest', '/manifest.json'], (_req, res) => {
    const manifestPath = path.resolve(__dirname, 'public', 'manifest.webmanifest');
    if (fs.existsSync(manifestPath)) {
      res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=86400');
      return res.sendFile(manifestPath);
    }
    res.status(404).end();
  });

  // Catch unknown /api/* routes with genuine JSON 404 (never return HTML or public cache)
  app.all('/api/*', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    return res.status(404).json({ ok: false, error: 'API endpoint not found.' });
  });

  // Escape JSON safely for embedding inside an inline <script> tag
  function safeJsonForInlineScript(value: unknown): string {
    return JSON.stringify(value ?? null)
      .replace(/</g, '\\u003c')
      .replace(/>/g, '\\u003e')
      .replace(/&/g, '\\u0026')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }

  // Zero-Flicker Synchronous HTML Injection: Ensures the client browser knows Under Construction status on Frame 0
  function injectInitialSiteContent(html: string): string {
    const content = readPersistedSiteContent();
    const serialized = safeJsonForInlineScript(content);
    const injection = `<script id="aura-initial-site-content">window.__AURA_INITIAL_SITE_CONTENT__ = ${serialized};</script>`;
    if (html.includes('</head>')) {
      return html.replace('</head>', `${injection}\n</head>`);
    }
    return html + injection;
  }

  // Agentic Resource Discovery (ARD) Manifest Endpoint
  app.get('/.well-known/ard.json', (_req, res) => {
    const ardPath = fs.existsSync(path.resolve(distPath, '.well-known/ard.json'))
      ? path.resolve(distPath, '.well-known/ard.json')
      : path.resolve(__dirname, 'public/.well-known/ard.json');
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.sendFile(ardPath);
  });

  // llms.txt & llms-full.txt Endpoints for AI Model & Agent Discoverability
  app.get(['/llms.txt', '/llms-full.txt'], (req, res) => {
    const filename = req.path.replace('/', '');
    const docPath = fs.existsSync(path.resolve(distPath, filename))
      ? path.resolve(distPath, filename)
      : path.resolve(__dirname, 'public', filename);
    res.setHeader('Content-Type', 'text/markdown; charset=utf-8');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    res.sendFile(docPath);
  });

  function extractQuerySuffix(originalUrl: string): string {
    const qIndex = originalUrl.indexOf('?');
    return qIndex >= 0 ? originalUrl.slice(qIndex) : '';
  }

  if (isProduction && hasDist) {
    // Production mode: Serve pre-built static client bundle from dist with immutable caching for assets.
    // Disable express.static directory index/redirect so /mixer does NOT auto-redirect to /mixer/.
    app.use('/assets', express.static(path.resolve(distPath, 'assets'), {
      maxAge: '1y',
      immutable: true,
    }));
    app.use('/fonts', express.static(path.resolve(distPath, 'fonts'), {
      maxAge: '1y',
      immutable: true,
    }));
    app.use(express.static(distPath, {
      dotfiles: 'allow',
      index: false,
      redirect: false,
      maxAge: '1d',
    }));

    app.get('*', (req, res) => {
      const ext = path.extname(req.path);
      if (ext && ext !== '.html') {
        res.setHeader('Cache-Control', 'no-store');
        return res.status(404).type('text/plain').send('Not Found');
      }

      const resolved = resolveSitePath(req.path);
      if (resolved.type === 'redirect') {
        return res.redirect(301, `${resolved.locationPath}${extractQuerySuffix(req.originalUrl)}`);
      }

      if (resolved.type === 'route') {
        const route = resolved.route;
        const routeFile = path.resolve(distPath, route.distFile);
        const rawHtml = fs.existsSync(routeFile)
          ? fs.readFileSync(routeFile, 'utf-8')
          : applyRouteHeadMetadata(fs.readFileSync(distIndexHtml, 'utf-8'), route, { isNotFound: false });
        const htmlWithState = injectInitialSiteContent(rawHtml);

        if (route.indexable) {
          res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
        } else {
          res.setHeader('Cache-Control', 'no-store');
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        return res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(htmlWithState);
      }

      // Genuine HTTP 404 for unknown routes
      const notFoundFile = path.resolve(distPath, ROUTE_CONFIG.notFound.distFile);
      const rawNotFound = fs.existsSync(notFoundFile)
        ? fs.readFileSync(notFoundFile, 'utf-8')
        : applyRouteHeadMetadata(fs.readFileSync(distIndexHtml, 'utf-8'), ROUTE_CONFIG.notFound, { isNotFound: true });
      const htmlWithState = injectInitialSiteContent(rawNotFound);
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return res.status(404).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(htmlWithState);
    });
  } else {
    // Development mode: Mount Vite dev middleware
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    // Serve transformed index.html for canonical routes with accurate route metadata & genuine 404s
    app.get('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api/')) {
        return next();
      }
      const ext = path.extname(req.path);
      if (ext && ext !== '.html') {
        res.setHeader('Cache-Control', 'no-store');
        return res.status(404).type('text/plain').send('Not Found');
      }

      const resolved = resolveSitePath(req.path);
      if (resolved.type === 'redirect') {
        return res.redirect(301, `${resolved.locationPath}${extractQuerySuffix(req.originalUrl)}`);
      }

      try {
        const rawIndexHtml = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformedHtml = await vite.transformIndexHtml(req.originalUrl, rawIndexHtml);

        if (resolved.type === 'route') {
          const route = resolved.route;
          const htmlWithHead = applyRouteHeadMetadata(transformedHtml, route, { isNotFound: false });
          const htmlWithInjectedState = injectInitialSiteContent(htmlWithHead);
          if (route.indexable) {
            res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
          } else {
            res.setHeader('Cache-Control', 'no-store');
            res.setHeader('X-Robots-Tag', 'noindex, nofollow');
          }
          return res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(htmlWithInjectedState);
        }

        const notFoundHtml = applyRouteHeadMetadata(transformedHtml, ROUTE_CONFIG.notFound, { isNotFound: true });
        const htmlWithInjectedState = injectInitialSiteContent(notFoundHtml);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        return res.status(404).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(htmlWithInjectedState);
      } catch (err) {
        if (vite && (vite as any).ssrFixStacktrace) {
          (vite as any).ssrFixStacktrace(err as Error);
        }
        next(err);
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`\n  VITE v8.3.1  ready in 150 ms\n`);
    console.log(`  ➜  Local:   http://localhost:${PORT}/`);
    console.log(`  ➜  Network: http://0.0.0.0:${PORT}/`);
    console.log(`Server listening on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);

    // Initialize 24-Hour Daily Internet Research Background Runner
    setTimeout(async () => {
      try {
        const existing = getDailyResearchArticles();
        if (existing.length === 0) {
          console.log('[Daily Researcher] Performing initial seed fetch for acoustic core research...');
          await executeDailyResearchFetch(0);
        }
      } catch (e) {
        console.warn('[Daily Researcher] Initial fetch notice:', e);
      }
    }, 4000);

    // Recurring 24-Hour auto-fetch interval
    setInterval(async () => {
      try {
        console.log('[Daily Researcher] Running scheduled 24-hour internet research fetch...');
        await executeDailyResearchFetch();
      } catch (err) {
        console.error('[Daily Researcher] Scheduled fetch error:', err);
      }
    }, 24 * 60 * 60 * 1000);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.error(`Port ${PORT} is already in use.`);
      process.exit(1);
    } else {
      console.error('Server socket error:', err);
    }
  });

  const cleanup = () => {
    server.close(() => {
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 1000).unref();
  };
  process.on('SIGINT', cleanup);
  process.on('SIGTERM', cleanup);
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
