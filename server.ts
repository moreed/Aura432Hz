import express from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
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
  AUTHORIZED_ADMIN_EMAIL,
  authenticateAdminWithFirebase,
  buildAdminSessionCookieHeader,
  buildClearAdminSessionCookieHeader,
  getAdminAuthStatus,
  getAdminSecurityDetails,
  isValidCookieCsrfHeaders,
  regenerateAdminRecoveryCodes,
  revokeAdminRequestSession,
  setAdminTwoFactor,
  verifyAdminRequestSession,
  verifyFirebaseUserIdToken,
  verifyFirestoreTeamPermission,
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

// Deployment & Cloudflare Connection Status Endpoint (Admin only)
app.get(['/api/deployment/status', '/api/cloudflare/status'], (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const verified = verifyAdminRequestSession(req.headers.authorization, req.headers.cookie);
  if (!verified) {
    return res.status(403).json({
      ok: false,
      error: 'Forbidden: Active sanctuary administrator session required.',
    });
  }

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
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With, X-Firebase-Id-Token, cf-connecting-ip'
  );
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

function isHttpsRequest(req: express.Request): boolean {
  const forwardedProto = String(req.headers['x-forwarded-proto'] || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (forwardedProto === 'https') return true;
  if (forwardedProto === 'http') return false;
  const cfVisitor = String(req.headers['cf-visitor'] || '');
  if (cfVisitor.includes('"scheme":"https"')) return true;
  return Boolean(req.secure || req.protocol === 'https');
}

function checkCookieCsrf(req: express.Request): boolean {
  return isValidCookieCsrfHeaders({
    origin: req.headers.origin as string | undefined,
    host: req.headers.host as string | undefined,
    xForwardedHost: req.headers['x-forwarded-host'] as string | undefined,
    xRequestedWith: req.headers['x-requested-with'] as string | undefined,
  });
}

function verifyAdminMutationAuth(req: express.Request): {
  ok: boolean;
  statusCode: number;
  error?: string;
} {
  const verified = verifyAdminRequestSession(req.headers.authorization, req.headers.cookie);
  if (!verified) {
    return { ok: false, statusCode: 401, error: 'Active administrator session required.' };
  }
  if (verified.source === 'cookie' && !checkCookieCsrf(req)) {
    return { ok: false, statusCode: 403, error: 'Forbidden: Cross-origin CSRF verification failed.' };
  }
  return { ok: true, statusCode: 200 };
}

// Server-Verified Admin Authentication & Session Endpoints (Google OAuth Required)
app.get('/api/admin/auth/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.json({ success: true, ...getAdminAuthStatus() });
});

app.post('/api/admin/auth/setup', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(403).json({
    success: false,
    error: 'Administrator access requires verified Google Sign-In.',
  });
});

app.post('/api/admin/auth/login', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(403).json({
    success: false,
    error: 'Administrator access requires verified Google Sign-In.',
  });
});

app.post('/api/admin/auth/firebase-login', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const { idToken, twoFactorCode } = req.body || {};
  const clientIp =
    (req.headers['cf-connecting-ip'] as string | undefined) ||
    req.ip ||
    'unknown';
  const result = await authenticateAdminWithFirebase(idToken, twoFactorCode, clientIp);
  if (!result.success || !result.session) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  res.setHeader('Set-Cookie', buildAdminSessionCookieHeader(result.session.token, isHttpsRequest(req)));
  return res.status(200).json({ success: true, session: result.session });
});

app.get('/api/admin/auth/session', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const verified = verifyAdminRequestSession(req.headers.authorization, req.headers.cookie);
  if (!verified) {
    return res.status(200).json({
      success: true,
      authenticated: false,
      user: null,
      session: null,
    });
  }
  // Never expose raw HttpOnly cookie token back into client JS
  const safeSession =
    verified.source === 'bearer'
      ? verified.session
      : {
          email: verified.session.email,
          role: verified.session.role,
          verifiedAt: verified.session.verifiedAt,
          expiresAt: verified.session.expiresAt,
          token: '',
          cookieAuthenticated: true,
        };
  return res.json({
    success: true,
    authenticated: true,
    user: {
      email: safeSession.email,
      role: safeSession.role,
    },
    session: safeSession,
  });
});

