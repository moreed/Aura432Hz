import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import routesConfig from '../src/config/routes.json' with { type: 'json' };
import worker from '../cloudflare/site-worker.js';
import proxyWorker from '../cloudflare/worker.js';
import { generateEdgeTotpCode } from '../cloudflare/edge-admin-auth.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '..');
const distDir = path.resolve(rootDir, 'dist');
const LIVE_BASE = process.env.VERIFY_BASE_URL || 'http://localhost:3000';

let passed = 0;
let failed = 0;

async function test(name, fn) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err) {
    failed++;
    console.error(`  FAIL  ${name}`);
    console.error(`        ${err?.message || err}`);
  }
}

function createDiskAssetsEnv() {
  return {
    ASSETS: {
      async fetch(input) {
        const req = input instanceof Request ? input : new Request(input);
        const url = new URL(req.url);
        let relPath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
        if (!relPath) relPath = 'index.html';
        const fullPath = path.resolve(distDir, relPath);
        if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
          return new Response('Not Found', { status: 404 });
        }
        const buf = fs.readFileSync(fullPath);
        const ext = path.extname(fullPath).toLowerCase();
        const mime =
          ext === '.html'
            ? 'text/html; charset=utf-8'
            : ext === '.js'
            ? 'application/javascript; charset=utf-8'
            : ext === '.css'
            ? 'text/css; charset=utf-8'
            : ext === '.svg'
            ? 'image/svg+xml'
            : ext === '.xml'
            ? 'application/xml'
            : ext === '.json'
            ? 'application/json'
            : 'application/octet-stream';
        return new Response(buf, { status: 200, headers: { 'Content-Type': mime } });
      },
    },
  };
}

function toBase64Url(input) {
  const bytes = typeof input === 'string' ? new TextEncoder().encode(input) : new Uint8Array(input);
  return Buffer.from(bytes)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

const TEST_FIREBASE_PROJECT_ID = JSON.parse(
  fs.readFileSync(path.resolve(rootDir, 'firebase-applet-config.json'), 'utf-8')
).projectId;

let testFirebaseRsaState = null;

async function ensureTestFirebaseJwks() {
  if (testFirebaseRsaState) return testFirebaseRsaState;
  const kid = 'aura-verify-test-kid-1';
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'RSASSA-PKCS1-v1_5',
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: 'SHA-256',
    },
    true,
    ['sign', 'verify']
  );
  const publicJwk = await crypto.subtle.exportKey('jwk', keyPair.publicKey);
  const jwksPayload = {
    keys: [{ ...publicJwk, kid, kty: 'RSA', alg: 'RS256', use: 'sig' }],
  };

  async function signToken({ email, emailVerified = true, sub = 'test-google-uid', expOffsetSec = 3600 } = {}) {
    const nowSec = Math.floor(Date.now() / 1000);
    const header = { alg: 'RS256', typ: 'JWT', kid };
    const payload = {
      aud: TEST_FIREBASE_PROJECT_ID,
      iss: `https://securetoken.google.com/${TEST_FIREBASE_PROJECT_ID}`,
      sub,
      email,
      email_verified: emailVerified,
      iat: nowSec - 10,
      auth_time: nowSec - 10,
      exp: nowSec + expOffsetSec,
    };
    const signingInput = `${toBase64Url(JSON.stringify(header))}.${toBase64Url(JSON.stringify(payload))}`;
    const sigBuf = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      keyPair.privateKey,
      new TextEncoder().encode(signingInput)
    );
    return `${signingInput}.${toBase64Url(sigBuf)}`;
  }

  testFirebaseRsaState = { jwksPayload, signToken };
  return testFirebaseRsaState;
}

