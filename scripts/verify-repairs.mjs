import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import routesConfig from '../src/config/routes.json' with { type: 'json' };
import worker from '../cloudflare/site-worker.js';
import proxyWorker from '../cloudflare/worker.js';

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

await test('dist/index.html does not preload vendor-firebase on initial load and uses Consent Mode v2', async () => {
  const html = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf-8');
  assert.ok(!/modulepreload[^>]+vendor-firebase/i.test(html), 'vendor-firebase should not be preloaded on initial load');
  assert.ok(html.includes("gtag('consent', 'default'"), 'Missing Google Consent Mode v2 default');
  assert.ok(html.includes('GTM-N8746DNG'), 'GTM container ID must remain intact');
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

console.log(`\nSummary: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