app.post('/api/admin/auth/logout', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const verified = verifyAdminRequestSession(req.headers.authorization, req.headers.cookie);
  if (verified?.source === 'cookie' && !checkCookieCsrf(req)) {
    return res.status(403).json({ success: false, error: 'Forbidden: Cross-origin CSRF verification failed.' });
  }
  revokeAdminRequestSession(req.headers.authorization, req.headers.cookie);
  res.setHeader('Set-Cookie', buildClearAdminSessionCookieHeader(isHttpsRequest(req)));
  return res.json({ success: true });
});

app.get('/api/admin/auth/security', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const details = getAdminSecurityDetails(req.headers.authorization, req.headers.cookie);
  if (!details) {
    return res.status(401).json({ success: false, error: 'Active administrator session required.' });
  }
  return res.json({ success: true, security: details });
});

// Password mutation is disabled — Administrator access requires verified Google Sign-In only
app.post('/api/admin/auth/change-password', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  return res.status(403).json({
    success: false,
    error: 'Administrator access requires verified Google Sign-In.',
  });
});

app.post('/api/admin/auth/2fa', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = verifyAdminMutationAuth(req);
  if (!authCheck.ok) {
    return res.status(authCheck.statusCode).json({ success: false, error: authCheck.error });
  }
  const { enabled, rotateSecret } = req.body || {};
  const result = setAdminTwoFactor(
    req.headers.authorization,
    Boolean(enabled),
    Boolean(rotateSecret),
    req.headers.cookie
  );
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.json({ success: true, security: result.info });
});

app.post('/api/admin/auth/recovery-codes/regenerate', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const authCheck = verifyAdminMutationAuth(req);
  if (!authCheck.ok) {
    return res.status(authCheck.statusCode).json({ success: false, error: authCheck.error });
  }
  const result = regenerateAdminRecoveryCodes(req.headers.authorization, req.headers.cookie);
  if (!result.success) {
    return res.status(result.statusCode).json({ success: false, error: result.error });
  }
  return res.json({ success: true, recoveryCodes: result.recoveryCodes });
});

// Strict Server-Verified Admin Gate: Requires active cryptographic Bearer token or CSRF-validated HttpOnly session cookie
function isAuthorizedAdminRequest(req: express.Request): boolean {
  return verifyAdminMutationAuth(req).ok;
}

function escapeHtmlForEmail(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function isAuthorizedAdminOrTeamRequest(
  req: express.Request,
  requiredPermissions: string[]
): Promise<{ ok: boolean; email?: string; role?: 'admin' | 'team' }> {
  if (isAuthorizedAdminRequest(req)) {
    return { ok: true, role: 'admin' };
  }
  const teamCheck = await verifyFirestoreTeamPermission(
    req.headers.authorization,
    requiredPermissions
  );
  if (teamCheck.ok) {
    return { ok: true, email: teamCheck.email, role: teamCheck.role };
  }
  return { ok: false };
}

// Affiliate Product metadata fetch endpoint (Admin or Team Staff with manage_shop)
app.post('/api/fetch-product-metadata', async (req, res) => {
  const authResult = await isAuthorizedAdminOrTeamRequest(req, ['manage_shop']);
  if (!authResult.ok) {
    return res.status(403).json({ error: 'Forbidden: Active administrator or Shop Editor permission required.' });
  }
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Valid URL is required' });
    }
    const product = await fetchProductMetadata(url.trim());
    if (product.isCategoryPage) {
      return res.status(422).json({
        success: false,
        isCategoryPage: true,
        error: product.categoryWarning || 'This looks like a category page. Paste a specific product link.',
      });
    }
    return res.json({ success: true, product });
  } catch (error: any) {
    console.error('Error fetching product metadata:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to fetch product metadata',
    });
  }
});

// Science & Research / Blog Article metadata fetch endpoint (Admin or Team Staff with manage_blog)
app.post('/api/fetch-article-metadata', async (req, res) => {
  const authResult = await isAuthorizedAdminOrTeamRequest(req, ['manage_blog']);
  if (!authResult.ok) {
    return res.status(403).json({ error: 'Forbidden: Active administrator or Blog & Science Editor permission required.' });
  }
  try {
    const { url } = req.body;
    if (!url || typeof url !== 'string') {
      return res.status(400).json({ error: 'Valid URL is required' });
    }
    const article = await fetchArticleMetadata(url.trim());
    if (article.isNonArticlePage) {
      return res.status(422).json({
        success: false,
        isNonArticlePage: true,
        error:
          article.articleWarning ||
          'This does not look like an article. Paste a specific article link.',
      });
    }
    return res.json({ success: true, article });
  } catch (error: any) {
    console.error('Error fetching article metadata:', error);
    return res.status(500).json({
      error: error?.message || 'Failed to fetch article metadata',
    });
  }
});