async function withStubbedFirebaseJwks(fn) {
  const state = await ensureTestFirebaseJwks();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const urlStr = typeof input === 'string' ? input : input?.url || '';
    if (urlStr.includes('googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')) {
      return new Response(JSON.stringify(state.jwksPayload), {
        status: 200,
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=3600' },
      });
    }
    return originalFetch(input, init);
  };
  try {
    return await fn(state);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

console.log('\n[1/3] Verifying built dist/ artifacts, SEO metadata, icon.svg, and _headers...');

await test('All 8 canonical public routes + admin + 404.html exist in dist with accurate initial metadata', async () => {
  for (const [key, route] of Object.entries(routesConfig.routes)) {
    const filePath = path.resolve(distDir, route.distFile);
    assert.ok(fs.existsSync(filePath), `Missing built file: ${route.distFile}`);
    const html = fs.readFileSync(filePath, 'utf-8');
    const escapedTitle = route.title.replace(/&/g, '&amp;');
    assert.ok(
      html.includes(`<title>${escapedTitle}</title>`),
      `Route ${key} (${route.distFile}) title mismatch`
    );
    if (route.indexable) {
      const expectedCanonical = `${routesConfig.baseUrl}${route.path === '/' ? '/' : route.path}`;
      assert.ok(
        html.includes(`<link rel="canonical" href="${expectedCanonical}" />`),
        `Route ${key} missing canonical ${expectedCanonical}`
      );
      assert.ok(
        html.includes(`<meta property="og:url" content="${expectedCanonical}" />`),
        `Route ${key} missing og:url ${expectedCanonical}`
      );
    } else {
      assert.ok(
        html.includes('<meta name="robots" content="noindex, nofollow" />'),
        `Non-indexable route ${key} must have noindex`
      );
      assert.ok(
        !html.includes('<link rel="canonical"'),
        `Non-indexable route ${key} must not have canonical tag`
      );
    }
  }

  const fourOhFourPath = path.resolve(distDir, '404.html');
  assert.ok(fs.existsSync(fourOhFourPath), 'Missing dist/404.html');
  const html404 = fs.readFileSync(fourOhFourPath, 'utf-8');
  assert.ok(html404.includes(`<title>${routesConfig.notFound.title}</title>`), '404 title mismatch');
  assert.ok(html404.includes('<meta name="robots" content="noindex, nofollow" />'), '404 missing noindex');
  assert.ok(!html404.includes('<link rel="canonical"'), '404 must not emit homepage canonical');
  assert.ok(html404.includes('window.__AURA_HTTP_STATUS__ = 404;'), '404 missing status marker');
});

await test('public/icon.svg is valid SVG and compressed below 40 KB (down from 183.5 KB)', async () => {
  const iconPath = path.resolve(rootDir, 'public/icon.svg');
  const raw = fs.readFileSync(iconPath, 'utf-8');
  const bytes = Buffer.byteLength(raw, 'utf-8');
  assert.ok(raw.includes('<svg') && raw.includes('viewBox="0 0 512 512"'), 'Invalid SVG root');
  assert.ok(bytes < 40 * 1024, `icon.svg still too large: ${bytes} bytes`);
});

await test('public/_headers has no overlapping /*.js or /*.css rules duplicating /assets/*', async () => {
  const headersRaw = fs.readFileSync(path.resolve(rootDir, 'public/_headers'), 'utf-8');
  assert.ok(!/^\/\*\.js$/m.test(headersRaw), 'Found overlapping /*.js rule in _headers');
  assert.ok(!/^\/\*\.css$/m.test(headersRaw), 'Found overlapping /*.css rule in _headers');
  assert.ok(headersRaw.includes('/assets/*'), 'Missing /assets/* rule');
  assert.ok(headersRaw.includes('/icon.svg'), 'Missing /icon.svg cache rule');
});

await test('dist/index.html does not preload vendor-firebase on initial load and uses single Google tag G-D8TKJBBET7 with Consent Mode v2', async () => {
  const html = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf-8');
  assert.ok(!/modulepreload[^>]+vendor-firebase/i.test(html), 'vendor-firebase should not be preloaded on initial load');
  assert.ok(html.includes("gtag('consent', 'default'"), 'Missing Google Consent Mode v2 default');
  assert.ok(
    /<head>\s*<script async src="https:\/\/www\.googletagmanager\.com\/gtm\.js\?id=G-D8TKJBBET7"><\/script>/i.test(html),
    'Google tag G-D8TKJBBET7 must appear immediately after <head>'
  );
  const tagMatches = html.match(/googletagmanager\.com\/(?:gtm|gtag)\.js/gi) || [];
  assert.equal(tagMatches.length, 1, 'Expected exactly one Google tag per page');
});

await test('public/sitemap.xml matches routes.json 1:1 with unslashed canonical paths', async () => {
  const sitemapRaw = fs.readFileSync(path.resolve(rootDir, 'public/sitemap.xml'), 'utf-8');
  const locs = [...sitemapRaw.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  const expectedLocs = Object.values(routesConfig.routes)
    .filter((r) => r.indexable)
    .map((r) => `${routesConfig.baseUrl}${r.path === '/' ? '/' : r.path}`);

  assert.deepEqual(locs, expectedLocs, 'sitemap.xml <loc> list must match indexable canonical routes');
  for (const loc of locs) {
    if (loc !== `${routesConfig.baseUrl}/`) {
      assert.ok(!loc.endsWith('/'), `Internal sitemap URL must not have trailing slash: ${loc}`);
    }
  }
});

await test('src/App.tsx uses semantic unslashed <a href> links for all routes with no trailing-slashed internal hrefs', async () => {
  const appSource = fs.readFileSync(path.resolve(rootDir, 'src/App.tsx'), 'utf-8');
  for (const key of Object.keys(routesConfig.routes)) {
    assert.ok(
      appSource.includes(`getCanonicalTabPath('${key}')`),
      `src/App.tsx missing semantic canonical link helper for route '${key}'`
    );
  }
  const trailingInternalHref = /href=["']\/[a-z0-9_-]+\/["']/i;
  assert.ok(
    !trailingInternalHref.test(appSource),
    'Found a trailing-slashed internal href in src/App.tsx'
  );
});

console.log('\n[2/3] Verifying Cloudflare Worker edge entrypoint (cloudflare/site-worker.js)...');
const mockEnv = createDiskAssetsEnv();

await test('Worker performs single-hop HTTP + www + trailing-slash redirect preserving query', async () => {
  const res = await worker.fetch(
    new Request('http://www.aura432hz.com/mixer/?preset=rain&v=2', { method: 'GET' }),
    mockEnv
  );
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('Location'), 'https://aura432hz.com/mixer?preset=rain&v=2');
});

await test('Worker redirects HTTP apex -> HTTPS apex preserving path and query', async () => {
  const res = await worker.fetch(
    new Request('http://aura432hz.com/breath?mode=478', { method: 'GET' }),
    mockEnv
  );
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('Location'), 'https://aura432hz.com/breath?mode=478');
});

await test('Worker redirects all internal trailing-slash & duplicate-slash paths -> 301 unslashed preserving query', async () => {
  const internalPaths = Object.values(routesConfig.routes)
    .map((r) => r.path)
    .filter((p) => p !== '/');

  for (const canonicalPath of internalPaths) {
    const slashRes = await worker.fetch(
      new Request(`https://aura432hz.com${canonicalPath}/?src=nav&v=1`, { method: 'GET' }),
      mockEnv
    );
    assert.equal(slashRes.status, 301, `Expected 301 on ${canonicalPath}/`);
    assert.equal(
      slashRes.headers.get('Location'),
      `https://aura432hz.com${canonicalPath}?src=nav&v=1`,
      `Wrong redirect target for ${canonicalPath}/`
    );

    const headRes = await worker.fetch(
      new Request(`https://aura432hz.com${canonicalPath}/`, { method: 'HEAD' }),
      mockEnv
    );
    assert.equal(headRes.status, 301, `Expected 301 on HEAD ${canonicalPath}/`);
    assert.equal(headRes.headers.get('Location'), `https://aura432hz.com${canonicalPath}`);
  }

  const doubleSlashRes = await worker.fetch(
    new Request('https://aura432hz.com//mixer/?q=432', { method: 'GET' }),
    mockEnv
  );
  assert.equal(doubleSlashRes.status, 301);
  assert.equal(doubleSlashRes.headers.get('Location'), 'https://aura432hz.com/mixer?q=432');
});

await test('Legacy proxy worker (cloudflare/worker.js) enforces single-hop HTTPS + apex + unslashed 301 redirects', async () => {
  const res1 = await proxyWorker.fetch(
    new Request('https://aura432hz.com/mixer/?preset=rain', { method: 'GET' })
  );
  assert.equal(res1.status, 301);
  assert.equal(res1.headers.get('Location'), 'https://aura432hz.com/mixer?preset=rain');

  const res2 = await proxyWorker.fetch(
    new Request('http://www.aura432hz.com/breath/?mode=box', { method: 'GET' })
  );
  assert.equal(res2.status, 301);
  assert.equal(res2.headers.get('Location'), 'https://aura432hz.com/breath?mode=box');

  const res3 = await proxyWorker.fetch(
    new Request('https://www.aura432hz.com/api/usage-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'view_tab' }),
    })
  );
  assert.equal(res3.status, 308);
  assert.equal(res3.headers.get('Location'), 'https://aura432hz.com/api/usage-event');
});

await test('Worker redirects legacy alias /shop?product=bowl -> 301 /gear?product=bowl', async () => {
  const res = await worker.fetch(
    new Request('https://aura432hz.com/shop?product=bowl', { method: 'GET' }),
    mockEnv
  );
  assert.equal(res.status, 301);
  assert.equal(res.headers.get('Location'), 'https://aura432hz.com/gear?product=bowl');
});

await test('Worker uses method-preserving 308 for POST on www/http API route', async () => {
  const res = await worker.fetch(
    new Request('https://www.aura432hz.com/api/usage-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'view_tab' }),
    }),
    mockEnv
  );
  assert.equal(res.status, 308);
  assert.equal(res.headers.get('Location'), 'https://aura432hz.com/api/usage-event');
});