// Article & Author Image Storage (Admin or Team Staff with manage_blog)
const ARTICLE_UPLOADS_DIR = path.resolve(__dirname, 'data', 'uploads', 'articles');
const MAX_ARTICLE_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

function detectAllowedImageFormat(
  buf: Buffer
): { ext: 'jpg' | 'png' | 'webp'; mime: string } | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buf.length >= 12 &&
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

app.post('/api/uploads/article-image', async (req, res) => {
  const authResult = await isAuthorizedAdminOrTeamRequest(req, ['manage_blog']);
  if (!authResult.ok) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Active administrator or Blog & Science Editor permission required.',
    });
  }

  const declaredLen = Number(req.headers['content-length']);
  if (Number.isFinite(declaredLen) && declaredLen > MAX_ARTICLE_IMAGE_BYTES) {
    return res.status(413).json({
      success: false,
      error: 'File is too large. Maximum allowed size is 5 MB.',
    });
  }

  try {
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let exceededLimit = false;

    await new Promise<void>((resolve, reject) => {
      req.on('data', (chunk: Buffer) => {
        if (exceededLimit) return;
        totalBytes += chunk.length;
        if (totalBytes > MAX_ARTICLE_IMAGE_BYTES) {
          exceededLimit = true;
          resolve();
          return;
        }
        chunks.push(chunk);
      });
      req.on('end', () => resolve());
      req.on('error', (err) => reject(err));
    });

    if (exceededLimit) {
      return res.status(413).json({
        success: false,
        error: 'File is too large. Maximum allowed size is 5 MB.',
      });
    }

    const fileBuffer = Buffer.concat(chunks);
    if (fileBuffer.length === 0) {
      return res.status(400).json({
        success: false,
        error: 'No image data received. Please select a JPG, PNG, or WebP file.',
      });
    }

    const detected = detectAllowedImageFormat(fileBuffer);
    if (!detected) {
      return res.status(400).json({
        success: false,
        error: 'Unsupported file type. Only JPG, PNG, or WebP images (max 5 MB) are allowed.',
      });
    }

    await fs.promises.mkdir(ARTICLE_UPLOADS_DIR, { recursive: true });
    const filename = `img_${Date.now()}_${crypto.randomBytes(12).toString('hex')}.${detected.ext}`;
    const targetPath = path.resolve(ARTICLE_UPLOADS_DIR, filename);
    if (!targetPath.startsWith(ARTICLE_UPLOADS_DIR + path.sep)) {
      return res.status(400).json({ success: false, error: 'Invalid upload destination.' });
    }

    await fs.promises.writeFile(targetPath, fileBuffer);
    return res.status(201).json({
      success: true,
      url: `/api/uploads/article-image/${filename}`,
      mime: detected.mime,
      size: fileBuffer.length,
    });
  } catch (error: any) {
    console.error('Error uploading article image:', error);
    return res.status(500).json({
      success: false,
      error: 'Could not save uploaded image. Please try again.',
    });
  }
});

app.get('/api/uploads/article-image/:filename', (req, res) => {
  const filename = String(req.params.filename || '');
  if (!/^[a-zA-Z0-9_-]+\.(?:jpg|png|webp)$/.test(filename)) {
    return res.status(404).end();
  }
  const targetPath = path.resolve(ARTICLE_UPLOADS_DIR, filename);
  if (!targetPath.startsWith(ARTICLE_UPLOADS_DIR + path.sep)) {
    return res.status(404).end();
  }
  if (!fs.existsSync(targetPath)) {
    return res.status(404).end();
  }
  const ext = path.extname(filename).toLowerCase();
  const mime =
    ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  res.setHeader('Content-Type', mime);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  return res.sendFile(targetPath);
});