await test('Worker serves all 8 canonical routes with HTTP 200, route metadata, and proper HEAD handling', async () => {
  const publicRoutes = Object.values(routesConfig.routes).filter((r) => r.indexable);
  for (const route of publicRoutes) {
    const url = `https://aura432hz.com${route.path}`;
    const getRes = await worker.fetch(new Request(url, { method: 'GET' }), mockEnv);
    assert.equal(getRes.status, 200, `Expected 200 on GET ${route.path}`);
    assert.equal(getRes.headers.get('Cache-Control'), 'public, max-age=0, must-revalidate');
    const body = await getRes.text();
    const escapedTitle = route.title.replace(/&/g, '&amp;');
    assert.ok(body.includes(`<title>${escapedTitle}</title>`), `Worker GET ${route.path} title mismatch`);

    const headRes = await worker.fetch(new Request(url, { method: 'HEAD' }), mockEnv);
    assert.equal(headRes.status, 200, `Expected 200 on HEAD ${route.path}`);
    assert.equal(await headRes.text(), '', `HEAD ${route.path} should have empty body`);
  }
});

await test('Worker returns genuine HTTP 404 + no-store + noindex for unknown routes (GET & HEAD)', async () => {
  const getRes = await worker.fetch(
    new Request('https://aura432hz.com/nonexistent-sanctuary-page', { method: 'GET' }),
    mockEnv
  );
  assert.equal(getRes.status, 404);
  assert.equal(getRes.headers.get('Cache-Control'), 'no-store');
  assert.equal(getRes.headers.get('X-Robots-Tag'), 'noindex, nofollow');
  const html = await getRes.text();
  assert.ok(html.includes(routesConfig.notFound.title));
  assert.ok(!html.includes('<link rel="canonical"'));

  const headRes = await worker.fetch(
    new Request('https://aura432hz.com/nonexistent-sanctuary-page', { method: 'HEAD' }),
    mockEnv
  );
  assert.equal(headRes.status, 404);
  assert.equal(await headRes.text(), '');
});

await test('Worker validates POST /api/usage-event (200 valid, 400 malformed, 405 GET)', async () => {
  const okRes = await worker.fetch(
    new Request('https://aura432hz.com/api/usage-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'view_tab', feature: 'mixer', frequencyHz: 432 }),
    }),
    mockEnv
  );
  assert.equal(okRes.status, 200);
  assert.equal(okRes.headers.get('Cache-Control'), 'no-store');
  const okJson = await okRes.json();
  assert.equal(okJson.ok, true);

  const badRes = await worker.fetch(
    new Request('https://aura432hz.com/api/usage-event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ feature: 'missing_action' }),
    }),
    mockEnv
  );
  assert.equal(badRes.status, 400);

  const methodRes = await worker.fetch(
    new Request('https://aura432hz.com/api/usage-event', { method: 'GET' }),
    mockEnv
  );
  assert.equal(methodRes.status, 405);
  assert.ok((methodRes.headers.get('Allow') || '').includes('POST'));
});

await test('Worker enforces Google-Auth-only /api/admin/auth/* (status hides email, login/setup 403, firebase-login verified session & logout)', async () => {
  await withStubbedFirebaseJwks(async ({ signToken }) => {
    const envGoogle = {
      ...mockEnv,
      ADMIN_SESSION_SECRET: 'test-google-admin-session-secret-432',
    };

    const statusRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/status', { method: 'GET' }),
      envGoogle
    );
    assert.equal(statusRes.status, 200);
    assert.equal(statusRes.headers.get('Cache-Control'), 'no-store');
    const statusText = await statusRes.text();
    assert.ok(!/moreed/i.test(statusText), '/api/admin/auth/status must not leak admin name or email');
    const statusJson = JSON.parse(statusText);
    assert.equal(statusJson.success, true);
    assert.equal(statusJson.mode, 'google');
    assert.equal(statusJson.adminEmail, undefined);
    assert.equal(statusJson.googleOwnerAuthAvailable, true);

    // Password login and first-run setup are strictly disabled (403)
    const disabledLogin = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10' },
        body: JSON.stringify({ email: 'admin@example.com', password: 'any-password' }),
      }),
      envGoogle
    );
    assert.equal(disabledLogin.status, 403);

    const disabledSetup = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.10' },
        body: JSON.stringify({ password: 'new-password-123' }),
      }),
      envGoogle
    );
    assert.equal(disabledSetup.status, 403);

    // Forged Firebase token rejected with 401
    const badFbRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.11' },
        body: JSON.stringify({ idToken: 'invalid.jwt.token' }),
      }),
      envGoogle
    );
    assert.equal(badFbRes.status, 401);

    // Unauthorized Google account rejected with 403 and zero admin email leak
    const unauthToken = await signToken({ email: 'visitor@example.com', emailVerified: true });
    const unauthFbRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.12' },
        body: JSON.stringify({ idToken: unauthToken }),
      }),
      envGoogle
    );
    assert.equal(unauthFbRes.status, 403);
    const unauthText = await unauthFbRes.text();
    assert.ok(!/moreed/i.test(unauthText), '403 unauthorized error must never leak admin email');

    // Verified authorized Google Firebase ID token issues signed Bearer session
    const adminToken = await signToken({ email: 'moreed.raouf@gmail.com', emailVerified: true });
    const okLogin = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.13' },
        body: JSON.stringify({ idToken: adminToken }),
      }),
      envGoogle
    );
    assert.equal(okLogin.status, 200);
    const loginJson = await okLogin.json();
    assert.equal(loginJson.success, true);
    assert.ok(loginJson.session?.token);

    // Session endpoint accepts signed token
    const sessRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/session', {
        method: 'GET',
        headers: { Authorization: `Bearer ${loginJson.session.token}` },
      }),
      envGoogle
    );
    assert.equal(sessRes.status, 200);
    assert.equal((await sessRes.json()).authenticated, true);

    // Logout revokes token
    const logoutRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${loginJson.session.token}` },
      }),
      envGoogle
    );
    assert.equal(logoutRes.status, 200);

    const afterLogoutRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/session', {
        method: 'GET',
        headers: { Authorization: `Bearer ${loginJson.session.token}` },
      }),
      envGoogle
    );
    assert.equal(afterLogoutRes.status, 200);
    const afterLogoutJson = await afterLogoutRes.json();
    assert.equal(afterLogoutJson.authenticated, false);
    assert.equal(afterLogoutJson.user, null);
  });
});

await test('Worker returns JSON 404 (not HTML) on unknown /api/* and text 404 on missing assets', async () => {
  const apiRes = await worker.fetch(new Request('https://aura432hz.com/api/nonexistent'), mockEnv);
  assert.equal(apiRes.status, 404);
  assert.ok((apiRes.headers.get('Content-Type') || '').includes('application/json'));
  assert.equal(apiRes.headers.get('Cache-Control'), 'no-store');

  const assetRes = await worker.fetch(new Request('https://aura432hz.com/assets/missing-123.js'), mockEnv);
  assert.equal(assetRes.status, 404);
  assert.ok((assetRes.headers.get('Content-Type') || '').includes('text/plain'));
});

console.log(`\n[3/3] Verifying live Express server at ${LIVE_BASE}...`);

await test('Live server returns 200 + route-specific <title> & canonical on all 8 public routes (GET & HEAD)', async () => {
  const publicRoutes = Object.values(routesConfig.routes).filter((r) => r.indexable);
  for (const route of publicRoutes) {
    const res = await fetch(`${LIVE_BASE}${route.path}`, { redirect: 'manual' });
    assert.equal(res.status, 200, `Live GET ${route.path} returned ${res.status}`);
    const html = await res.text();
    const escapedTitle = route.title.replace(/&/g, '&amp;');
    assert.ok(html.includes(`<title>${escapedTitle}</title>`), `Live GET ${route.path} title mismatch`);
    const expectedCanonical = `${routesConfig.baseUrl}${route.path === '/' ? '/' : route.path}`;
    assert.ok(
      html.includes(`<link rel="canonical" href="${expectedCanonical}" />`),
      `Live GET ${route.path} canonical mismatch`
    );

    const headRes = await fetch(`${LIVE_BASE}${route.path}`, { method: 'HEAD', redirect: 'manual' });
    assert.equal(headRes.status, 200, `Live HEAD ${route.path} returned ${headRes.status}`);
  }
});

await test('Live server performs 301 canonical redirects for all trailing-slash routes, double slashes, and aliases', async () => {
  const internalPaths = Object.values(routesConfig.routes)
    .map((r) => r.path)
    .filter((p) => p !== '/');

  for (const canonicalPath of internalPaths) {
    const res = await fetch(`${LIVE_BASE}${canonicalPath}/?x=1`, { redirect: 'manual' });
    assert.equal(res.status, 301, `Live ${canonicalPath}/ returned ${res.status}`);
    assert.equal(res.headers.get('location'), `${canonicalPath}?x=1`);

    const headRes = await fetch(`${LIVE_BASE}${canonicalPath}/`, { method: 'HEAD', redirect: 'manual' });
    assert.equal(headRes.status, 301, `Live HEAD ${canonicalPath}/ returned ${headRes.status}`);
    assert.equal(headRes.headers.get('location'), canonicalPath);
  }

  const rDouble = await fetch(`${LIVE_BASE}//mixer/?x=1`, { redirect: 'manual' });
  assert.equal(rDouble.status, 301);
  assert.equal(rDouble.headers.get('location'), '/mixer?x=1');

  const r2 = await fetch(`${LIVE_BASE}/shop?product=bowl`, { redirect: 'manual' });
  assert.equal(r2.status, 301);
  assert.equal(r2.headers.get('location'), '/gear?product=bowl');
});