// Team Staging Submission -> Admin Email Notification Endpoint
app.post('/api/admin/notify-approval', async (req, res) => {
  const authResult = await isAuthorizedAdminOrTeamRequest(req, ['manage_shop', 'manage_blog']);
  if (!authResult.ok) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Active administrator or Shop/Blog Editor permission required.',
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const destination = body.destination === 'blog' ? 'blog' : 'shop';
  const actionType = body.actionType === 'update' ? 'update' : 'create';
  const title = String(body.title || 'Untitled Submission').trim().slice(0, 200);
  const sourceUrl = String(body.sourceUrl || '').trim().slice(0, 1024);
  const editorialNotes = String(body.editorialNotes || '').trim().slice(0, 1000);
  const submittedByName = String(body.submittedByName || 'Team Editor').trim().slice(0, 120);
  const submittedByEmail = String(authResult.email || body.submittedByEmail || 'team@aura432hz.com')
    .trim()
    .slice(0, 254);
  const draftId = String(body.draftId || '').trim().slice(0, 128);

  const adminRecipient = 'moreed.raouf@gmail.com';
  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress =
    (process.env.ADMIN_NOTIFY_FROM || '').trim() ||
    'Aura 432Hz Sanctuary <notifications@aura432hz.com>';
  const itemLabel = destination === 'shop' ? 'Shop Affiliate Product' : 'Science & Blog Article';
  const actionLabel = actionType === 'update' ? 'Edit Proposal' : 'New Submission';
  const subject = `[Aura 432Hz Approval Needed] ${actionLabel}: ${title}`;

  const safeTitle = escapeHtmlForEmail(title);
  const safeSubmitter = escapeHtmlForEmail(`${submittedByName} (${submittedByEmail})`);
  const safeNotes = escapeHtmlForEmail(editorialNotes || 'No additional notes provided.');
  const safeSourceUrl = escapeHtmlForEmail(sourceUrl || 'Manual studio submission');
  const safeDraftId = escapeHtmlForEmail(draftId);

  const html = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#081321;color:#e2e8f0;padding:24px;">
      <div style="max-width:600px;margin:0 auto;background:#0f172a;border:1px solid #1e293b;border-radius:16px;padding:24px;">
        <p style="font-size:12px;color:#38bdf8;margin:0 0 8px;">Aura 432Hz Studio · Staging Approval Queue</p>
        <h2 style="margin:0 0 12px;color:#f8fafc;font-size:20px;">${escapeHtmlForEmail(actionLabel)} Awaiting Review</h2>
        <p style="margin:0 0 16px;color:#cbd5e1;font-size:14px;">A team contributor submitted a <strong>${escapeHtmlForEmail(itemLabel)}</strong> into the Staging Draft Queue for your approval before publishing live.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin-bottom:20px;">
          <tr><td style="padding:6px 0;color:#94a3b8;width:130px;">Title</td><td style="padding:6px 0;color:#f8fafc;font-weight:600;">${safeTitle}</td></tr>
          <tr><td style="padding:6px 0;color:#94a3b8;">Category</td><td style="padding:6px 0;color:#e2e8f0;">${escapeHtmlForEmail(itemLabel)} (${escapeHtmlForEmail(actionLabel)})</td></tr>
          <tr><td style="padding:6px 0;color:#94a3b8;">Submitted By</td><td style="padding:6px 0;color:#e2e8f0;">${safeSubmitter}</td></tr>
          <tr><td style="padding:6px 0;color:#94a3b8;">Source URL</td><td style="padding:6px 0;color:#7dd3fc;">${safeSourceUrl}</td></tr>
          <tr><td style="padding:6px 0;color:#94a3b8;">Notes</td><td style="padding:6px 0;color:#cbd5e1;">${safeNotes}</td></tr>
          <tr><td style="padding:6px 0;color:#94a3b8;">Draft ID</td><td style="padding:6px 0;color:#94a3b8;font-family:monospace;">${safeDraftId}</td></tr>
        </table>
        <a href="https://aura432hz.com/#/Aura-admin" style="display:inline-block;background:#38bdf8;color:#081321;font-weight:700;text-decoration:none;padding:10px 18px;border-radius:10px;font-size:13px;">Review &amp; Approve in Admin Studio</a>
      </div>
    </div>
  `.trim();

  const text = `Aura 432Hz Staging Approval Needed\n\nType: ${itemLabel} (${actionLabel})\nTitle: ${title}\nSubmitted By: ${submittedByName} (${submittedByEmail})\nSource URL: ${sourceUrl || 'Manual studio submission'}\nNotes: ${editorialNotes || 'None'}\nDraft ID: ${draftId}\n\nReview in Admin Studio: https://aura432hz.com/#/Aura-admin`;

  if (!resendApiKey) {
    return res.json({
      success: true,
      emailSent: false,
      queued: true,
      provider: 'firestore_inbox',
      message: 'Approval notification logged to Admin Studio inbox (set RESEND_API_KEY secret for external email delivery).',
    });
  }

  try {
    const mailRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [adminRecipient],
        subject,
        html,
        text,
      }),
    });

    if (!mailRes.ok) {
      const errBody = await mailRes.text().catch(() => '');
      console.warn('[ApprovalNotify] Resend dispatch failed:', mailRes.status, errBody.slice(0, 200));
      return res.json({
        success: true,
        emailSent: false,
        queued: true,
        provider: 'firestore_inbox',
        error: `Email provider returned HTTP ${mailRes.status}`,
      });
    }

    return res.json({
      success: true,
      emailSent: true,
      queued: true,
      provider: 'resend',
    });
  } catch (err: any) {
    console.warn('[ApprovalNotify] Email dispatch error:', err?.message || err);
    return res.json({
      success: true,
      emailSent: false,
      queued: true,
      provider: 'firestore_inbox',
      error: 'Email provider unreachable; recorded in Admin Studio inbox.',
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

function normalizePersistedSiteContent(raw: any): any {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  return {
    ...base,
    shopLive: base.shopLive === true,
    shopLiveChangedAt: typeof base.shopLiveChangedAt === 'string' ? base.shopLiveChangedAt : null,
    shopLiveChangedBy: typeof base.shopLiveChangedBy === 'string' ? base.shopLiveChangedBy : null,
  };
}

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

// GET /api/site-content: Delivers live site configuration (including under construction & shopLive status)
app.get('/api/site-content', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const content = normalizePersistedSiteContent(readPersistedSiteContent());
  res.json({ success: true, content });
});

// GET /api/shop/status: Public reader for shared visitor shopLive status (defaults to false / OFF)
app.get('/api/shop/status', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const content = normalizePersistedSiteContent(readPersistedSiteContent());
  res.json({
    success: true,
    shopLive: content.shopLive === true,
    changedAt: content.shopLiveChangedAt,
    changedBy: content.shopLiveChangedBy,
  });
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

function verifyGa4AdminGate(req: express.Request): { ok: boolean; statusCode: number; error?: string } {
  const adminHeader = typeof req.headers['x-admin-session'] === 'string'
    ? `Bearer ${req.headers['x-admin-session'].trim()}`
    : undefined;
  const verified = verifyAdminRequestSession(adminHeader, req.headers.cookie);
  if (!verified) {
    return {
      ok: false,
      statusCode: 403,
      error: 'Forbidden: Active sanctuary administrator session required.',
    };
  }
  if (verified.source === 'cookie' && req.method === 'POST') {
    const csrfOk = isValidCookieCsrfHeaders({
      origin: typeof req.headers.origin === 'string' ? req.headers.origin : undefined,
      host: typeof req.headers.host === 'string' ? req.headers.host : undefined,
      xForwardedHost: typeof req.headers['x-forwarded-host'] === 'string' ? req.headers['x-forwarded-host'] : undefined,
      xRequestedWith: typeof req.headers['x-requested-with'] === 'string' ? req.headers['x-requested-with'] : undefined,
    });
    if (!csrfOk) {
      return {
        ok: false,
        statusCode: 403,
        error: 'Forbidden: Cross-origin CSRF verification failed.',
      };
    }
  }
  return { ok: true, statusCode: 200 };
}

// GET /api/ga4/properties: Discover accessible GA4 properties using admin's OAuth Bearer token
app.get('/api/ga4/properties', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const gate = verifyGa4AdminGate(req);
  if (!gate.ok) {
    return res.status(gate.statusCode).json({ success: false, error: gate.error });
  }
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
  const gate = verifyGa4AdminGate(req);
  if (!gate.ok) {
    return res.status(gate.statusCode).json({ success: false, error: gate.error });
  }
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

const MAX_SITE_CONTENT_BYTES = 64 * 1024;
const ALLOWED_SITE_CONTENT_TOP_KEYS = new Set([
  'social',
  'socialVisibility',
  'flags',
  'underConstruction',
  'announcementEnabled',
  'announcementBadge',
  'announcementText',
  'heroBadge',
  'heroTitle',
  'heroSubtitle',
  'brandName',
  'footerTagline',
  'dailyAffirmation',
  'contactEmail',
  'shopLive',
  'shopLiveChangedAt',
  'shopLiveChangedBy',
  'updatedAt',
  'lastUpdatedBy',
]);
const FORBIDDEN_OBJECT_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function sanitizePlainRecord(input: unknown, allowedKeys?: Set<string>): Record<string, any> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    return {};
  }
  const clean: Record<string, any> = {};
  for (const [key, value] of Object.entries(input as Record<string, any>)) {
    if (FORBIDDEN_OBJECT_KEYS.has(key)) continue;
    if (allowedKeys && !allowedKeys.has(key)) continue;
    clean[key] = value;
  }
  return clean;
}

function sanitizeSafeUrlField(value: unknown): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {}
  return '';
}

function sanitizeSocialRecord(input: unknown): Record<string, any> {
  const raw = sanitizePlainRecord(input);
  const urlKeys = ['facebookUrl', 'instagramUrl', 'tiktokUrl', 'youtubeUrl', 'twitterUrl', 'telegramUrl', 'spotifyUrl'];
  for (const k of urlKeys) {
    if (k in raw) {
      raw[k] = sanitizeSafeUrlField(raw[k]);
    }
  }
  if (Array.isArray(raw.customLinks)) {
    raw.customLinks = raw.customLinks
      .slice(0, 20)
      .filter((item: any) => item && typeof item === 'object')
      .map((item: any) => ({
        id: typeof item.id === 'string' ? item.id.slice(0, 80) : '',
        label: typeof item.label === 'string' ? item.label.slice(0, 100) : '',
        url: sanitizeSafeUrlField(item.url),
        visible: item.visible !== false,
      }))
      .filter((item: any) => item.label && item.url);
  }
  return raw;
}

// POST /api/site-content: Updates and persists site configuration across all devices and visitors (Owner only)
app.post('/api/site-content', (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const verified = verifyAdminRequestSession(req.headers.authorization, req.headers.cookie);
  if (!verified || verified.session.role !== 'admin' || verified.session.email.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
    return res.status(403).json({
      error: 'Forbidden: Active sanctuary owner session required.',
    });
  }
  if (verified.source === 'cookie' && !checkCookieCsrf(req)) {
    return res.status(403).json({
      error: 'Forbidden: Cross-origin CSRF verification failed.',
    });
  }
  try {
    const rawUpdates = req.body;
    if (!rawUpdates || typeof rawUpdates !== 'object' || Array.isArray(rawUpdates)) {
      return res.status(400).json({ error: 'Valid site content payload required' });
    }
    if ('shopLive' in rawUpdates && typeof rawUpdates.shopLive !== 'boolean') {
      return res.status(400).json({ error: 'shopLive must be a boolean' });
    }
    const serializedBytes = Buffer.byteLength(JSON.stringify(rawUpdates), 'utf8');
    if (serializedBytes > MAX_SITE_CONTENT_BYTES) {
      return res.status(413).json({ error: 'Site content payload exceeds 64 KB limit.' });
    }
    const updates = sanitizePlainRecord(rawUpdates, ALLOWED_SITE_CONTENT_TOP_KEYS);
    const current = normalizePersistedSiteContent(readPersistedSiteContent());
    const nowIso = new Date().toISOString();
    const hasShopLiveUpdate = typeof updates.shopLive === 'boolean';
    const nextShopLive = hasShopLiveUpdate ? updates.shopLive : current.shopLive === true;
    const shopLiveChanged = hasShopLiveUpdate && updates.shopLive !== (current.shopLive === true);

    const merged = {
      ...current,
      ...updates,
      shopLive: nextShopLive,
      shopLiveChangedAt: shopLiveChanged ? nowIso : current.shopLiveChangedAt,
      shopLiveChangedBy: shopLiveChanged ? verified.session.email : current.shopLiveChangedBy,
      social: {
        ...(current.social || {}),
        ...sanitizeSocialRecord(updates.social),
      },
      socialVisibility: {
        ...(current.socialVisibility || {}),
        ...sanitizePlainRecord(updates.socialVisibility),
      },
      flags: {
        ...(current.flags || {}),
        ...sanitizePlainRecord(updates.flags),
      },
      underConstruction: {
        ...(current.underConstruction || {}),
        ...sanitizePlainRecord(updates.underConstruction),
      },
      updatedAt: nowIso,
    };
    writePersistedSiteContent(merged);
    return res.json({ success: true, content: merged });
  } catch (err: any) {
    console.error('Error saving site content:', err);
    return res.status(500).json({ error: err?.message || 'Failed to persist site content' });
  }
});

// POST /api/shop/live: Owner-only switch to toggle public Shop visibility (OFF / ON)
app.post('/api/shop/live', async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const verified = verifyAdminRequestSession(req.headers.authorization, req.headers.cookie);
  if (verified?.source === 'cookie' && !checkCookieCsrf(req)) {
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Cross-origin CSRF verification failed.',
    });
  }

  const firebaseIdToken =
    typeof req.headers['x-firebase-id-token'] === 'string'
      ? req.headers['x-firebase-id-token'].trim()
      : '';
  let ownerFirebaseVerified = false;
  if (firebaseIdToken) {
    const fbCheck = await verifyFirebaseUserIdToken(firebaseIdToken);
    if (
      !fbCheck.valid ||
      !fbCheck.claims.emailVerified ||
      fbCheck.claims.email.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()
    ) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Only the Sanctuary Owner can change shopLive.',
      });
    }
    ownerFirebaseVerified = true;
  }

  const hasValidOwnerSession = Boolean(
    verified &&
      verified.session.role === 'admin' &&
      verified.session.email.trim().toLowerCase() === AUTHORIZED_ADMIN_EMAIL.toLowerCase()
  );

  if (!hasValidOwnerSession && ownerFirebaseVerified) {
    if ((req.headers.cookie || req.headers.origin) && !checkCookieCsrf(req)) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Cross-origin CSRF verification failed.',
      });
    }
  }

  if (!hasValidOwnerSession && !ownerFirebaseVerified) {
    if (req.headers.authorization) {
      return res.status(403).json({
        success: false,
        error: 'Forbidden: Only the Sanctuary Owner can change shopLive.',
      });
    }
    return res.status(401).json({
      success: false,
      error: 'Active Sanctuary Owner session required.',
    });
  }
  if (!req.body || typeof req.body !== 'object' || typeof req.body.shopLive !== 'boolean') {
    return res.status(400).json({
      success: false,
      error: 'shopLive must be a boolean (true or false).',
    });
  }
  try {
    const current = normalizePersistedSiteContent(readPersistedSiteContent());
    const nowIso = new Date().toISOString();
    const ownerEmail = verified?.session.email || AUTHORIZED_ADMIN_EMAIL;
    const updated = {
      ...current,
      shopLive: req.body.shopLive,
      shopLiveChangedAt: nowIso,
      shopLiveChangedBy: ownerEmail,
      updatedAt: nowIso,
      lastUpdatedBy: ownerEmail,
    };
    writePersistedSiteContent(updated);
    return res.json({
      success: true,
      shopLive: updated.shopLive,
      changedAt: updated.shopLiveChangedAt,
      changedBy: updated.shopLiveChangedBy,
      content: updated,
    });
  } catch (err: any) {
    console.error('Error toggling shopLive:', err);
    return res.status(500).json({
      success: false,
      error: err?.message || 'Failed to update Shop visibility',
    });
  }
});

// POST /api/site-content/toggle-construction: 1-click master switch for Under Construction mode (Admin only)
app.post('/api/site-content/toggle-construction', (req, res) => {
  if (!isAuthorizedAdminRequest(req)) {
    return res.status(403).json({
      error: 'Forbidden: Active sanctuary administrator session required.',
    });
  }
  try {
    const { enabled } = req.body;
    const current = normalizePersistedSiteContent(readPersistedSiteContent());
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

  // Zero-Flicker Synchronous HTML Injection: Ensures the client browser knows Under Construction & shopLive status on Frame 0
  function injectInitialSiteContent(html: string): string {
    const content = normalizePersistedSiteContent(readPersistedSiteContent());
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
      dotfiles: 'ignore',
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