await test('Live server returns genuine HTTP 404 + noindex + no-store on unknown route', async () => {
  const res = await fetch(`${LIVE_BASE}/definitely-does-not-exist`, { redirect: 'manual' });
  assert.equal(res.status, 404);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.equal(res.headers.get('x-robots-tag'), 'noindex, nofollow');
  const html = await res.text();
  assert.ok(html.includes(routesConfig.notFound.title));
  assert.ok(!html.includes('<link rel="canonical"'));
});

await test('Live server /api/usage-event accepts valid POST, rejects bad payload (400), rejects GET (405)', async () => {
  const ok = await fetch(`${LIVE_BASE}/api/usage-event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'view_tab', feature: 'breath', frequencyHz: 432 }),
  });
  assert.equal(ok.status, 200);
  assert.equal(ok.headers.get('cache-control'), 'no-store');
  assert.equal((await ok.json()).ok, true);

  const bad = await fetch(`${LIVE_BASE}/api/usage-event`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ feature: 'no_action' }),
  });
  assert.equal(bad.status, 400);

  const wrongMethod = await fetch(`${LIVE_BASE}/api/usage-event`, { method: 'GET' });
  assert.equal(wrongMethod.status, 405);
  assert.ok((wrongMethod.headers.get('allow') || '').includes('POST'));
});

console.log('\n[4/4] Verifying Round 2 repairs (CLS stability, /api/site-content, zero cold Firebase, Auth & Rules)...');

await test('Workstream A: Floating bottom audio player bar is strictly preserved and CLS reservations exist', async () => {
  const barSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/GlobalBottomPlayerBar.tsx'), 'utf-8');
  assert.ok(
    barSrc.includes('fixed bottom-0 left-0 right-0 z-50'),
    'GlobalBottomPlayerBar must remain fixed floating at bottom of viewport'
  );
  assert.ok(
    barSrc.includes('min-h-[60px]') && barSrc.includes('sm:min-h-[68px]'),
    'GlobalBottomPlayerBar should reserve stable minimum height'
  );

  const appSrc = fs.readFileSync(path.resolve(rootDir, 'src/App.tsx'), 'utf-8');
  assert.ok(
    !/fallback=\{null\}[\s\S]{0,120}<NatureMixer/.test(appSrc),
    'NatureMixer route view must not use 0px fallback={null}'
  );
  assert.ok(appSrc.includes('min-h-[82dvh]'), 'Lazy route fallbacks must reserve full-viewport min-height');
  assert.ok(appSrc.includes('min-h-[calc(100dvh-140px)]'), '<main> must reserve viewport height');
  assert.ok(appSrc.includes('{isLoginModalOpen &&'), 'LoginModal must be conditionally mounted when open');
  assert.ok(appSrc.includes('{isAdminLoginModalOpen &&'), 'AdminLoginModal must be conditionally mounted when open');
  const signupSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/SignupForm.tsx'), 'utf-8');
  assert.ok(
    appSrc.includes('id="sanctuary-newsletter"') &&
      appSrc.includes('<SignupForm />') &&
      !appSrc.includes('https://zgnp-zngp.maillist-manage.com/ua/Optin') &&
      !appSrc.includes('MonthlyNewsletterModal') &&
      signupSrc.includes('https://zgnp-zngp.maillist-manage.com/weboptin.zc'),
    'Shared Zoho SignupForm block must replace MonthlyNewsletterModal and iframe'
  );
});

await test('Workstream B: Worker serves /api/site-content (GET 200, HEAD 200, 304 ETag, 403 unauth, 501 no KV, KV read/write, 413 oversized)', async () => {
  // 1. GET returns 200 JSON with ETag & Cache-Control
  const getRes = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', { method: 'GET' }),
    mockEnv
  );
  assert.equal(getRes.status, 200);
  assert.ok((getRes.headers.get('Content-Type') || '').includes('application/json'));
  const etag = getRes.headers.get('ETag');
  assert.ok(etag, 'GET /api/site-content must include ETag');
  assert.ok((getRes.headers.get('Cache-Control') || '').includes('max-age=60'));
  const getJson = await getRes.json();
  assert.equal(getJson.success, true);
  assert.ok(getJson.content && typeof getJson.content === 'object');

  // 2. HEAD returns 200 with empty body
  const headRes = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', { method: 'HEAD' }),
    mockEnv
  );
  assert.equal(headRes.status, 200);
  assert.equal(await headRes.text(), '');

  // 3. Conditional If-None-Match returns 304
  const notModRes = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'GET',
      headers: { 'If-None-Match': etag },
    }),
    mockEnv
  );
  assert.equal(notModRes.status, 304);

  // 4. Unauthenticated POST returns 403
  const unauthPost = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ heroTitle: 'Injected' }),
    }),
    mockEnv
  );
  assert.equal(unauthPost.status, 403);

  // Obtain valid edge admin token via Google Auth firebase-login
  const envWithPass = { ...mockEnv, ADMIN_SESSION_SECRET: 'edge-site-content-session-432' };
  const session = await withStubbedFirebaseJwks(async ({ signToken }) => {
    const adminToken = await signToken({ email: 'moreed.raouf@gmail.com', emailVerified: true });
    const loginRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.50' },
        body: JSON.stringify({ idToken: adminToken }),
      }),
      envWithPass
    );
    assert.equal(loginRes.status, 200);
    return (await loginRes.json()).session;
  });

  // 5. Authenticated POST without KV bound returns explicit 501 (not a fake 200)
  const noKvPost = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ heroTitle: 'Needs KV' }),
    }),
    envWithPass
  );
  assert.equal(noKvPost.status, 501);

  // 6. Authenticated POST with mock KV persists and subsequent GET reflects update
  const kvStore = new Map();
  const envWithKv = {
    ...envWithPass,
    SITE_CONTENT_KV: {
      async get(key, type) {
        if (!kvStore.has(key)) return null;
        const val = kvStore.get(key);
        return type === 'json' ? JSON.parse(val) : val;
      },
      async put(key, val) {
        kvStore.set(key, val);
      },
    },
  };

  const kvPost = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ heroSubtitle: 'KV Verified Sanctuary 432Hz' }),
    }),
    envWithKv
  );
  assert.equal(kvPost.status, 200);

  const kvGet = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', { method: 'GET' }),
    envWithKv
  );
  assert.equal(kvGet.status, 200);
  const kvJson = await kvGet.json();
  assert.equal(kvJson.content.heroSubtitle, 'KV Verified Sanctuary 432Hz');

  // 7. Oversized payload (>64KB) rejected with 413
  const bigRes = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ padding: 'x'.repeat(70 * 1024) }),
    }),
    envWithKv
  );
  assert.equal(bigRes.status, 413);

  // 8. Toggle construction requires auth (403 unauth, 200 authed with KV)
  const unauthToggle = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content/toggle-construction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ isUnderConstruction: true }),
    }),
    envWithKv
  );
  assert.equal(unauthToggle.status, 403);

  const authToggle = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content/toggle-construction', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
      body: JSON.stringify({ enabled: true }),
    }),
    envWithKv
  );
  assert.equal(authToggle.status, 200);
  const toggleJson = await authToggle.json();
  assert.equal(toggleJson.content?.underConstruction?.enabled, true);
});

await test('Workstreams C & D: Built cold-loaded route chunks do not statically import vendor-firebase', async () => {
  const assetsDir = path.resolve(distDir, 'assets');
  const assetFiles = fs.readdirSync(assetsDir).filter((f) => f.endsWith('.js'));
  const coldPrefixes = [
    'index-',
    'NatureMixer-',
    'BreathPacer-',
    'MusicalPlayground-',
    'SpiritualShopSection-',
    'BlogSection-',
    'CommunityHub-',
    'ContactSection-',
  ];

  const staticFirebaseImportRe = /(?:^|[\n;])import\s+[^;]*['"]\.\/vendor-firebase[^'"]*['"]/;
  let checkedCount = 0;
  for (const prefix of coldPrefixes) {
    const match = assetFiles.find((f) => f.startsWith(prefix));
    if (!match) continue;
    checkedCount++;
    const code = fs.readFileSync(path.resolve(assetsDir, match), 'utf-8');
    assert.ok(
      !staticFirebaseImportRe.test(code),
      `Cold-loaded chunk ${match} must not statically import vendor-firebase`
    );
  }
  assert.ok(checkedCount >= 6, `Expected to inspect at least 6 cold-loaded chunks, found ${checkedCount}`);

  const contactSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/ContactSection.tsx'), 'utf-8');
  assert.ok(
    !/^\s*import\s+(?!type\b)[^;]+from\s+['"]\.\.\/services\/firebase['"]/m.test(contactSrc),
    'ContactSection.tsx must not statically value-import ../services/firebase'
  );
});

await test('Workstream E (Edge Worker): Google Auth + optional TOTP + replay guard, secret hiding, and IP lockout', async () => {
  await withStubbedFirebaseJwks(async ({ signToken }) => {
    const testTotpSecret = 'JBSWY3DPEHPK3PXP'; // RFC 6238 base32 test secret
    const envWithTotp = {
      ...mockEnv,
      ADMIN_SESSION_SECRET: 'hardened-session-432hz',
      ADMIN_TOTP_SECRET: testTotpSecret,
    };

    // Status reports require2FA: true when ADMIN_TOTP_SECRET is configured
    const stRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/status', { method: 'GET' }),
      envWithTotp
    );
    assert.equal(stRes.status, 200);
    const stJson = await stRes.json();
    assert.equal(stJson.require2FA, true);
    assert.equal(stJson.mode, 'google');

    const adminToken = await signToken({ email: 'moreed.raouf@gmail.com', emailVerified: true });

    // Missing TOTP code rejected with 401
    const missingTotpRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.63' },
        body: JSON.stringify({ idToken: adminToken }),
      }),
      envWithTotp
    );
    assert.equal(missingTotpRes.status, 401);

    // Valid Google ID token + RFC 6238 TOTP succeeds 200
    const validTotp = await generateEdgeTotpCode(testTotpSecret);
    assert.match(validTotp, /^\d{6}$/);
    const okTotpRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.64' },
        body: JSON.stringify({
          idToken: adminToken,
          twoFactorCode: validTotp,
        }),
      }),
      envWithTotp
    );
    assert.equal(okTotpRes.status, 200);
    const { session } = await okTotpRes.json();
    assert.ok(session?.token);

    // Immediate replay of exact same TOTP code rejected with 401
    const replayRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.64' },
        body: JSON.stringify({
          idToken: adminToken,
          twoFactorCode: validTotp,
        }),
      }),
      envWithTotp
    );
    assert.equal(replayRes.status, 401, 'Replayed TOTP code must be rejected with 401');

    // GET /api/admin/auth/security hides totpSecret, otpauthUri, and currentTotp
    const secRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/security', {
        method: 'GET',
        headers: { Authorization: `Bearer ${session.token}` },
      }),
      envWithTotp
    );
    assert.equal(secRes.status, 200);
    const secJson = await secRes.json();
    assert.equal(secJson.security.totpEnabled, true);
    assert.equal(secJson.security.totpSecret, null);
    assert.equal(secJson.security.otpauthUri, null);
    assert.equal(secJson.security.currentTotp, null);

    // Per-IP lockout triggers 429 after 8 failures on firebase-login
    const lockoutIp = '203.0.113.99';
    for (let i = 0; i < 8; i++) {
      const r = await worker.fetch(
        new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': lockoutIp },
          body: JSON.stringify({ idToken: 'bad.jwt.token' }),
        }),
        envWithTotp
      );
      assert.equal(r.status, 401);
    }
    const lockedRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': lockoutIp },
        body: JSON.stringify({ idToken: adminToken, twoFactorCode: validTotp }),
      }),
      envWithTotp
    );
    assert.equal(lockedRes.status, 429);
  });
});

await test('Workstream E (Code & Rules Audit): Email Link, no client admin self-assignment, AES-256-GCM TOTP at rest, hardened firestore.rules', async () => {
  const fbSrc = fs.readFileSync(path.resolve(rootDir, 'src/services/firebase.ts'), 'utf-8');
  assert.ok(fbSrc.includes('sendSignInLinkToEmail'), 'firebase.ts must implement Firebase Email Link');
  assert.ok(fbSrc.includes('signInWithEmailLink'), 'firebase.ts must complete Firebase Email Link');
  assert.ok(fbSrc.includes('window.history.replaceState'), 'firebase.ts must strip oobCode params from URL');
  const memberFnStart = fbSrc.indexOf('export async function signInAsRegisteredMember');
  const memberFnEnd = fbSrc.indexOf('export async function signInAsGuestOneClick');
  assert.ok(memberFnStart !== -1 && memberFnEnd > memberFnStart, 'signInAsRegisteredMember function must exist');
  const memberFnBody = fbSrc.slice(memberFnStart, memberFnEnd);
  assert.ok(
    memberFnBody.includes("role: 'user'") && !memberFnBody.includes("role: 'admin'") && !memberFnBody.includes("? 'admin'"),
    'signInAsRegisteredMember must strictly assign standard user role and never self-assign admin'
  );

  const adminSvcSrc = fs.readFileSync(path.resolve(rootDir, 'src/server/adminAuthService.ts'), 'utf-8');
  assert.ok(adminSvcSrc.includes('aes-256-gcm'), 'Express adminAuthService must encrypt TOTP secrets with AES-256-GCM');
  assert.ok(adminSvcSrc.includes('lastAcceptedTotpStep'), 'Express adminAuthService must enforce monotonic TOTP replay protection');
  assert.ok(adminSvcSrc.includes('totpSecret: null'), 'getAdminSecurityDetails must hide totpSecret after enrollment');
  assert.ok(adminSvcSrc.includes('currentTotp: null'), 'getAdminSecurityDetails must never leak live server-computed currentTotp');

  const rulesSrc = fs.readFileSync(path.resolve(rootDir, 'firestore.rules'), 'utf-8');
  assert.ok(rulesSrc.includes('request.auth.token.email_verified == true'), 'isAdmin() must require email_verified == true');
  assert.ok(rulesSrc.includes('match /{document=**}'), 'firestore.rules must include default-deny catch-all');
  const getRuleBlock = (col) => {
    const m = rulesSrc.match(new RegExp(`match\\s+\\/${col}\\/\\{[^}]+\\}\\s*\\{([^}]*)\\}`));
    assert.ok(m, `Missing firestore.rules match block for ${col}`);
    return m[1];
  };
  assert.ok(!/allow\s+read:\s*if\s+true/.test(getRuleBlock('users')), 'users collection must not allow public read');
  assert.ok(!/allow\s+read,\s*write:\s*if\s+true/.test(getRuleBlock('system_settings')), 'system_settings must not allow public write');
  assert.ok(!/allow\s+read:\s*if\s+true/.test(getRuleBlock('commission_earnings')), 'commission_earnings must be admin-only');
  assert.ok(!/allow\s+read:\s*if\s+true/.test(getRuleBlock('operating_expenses')), 'operating_expenses must be admin-only');
  assert.ok(!/allow\s+read:\s*if\s+true/.test(getRuleBlock('contact_messages')), 'contact_messages must be admin-only read');
  assert.ok(
    !/allow\s+read:\s*if\s+true/.test(getRuleBlock('newsletter_subscribers')) &&
      !/allow\s+(?:create|write):\s*if\s+(?:true|isValidNewsletterSubscriber\(\))/.test(getRuleBlock('newsletter_subscribers')),
    'newsletter_subscribers must be admin-only read with no public write'
  );
});

await test('Live Express server: /api/site-content 200 GET & 403 unauth POST, Google-only admin status/login 403, /api/admin/auth/security 401 unauth, forged firebase-login 401', async () => {
  const scGet = await fetch(`${LIVE_BASE}/api/site-content`);
  assert.equal(scGet.status, 200);
  const scJson = await scGet.json();
  assert.equal(scJson.success, true);
  assert.ok(scJson.content && typeof scJson.content === 'object');

  const scPost = await fetch(`${LIVE_BASE}/api/site-content`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ heroTitle: 'Unauthorized' }),
  });
  assert.equal(scPost.status, 403);
  const scPostText = await scPost.text();
  assert.ok(!/moreed/i.test(scPostText), 'Live 403 error must not leak admin email');

  const statusRes = await fetch(`${LIVE_BASE}/api/admin/auth/status`);
  assert.equal(statusRes.status, 200);
  const statusText = await statusRes.text();
  assert.ok(!/moreed/i.test(statusText), 'Live /api/admin/auth/status must not leak admin email');
  const statusJson = JSON.parse(statusText);
  assert.equal(statusJson.mode, 'google');
  assert.equal(statusJson.adminEmail, undefined);

  const disabledLogin = await fetch(`${LIVE_BASE}/api/admin/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@example.com', password: 'test' }),
  });
  assert.equal(disabledLogin.status, 403);

  const secUnauth = await fetch(`${LIVE_BASE}/api/admin/auth/security`);
  assert.equal(secUnauth.status, 401);

  const badFb = await fetch(`${LIVE_BASE}/api/admin/auth/firebase-login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ idToken: 'forged.jwt.payload' }),
  });
  assert.equal(badFb.status, 401);
});

await test('Auth Repair (Edge Worker): Google Auth HttpOnly Secure cookie session survives refresh, enforces CSRF, never leaks raw token, and revokes on logout', async () => {
  await withStubbedFirebaseJwks(async ({ signToken }) => {
    const kvStore = new Map();
    const envCookie = {
      ...mockEnv,
      ADMIN_SESSION_SECRET: 'cookie-session-test-432hz',
      SITE_CONTENT_KV: {
        async get(key, type) {
          if (!kvStore.has(key)) return null;
          const val = kvStore.get(key);
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          kvStore.set(key, val);
        },
      },
    };

    const adminToken = await signToken({ email: 'moreed.raouf@gmail.com', emailVerified: true });

    // 1. Google Auth firebase-login over HTTPS emits HttpOnly; Secure; SameSite=None; Partitioned cookie + allowlisted credentialed CORS
    const loginRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Origin: 'https://aura432hz.com',
          'CF-Connecting-IP': '203.0.113.120',
        },
        body: JSON.stringify({ idToken: adminToken }),
      }),
      envCookie
    );
    assert.equal(loginRes.status, 200);
    assert.equal(loginRes.headers.get('Access-Control-Allow-Origin'), 'https://aura432hz.com');
    assert.equal(loginRes.headers.get('Access-Control-Allow-Credentials'), 'true');
    assert.equal(loginRes.headers.get('Vary'), 'Origin');

    const setCookie = loginRes.headers.get('Set-Cookie') || '';
  assert.ok(setCookie.startsWith('aura_admin_session='), 'Login must emit aura_admin_session Set-Cookie');
  assert.ok(setCookie.includes('HttpOnly'), 'Cookie must be HttpOnly');
  assert.ok(setCookie.includes('Secure'), 'HTTPS cookie must be Secure');
  assert.ok(setCookie.includes('SameSite=None'), 'HTTPS cookie must use SameSite=None');
  assert.ok(setCookie.includes('Partitioned'), 'HTTPS cookie must be Partitioned');
  const cookiePair = setCookie.split(';')[0];

  // 2. Untrusted origin receives no Access-Control-Allow-Origin header
  const evilCorsRes = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/status', {
      method: 'GET',
      headers: { Origin: 'https://evil-attacker.example' },
    }),
    envCookie
  );
  assert.equal(evilCorsRes.headers.get('Access-Control-Allow-Origin'), null);

  // 3. Simulating page refresh: GET /api/admin/auth/session with Cookie ONLY succeeds and hides raw token
  const sessRes = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/session', {
      method: 'GET',
      headers: { Cookie: cookiePair },
    }),
    envCookie
  );
  assert.equal(sessRes.status, 200);
  const sessJson = await sessRes.json();
  assert.equal(sessJson.authenticated, true);
  assert.equal(sessJson.session.cookieAuthenticated, true);
  assert.equal(sessJson.session.token, '', 'Cookie-restored session must never leak raw HttpOnly token into client JS');

  // 4. GET /api/admin/auth/security works via HttpOnly cookie alone
  const secRes = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/security', {
      method: 'GET',
      headers: { Cookie: cookiePair },
    }),
    envCookie
  );
  assert.equal(secRes.status, 200);

  // 5. Cross-origin CSRF POST with valid cookie is rejected with 403
  const csrfEvilOrigin = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        Origin: 'https://evil-attacker.example',
      },
      body: JSON.stringify({ heroTitle: 'CSRF Attempt' }),
    }),
    envCookie
  );
  assert.equal(csrfEvilOrigin.status, 403);

  // 6. Plain form-style POST with cookie and neither Origin nor X-Requested-With is rejected with 403
  const csrfNoHeader = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
      },
      body: JSON.stringify({ heroTitle: 'No CSRF Proof' }),
    }),
    envCookie
  );
  assert.equal(csrfNoHeader.status, 403);

  // 7. Legitimate same-origin cookie POST with X-Requested-With succeeds 200
  const legitCookiePost = await worker.fetch(
    new Request('https://aura432hz.com/api/site-content', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookiePair,
        'X-Requested-With': 'XMLHttpRequest',
      },
      body: JSON.stringify({ heroSubtitle: 'Cookie Auth Verified' }),
    }),
    envCookie
  );
  assert.equal(legitCookiePost.status, 200);

  // 8. Cross-origin logout CSRF is rejected with 403
  const evilLogout = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/logout', {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        Origin: 'https://evil-attacker.example',
      },
    }),
    envCookie
  );
  assert.equal(evilLogout.status, 403);

  // 9. Legitimate cookie logout clears cookie (Max-Age=0) and revokes token
  const okLogout = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/logout', {
      method: 'POST',
      headers: {
        Cookie: cookiePair,
        'X-Requested-With': 'XMLHttpRequest',
      },
    }),
    envCookie
  );
  assert.equal(okLogout.status, 200);
  const clearCookie = okLogout.headers.get('Set-Cookie') || '';
  assert.ok(clearCookie.includes('Max-Age=0'), 'Logout must clear aura_admin_session cookie with Max-Age=0');

  const postLogoutSess = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/session', {
      method: 'GET',
      headers: { Cookie: cookiePair },
    }),
    envCookie
  );
  assert.equal(postLogoutSess.status, 200, 'Revoked cookie token must return 200 with authenticated: false');
  const postLogoutJson = await postLogoutSess.json();
  assert.equal(postLogoutJson.authenticated, false);
  assert.equal(postLogoutJson.user, null);
  });
});

await test('Auth Repair (Client Code Integrity): IndexedDB Firebase rehydration, popup-only Google sign-in, cross-tab Email Link TTL, strict admin role gating, and Google-only admin UI with zero moreed references', async () => {
  const sessionAuthSrc = fs.readFileSync(path.resolve(rootDir, 'src/services/sessionAuth.ts'), 'utf-8');
  assert.ok(sessionAuthSrc.includes('restoreAdminSessionFromServer'), 'sessionAuth.ts must restore HttpOnly admin sessions');
  assert.ok(sessionAuthSrc.includes('aura_fb_session_hint'), 'sessionAuth.ts must check Firebase session hint');
  assert.ok(sessionAuthSrc.includes('firebaseLocalStorageDb'), 'sessionAuth.ts must detect Firebase v12 IndexedDB sessions');

  const fbSrc = fs.readFileSync(path.resolve(rootDir, 'src/services/firebase.ts'), 'utf-8');
  assert.ok(!fbSrc.includes('signInWithRedirect'), 'firebase.ts must not call signInWithRedirect');
  assert.ok(!fbSrc.includes('getRedirectResult'), 'firebase.ts must not call getRedirectResult');
  assert.ok(fbSrc.includes('auth/popup-blocked'), 'firebase.ts must map auth/popup-blocked error');
  assert.ok(fbSrc.includes('auth/operation-not-supported-in-this-environment'), 'firebase.ts must map auth/operation-not-supported-in-this-environment error');
  assert.ok(fbSrc.includes('auth/account-exists-with-different-credential'), 'firebase.ts must handle account-collision errors');
  assert.ok(fbSrc.includes('EMAIL_LINK_TTL_MS'), 'firebase.ts must enforce TTL on cross-tab localStorage Email Link pending state');
  assert.ok(
    !fbSrc.includes("if (user.role === 'admin' || isAuthorizedAdminEmail(user.email))"),
    'hasUserPermission/isUserAdminOrTeam must never grant admin privileges from email alone'
  );

  const appSrc = fs.readFileSync(path.resolve(rootDir, 'src/App.tsx'), 'utf-8');
  assert.ok(
    appSrc.includes('const isAdmin = Boolean(getActiveAdminSession());'),
    'App.tsx isAdmin must require active server-verified admin session'
  );
  assert.ok(!appSrc.includes('completeGoogleRedirectSignIn'), 'App.tsx must not invoke completeGoogleRedirectSignIn');

  const adminDashSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/AdminDashboard.tsx'), 'utf-8');
  assert.ok(
    !adminDashSrc.includes('isAuthorizedAdminEmail(currentUser?.email) || isAuthorizedAdminEmail(adminSession?.email)'),
    'AdminDashboard must require active adminSession rather than unverified currentUser email'
  );

  const loginModalSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/LoginModal.tsx'), 'utf-8');
  assert.ok(!/moreed/i.test(loginModalSrc), 'LoginModal.tsx must contain zero mentions of moreed');

  const adminModalSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/AdminLoginModal.tsx'), 'utf-8');
  assert.ok(!/moreed/i.test(adminModalSrc), 'AdminLoginModal.tsx must contain zero mentions of moreed');
  assert.ok(adminModalSrc.includes('Sign in with Google'), 'AdminLoginModal.tsx must require Google Sign-In');
  assert.ok(!adminModalSrc.includes('type="password"'), 'AdminLoginModal.tsx must not expose a password login form');
});

await test('Full Security Audit: Admin-gated diagnostics & GA4 proxy, disabled change-password, prototype-pollution & URL sanitization, print escaping, postMessage origin, and DNS-aware fetcher', async () => {
  // 1. Live Express server blocks unauthenticated diagnostics, GA4 relay, and disabled change-password
  const liveDeploy = await fetch(`${LIVE_BASE}/api/deployment/status`);
  assert.equal(liveDeploy.status, 403, 'Live /api/deployment/status must reject unauthenticated requests with 403');

  const liveCf = await fetch(`${LIVE_BASE}/api/cloudflare/status`);
  assert.equal(liveCf.status, 403, 'Live /api/cloudflare/status must reject unauthenticated requests with 403');

  const liveGa4Props = await fetch(`${LIVE_BASE}/api/ga4/properties`, {
    headers: { Authorization: 'Bearer fake-oauth-token' },
  });
  assert.equal(liveGa4Props.status, 403, 'Live /api/ga4/properties must require admin session');

  const liveGa4Sync = await fetch(`${LIVE_BASE}/api/ga4/sync`, {
    method: 'POST',
    headers: { Authorization: 'Bearer fake-oauth-token', 'Content-Type': 'application/json' },
    body: JSON.stringify({ propertyId: '123456', range: 'today' }),
  });
  assert.equal(liveGa4Sync.status, 403, 'Live /api/ga4/sync must require admin session');

  const liveChangePw = await fetch(`${LIVE_BASE}/api/admin/auth/change-password`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ currentPassword: 'a', newPassword: 'b' }),
  });
  assert.equal(liveChangePw.status, 403, 'Live /api/admin/auth/change-password must return 403');

  // 2. Cloudflare Worker blocks unauthenticated /api/deployment/status, disabled change-password, and sanitizes site-content
  const workerUnauthDeploy = await worker.fetch(
    new Request('https://aura432hz.com/api/deployment/status', { method: 'GET' }),
    mockEnv
  );
  assert.equal(workerUnauthDeploy.status, 403, 'Worker /api/deployment/status must require admin session');

  const workerChangePw = await worker.fetch(
    new Request('https://aura432hz.com/api/admin/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'a', newPassword: 'b' }),
    }),
    mockEnv
  );
  assert.equal(workerChangePw.status, 403, 'Worker /api/admin/auth/change-password must return 403');

  await withStubbedFirebaseJwks(async ({ signToken }) => {
    const kvStore = new Map();
    const envAudit = {
      ...mockEnv,
      ADMIN_SESSION_SECRET: 'audit-regression-secret-432',
      SITE_CONTENT_KV: {
        async get(key, type) {
          if (!kvStore.has(key)) return null;
          const val = kvStore.get(key);
          return type === 'json' ? JSON.parse(val) : val;
        },
        async put(key, val) {
          kvStore.set(key, val);
        },
      },
    };
    const adminToken = await signToken({ email: 'moreed.raouf@gmail.com', emailVerified: true });
    const loginRes = await worker.fetch(
      new Request('https://aura432hz.com/api/admin/auth/firebase-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.88' },
        body: JSON.stringify({ idToken: adminToken }),
      }),
      envAudit
    );
    assert.equal(loginRes.status, 200);
    const { session } = await loginRes.json();

    // Authenticated deployment status succeeds
    const authedDeploy = await worker.fetch(
      new Request('https://aura432hz.com/api/deployment/status', {
        method: 'GET',
        headers: { Authorization: `Bearer ${session.token}` },
      }),
      envAudit
    );
    assert.equal(authedDeploy.status, 200);

    // Prototype pollution and javascript: social URLs are stripped/rejected
    const pollutedPost = await worker.fetch(
      new Request('https://aura432hz.com/api/site-content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session.token}` },
        body: '{"heroTitle":"Clean Title","evilUnknownKey":"dropme","__proto__":{"polluted":true},"social":{"facebookUrl":"javascript:alert(1)","youtubeUrl":"https://youtube.com/@Aura432Hz-d1g"}}',
      }),
      envAudit
    );
    assert.equal(pollutedPost.status, 200);
    const pollutedJson = await pollutedPost.json();
    assert.equal(({}).polluted, undefined, 'Object.prototype must never be polluted');
    assert.equal(pollutedJson.content.evilUnknownKey, undefined, 'Unknown top-level keys must be stripped');
    assert.equal(pollutedJson.content.social.facebookUrl, '', 'javascript: social URL must be rejected');
    assert.equal(pollutedJson.content.social.youtubeUrl, 'https://youtube.com/@Aura432Hz-d1g');
  });

  // 3. Static & behavioral code checks for print XSS escaping, postMessage origin, DNS SSRF, and zero residual moreed in DeploymentHub
  const printSrc = fs.readFileSync(path.resolve(rootDir, 'src/services/printService.ts'), 'utf-8');
  assert.ok(printSrc.includes("iframe.setAttribute('sandbox', 'allow-modals allow-same-origin')"), 'printService must sandbox print iframe without allow-scripts');
  assert.ok(printSrc.includes('export function escapeHtml'), 'printService must export escapeHtml');

  const financeSrc = fs.readFileSync(path.resolve(rootDir, 'src/services/financeService.ts'), 'utf-8');
  assert.ok(financeSrc.includes('escapeHtml(e.title)') && financeSrc.includes('escapeHtml(exp.vendor)'), 'financeService must HTML-escape printable report fields');

  const adminDashSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/AdminDashboard.tsx'), 'utf-8');
  assert.ok(adminDashSrc.includes('escapeHtml(u.displayName') && adminDashSrc.includes('escapeHtml(l.userName)'), 'AdminDashboard must HTML-escape audit report fields');

  const appSrc = fs.readFileSync(path.resolve(rootDir, 'src/App.tsx'), 'utf-8');
  assert.ok(appSrc.includes('event.origin !== window.location.origin'), 'App.tsx postMessage listener must enforce same-origin');

  const exportModalSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/OfflineExportModal.tsx'), 'utf-8');
  assert.ok(!exportModalSrc.includes("postMessage(\n              {\n                type: 'AURA_DOWNLOAD_FILE'") || exportModalSrc.includes('window.location.origin'), 'OfflineExportModal must not broadcast audio buffers to wildcard *');

  const deployHubSrc = fs.readFileSync(path.resolve(rootDir, 'src/components/DeploymentHub.tsx'), 'utf-8');
  assert.ok(!/moreed/i.test(deployHubSrc), 'DeploymentHub.tsx must not display admin email');

  const fetcherSrc = fs.readFileSync(path.resolve(rootDir, 'src/server/metadataFetcher.ts'), 'utf-8');
  assert.ok(fetcherSrc.includes('dns.promises.lookup'), 'metadataFetcher.ts must validate resolved DNS IP addresses');
  assert.ok(fetcherSrc.includes('readResponseTextWithLimit'), 'metadataFetcher.ts must cap fetched HTML response size');

  const serverSrc = fs.readFileSync(path.resolve(rootDir, 'server.ts'), 'utf-8');
  assert.ok(!serverSrc.includes("dotfiles: 'allow'"), 'server.ts must not expose dotfiles via express.static');
});

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);

