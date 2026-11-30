/**
 * Cloudflare Worker Edge Product Metadata Extractor
 * Strictly extracts only real values present on the fetched page (JSON-LD, Shopify JSON,
 * Open Graph, Microdata, or visible page text). Never invents defaults, placeholders,
 * stock photos, ratings, or review counts.
 * Zero global-scope I/O, timers, or randomness (Cloudflare Workers Error 10021 safe).
 */

const CATEGORY_PAGE_WARNING =
  'This looks like a category page. Paste a specific product link.';

const MAX_HTML_BYTES = 2 * 1024 * 1024;

function decodeHtmlEntities(str) {
  if (!str) return '';
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&rdquo;/g, '”')
    .replace(/&ldquo;/g, '“')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&#x27;/g, "'")
    .replace(/&#x2F;/g, '/')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .trim();
}

function stripHtmlToVisibleText(html) {
  if (!html) return '';
  return decodeHtmlEntities(
    html
      .replace(/<!--[\s\S]*?-->/g, ' ')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
      .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
      .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
      .replace(/<(?:br|\/p|\/div|\/li|\/h[1-6]|\/tr)\b[^>]*>/gi, '\n')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/[ \t\r]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}

function isPublicIpv4(ip) {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false;
  if (a === 169 && b === 254) return false;
  if (a === 172 && b >= 16 && b <= 31) return false;
  if (a === 192 && b === 168) return false;
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false;
  if (a >= 224) return false;
  return true;
}

function validateSafeUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    throw new Error('Invalid URL parameter');
  }
  let urlObj;
  try {
    urlObj = new URL(rawUrl);
  } catch {
    throw new Error('Malformed URL');
  }
  if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
    throw new Error('Invalid URL protocol. Only HTTP and HTTPS are permitted.');
  }
  if (urlObj.username || urlObj.password) {
    throw new Error('URLs with embedded credentials are prohibited.');
  }
  const host = urlObj.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const isIpv4 = /^\d{1,3}(?:\.\d{1,3}){3}$/.test(host);
  const isIpv6 = host.includes(':');
  const isObfuscated =
    /^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host) || /^0\d+\./.test(host) || /\.0\d+/.test(host);

  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isObfuscated ||
    (isIpv4 && !isPublicIpv4(host)) ||
    (isIpv6 && (host === '::' || host === '::1' || /^(fe[89ab]|fc|fd|ff|::ffff:)/i.test(host)))
  ) {
    throw new Error('Access to private or internal network addresses is prohibited.');
  }
  return urlObj;
}

function detectPartner(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (host.includes('amazon') || host.includes('amzn.')) return 'Amazon Associates';
  if (host.includes('thomann')) return 'Thomann Music';
  if (host.includes('sweetwater')) return 'Sweetwater Sound';
  if (host.includes('etsy')) return 'Etsy Artisans';
  if (host.includes('audio-technica')) return 'Audio-Technica Direct';
  if (host.includes('sennheiser')) return 'Sennheiser Pro';
  if (host.includes('soundhealing') || host.includes('singingbowl')) return 'Sacred Bowls Partner';
  if (host.includes('meinl')) return 'Meinl Sonic Energy';
  return 'Sanctuary Affiliate Partner';
}

function isExplicitSingleProductUrl(urlObj) {
  const path = urlObj.pathname;
  const lowerPath = path.toLowerCase();
  if (/(?:\/dp\/|\/gp\/product\/|\/gp\/aw\/d\/)[a-z0-9]{10}(?:[/?#]|$)/i.test(path)) return true;
  if (/\/products\/[^/?#]+/i.test(lowerPath)) return true;
  if (
    /\/product\/[^/?#]+/i.test(lowerPath) ||
    /\/listing\/\d+/i.test(lowerPath) ||
    /\/item\/[^/?#]+/i.test(lowerPath) ||
    /\/p\/[^/?#]+/i.test(lowerPath) ||
    /\/ip\/[^/?#]+/i.test(lowerPath) ||
    /\/store\/detail\/[^/?#]+/i.test(lowerPath) ||
    /\/pd\/[^/?#]+/i.test(lowerPath)
  ) {
    return true;
  }
  return false;
}

function isCategoryOrCollectionUrl(urlObj) {
  if (isExplicitSingleProductUrl(urlObj)) return false;

  const lowerPath = urlObj.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const segments = lowerPath.split('/').filter(Boolean);
  if (segments.length === 0) return true;
  if (segments.length === 1 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0])) return true;

  const categoryPathRegex =
    /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:collections?|categor(?:y|ies)|product-category|product-tag|cat|c|b|s|search|browse|catalog(?:ue)?|departments?|brands?|tags?|market|deals|offers|sale|new-arrivals|bestsellers|best-sellers|gp\/bestsellers|gp\/browse|gp\/new-releases|store\/category|shop\/category)(?:\/|$)/i;
  if (categoryPathRegex.test(lowerPath)) return true;
  if (/^\/c\d+(?:--|-|\/|$)/i.test(lowerPath)) return true;
  if (/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:products|items|shop|store|all|all-products)$/i.test(lowerPath)) {
    return true;
  }

  const sp = urlObj.searchParams;
  if (
    sp.has('k') ||
    sp.has('q') ||
    sp.has('search') ||
    sp.has('query') ||
    sp.has('search_query') ||
    sp.has('node') ||
    sp.has('rh') ||
    (sp.has('s') && (lowerPath === '/' || lowerPath === '/s' || lowerPath.includes('search')))
  ) {
    return true;
  }
  return false;
}

function resolveImageUrl(imgUrl, baseOrigin) {
  if (!imgUrl || typeof imgUrl !== 'string') return null;
  const clean = decodeHtmlEntities(imgUrl).trim();
  if (clean.startsWith('data:')) return null;
  if (clean.startsWith('//')) return `https:${clean}`;
  if (clean.startsWith('/')) {
    try {
      return new URL(clean, baseOrigin).href;
    } catch {
      return null;
    }
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) return clean;
  return null;
}

function extractMeta(html, propertyOrName) {
  if (!html) return null;
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${propertyOrName}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${propertyOrName}["']`, 'i'),
  ];
  for (const p of patterns) {
    const match = html.match(p);
    if (match && match[1]) return decodeHtmlEntities(match[1]);
  }
  return null;
}

function extractJsonLd(html) {
  if (!html) return [];
  const results = [];
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (Array.isArray(parsed)) results.push(...parsed);
      else if (parsed && Array.isArray(parsed['@graph'])) results.push(...parsed['@graph']);
      else if (parsed && typeof parsed === 'object') results.push(parsed);
    } catch {}
  }
  return results;
}

function getJsonLdTypes(obj) {
  if (!obj || typeof obj !== 'object') return [];
  const raw = obj['@type'];
  if (Array.isArray(raw)) return raw.map((t) => String(t).toLowerCase());
  if (typeof raw === 'string') return [raw.toLowerCase()];
  return [];
}

function isCategoryOrCollectionHtml(urlObj, html, jsonLdObjects, productLd) {
  if (!html) return false;
  const productLdCount = jsonLdObjects.filter((o) => getJsonLdTypes(o).includes('product')).length;
  const hasCollectionLd = jsonLdObjects.some((o) => {
    const types = getJsonLdTypes(o);
    if (
      types.includes('collectionpage') ||
      types.includes('searchresultspage') ||
      types.includes('offercatalog')
    ) {
      return true;
    }
    if (types.includes('itemlist')) {
      return Array.isArray(o.itemListElement) && o.itemListElement.length >= 2;
    }
    return false;
  });

  const ogType = (extractMeta(html, 'og:type') || '').toLowerCase();
  const isOgProduct = ogType === 'product' || ogType === 'og:product' || ogType === 'product.item';

  if (productLdCount >= 3 && !isExplicitSingleProductUrl(urlObj)) return true;
  if (hasCollectionLd && !productLd && !isOgProduct && !isExplicitSingleProductUrl(urlObj)) return true;

  const canonicalMatch =
    html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  if (canonicalMatch?.[1]) {
    try {
      const canonicalUrl = new URL(decodeHtmlEntities(canonicalMatch[1]), urlObj.origin);
      if (isCategoryOrCollectionUrl(canonicalUrl) && !productLd && !isOgProduct) return true;
    } catch {}
  }

  if (/data-component-type=["']s-search-result["']/i.test(html) && !isExplicitSingleProductUrl(urlObj)) {
    return true;
  }

  if (!productLd && !isOgProduct && !isExplicitSingleProductUrl(urlObj)) {
    const microdataProducts = html.match(/itemtype=["']https?:\/\/schema\.org\/Product["']/gi);
    if (microdataProducts && microdataProducts.length >= 4) return true;
  }
  return false;
}

function isBlockedOrGenericTitle(title, hostname) {
  const clean = title.trim().toLowerCase();
  if (!clean || clean.length < 2) return true;
  const hostBare = hostname.toLowerCase().replace(/^www\./, '');
  if (clean === hostBare || clean === hostname.toLowerCase()) return true;
  return /^(amazon(?:\.[a-z.]+)?|etsy|thomann|sweetwater|just a moment\.{0,3}|attention required!?.*|access denied.*|robot check|captcha|sorry!? something went wrong!?|page not found|404(?:\s+not found)?|403(?:\s+forbidden)?|error|blocked|security check|verify you are human|pardon our interruption.*)$/i.test(
    clean
  );
}

function isBlockedOrGenericDescription(desc) {
  const clean = desc.trim().toLowerCase();
  if (!clean || clean.length < 4) return true;
  return /enter the characters you see below|make sure you['’]?re not a robot|enable javascript and cookies to continue|access to this page has been denied|checking if the site connection is secure/i.test(
    clean
  );
}

function formatPriceWithCurrency(rawAmount, rawCurrency) {
  const str = String(rawAmount ?? '').trim();
  if (!str) return '';
  let normalized = str.replace(/\s+/g, '');
  const detectedSymbolMatch = normalized.match(/^([$€£¥]|CA\$|A\$|US\$)/i);
  const detectedSymbol = detectedSymbolMatch ? detectedSymbolMatch[1] : '';
  normalized = normalized.replace(/^([$€£¥]|CA\$|A\$|US\$)/i, '');

  if (/^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+,\d{2}$/.test(normalized)) {
    normalized = normalized.replace(',', '.');
  } else {
    normalized = normalized.replace(/,/g, '');
  }

  const num = parseFloat(normalized);
  if (!Number.isFinite(num) || num <= 0 || num > 1000000) return '';

  const currency = String(rawCurrency || '').trim().toUpperCase();
  const symbolMap = {
    USD: '$',
    EUR: '€',
    GBP: '£',
    CAD: 'CA$',
    AUD: 'A$',
    JPY: '¥',
    CHF: 'CHF ',
  };
  const prefix =
    symbolMap[currency] ||
    (currency && /^[A-Z]{3}$/.test(currency) ? `${currency} ` : detectedSymbol || '$');

  if (currency === 'JPY' || detectedSymbol === '¥') {
    return `${prefix}${Math.round(num).toLocaleString('en-US')}`;
  }
  return `${prefix}${num.toFixed(2)}`;
}

function extractOfferPrice(offers) {
  if (!offers) return null;
  const list = Array.isArray(offers) ? offers : [offers];
  for (const offer of list) {
    if (!offer || typeof offer !== 'object') continue;
    const currency = offer.priceCurrency || offer.priceSpecification?.priceCurrency;
    const candidate =
      offer.price ??
      offer.lowPrice ??
      offer.priceSpecification?.price ??
      offer.priceSpecification?.minPrice;
    if (candidate !== undefined && candidate !== null && String(candidate).trim() !== '') {
      return { amount: candidate, currency };
    }
    if (offer.offers) {
      const nested = extractOfferPrice(offer.offers);
      if (nested) return nested;
    }
  }
  return null;
}

function parseStrictRating(raw) {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim().replace(',', '.');
  if (!str) return null;
  const num = parseFloat(str);
  if (!Number.isFinite(num) || num <= 0 || num > 5) return null;
  return Math.round(num * 100) / 100;
}

function parseStrictCount(raw) {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).replace(/[^\d]/g, '');
  if (!cleaned) return null;
  const num = parseInt(cleaned, 10);
  if (!Number.isFinite(num) || num < 0) return null;
  return num;
}

function extractMicrodataContent(html, itemprop) {
  if (!html) return null;
  const patterns = [
    new RegExp(`<meta[^>]+itemprop=["']${itemprop}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+itemprop=["']${itemprop}["']`, 'i'),
    new RegExp(`<[^>]+itemprop=["']${itemprop}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<[^>]+itemprop=["']${itemprop}["'][^>]*>([^<]{1,120})<`, 'i'),
  ];
  for (const rx of patterns) {
    const m = html.match(rx);
    if (m && m[1] && m[1].trim()) return decodeHtmlEntities(m[1].trim());
  }
  return null;
}

async function readResponseTextWithLimit(res, maxBytes = MAX_HTML_BYTES) {
  const cl = res.headers.get('content-length');
  if (cl) {
    const declared = Number(cl);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error('External response exceeds maximum allowed size.');
    }
  }
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw new Error('External response exceeds maximum allowed size.');
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return new TextDecoder('utf-8', { fatal: false }).decode(merged);
}

async function safeEdgeFetch(initialUrl, headers, maxRedirects = 4) {
  let currentUrl = validateSafeUrl(initialUrl).href;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    const response = await fetch(currentUrl, {
      method: 'GET',
      headers,
      redirect: 'manual',
    });
    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) return { response, finalUrl: currentUrl };
      const nextUrl = new URL(location, currentUrl).href;
      currentUrl = validateSafeUrl(nextUrl).href;
      continue;
    }
    return { response, finalUrl: currentUrl };
  }
  throw new Error('Too many redirects while fetching external URL.');
}

export async function fetchEdgeProductMetadata(targetUrl) {
  const urlObj = validateSafeUrl(targetUrl);
  const partner = detectPartner(urlObj.hostname);

  if (isCategoryOrCollectionUrl(urlObj)) {
    return {
      isCategoryPage: true,
      categoryWarning: CATEGORY_PAGE_WARNING,
    };
  }

  const reqHeaders = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
  };

  let html = '';
  let resolvedTargetUrl = urlObj.href;
  let fetchNotice;

  try {
    const { response: res, finalUrl } = await safeEdgeFetch(targetUrl, reqHeaders);
    if (finalUrl && finalUrl.startsWith('http')) resolvedTargetUrl = finalUrl;
    if (res.ok) {
      html = await readResponseTextWithLimit(res);
    } else {
      fetchNotice = `Source page returned HTTP ${res.status}. Only verified fields found on the page are populated.`;
    }
  } catch {
    fetchNotice = 'Could not read the full page HTML directly. Missing fields are left empty.';
  }

  let resolvedUrlObj = urlObj;
  try {
    resolvedUrlObj = new URL(resolvedTargetUrl);
  } catch {}

  if (isCategoryOrCollectionUrl(resolvedUrlObj)) {
    return {
      isCategoryPage: true,
      categoryWarning: CATEGORY_PAGE_WARNING,
    };
  }

  let shopifyProduct = null;
  if (resolvedUrlObj.pathname.includes('/products/')) {
    try {
      const handle = resolvedUrlObj.pathname.split('/products/')[1]?.split(/[/?#]/)[0];
      if (handle) {
        const { response: sRes } = await safeEdgeFetch(
          `${resolvedUrlObj.origin}/products/${handle}.json`,
          { Accept: 'application/json', 'User-Agent': reqHeaders['User-Agent'] }
        );
        if (sRes.ok) {
          const sData = await sRes.json();
          if (sData?.product && typeof sData.product === 'object') {
            shopifyProduct = sData.product;
          }
        }
      }
    } catch {}
  }

  const jsonLdObjects = html ? extractJsonLd(html) : [];
  const productLd = jsonLdObjects.find((o) => getJsonLdTypes(o).includes('product'));

  if (!shopifyProduct && isCategoryOrCollectionHtml(resolvedUrlObj, html, jsonLdObjects, productLd)) {
    return {
      isCategoryPage: true,
      categoryWarning: CATEGORY_PAGE_WARNING,
    };
  }

  const visibleText = html ? stripHtmlToVisibleText(html) : '';

  // Title
  let rawTitle =
    (typeof productLd?.name === 'string' ? productLd.name : '') ||
    (typeof shopifyProduct?.title === 'string' ? shopifyProduct.title : '') ||
    extractMeta(html, 'og:title') ||
    extractMeta(html, 'twitter:title') ||
    '';
  if (!rawTitle && html) {
    const amzTitle = html.match(/<span[^>]+id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
    if (amzTitle?.[1]) rawTitle = stripHtmlToVisibleText(amzTitle[1]);
  }
  if (!rawTitle && html) {
    const h1 = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1?.[1]) rawTitle = stripHtmlToVisibleText(h1[1]);
  }
  if (!rawTitle && html) {
    const t = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (t?.[1]) rawTitle = stripHtmlToVisibleText(t[1]);
  }

  let title = decodeHtmlEntities(rawTitle || '')
    .replace(/^Amazon\.com\s*:\s*/i, '')
    .replace(/\s*:\s*Amazon\.com.*$/i, '')
    .replace(/\s*\|\s*Thomann.*$/i, '')
    .replace(/\s*\|\s*Etsy.*$/i, '')
    .replace(/\s*\|\s*Sweetwater.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (isBlockedOrGenericTitle(title, resolvedUrlObj.hostname)) title = '';

  // Description
  let rawDescription =
    (typeof productLd?.description === 'string' ? stripHtmlToVisibleText(productLd.description) : '') ||
    (typeof shopifyProduct?.body_html === 'string' ? stripHtmlToVisibleText(shopifyProduct.body_html) : '') ||
    extractMeta(html, 'og:description') ||
    extractMeta(html, 'description') ||
    extractMeta(html, 'twitter:description') ||
    '';
  if (!rawDescription && html) {
    const descMatches = [
      html.match(/<div[^>]+id=["']productDescription["'][^>]*>([\s\S]*?)<\/div>/i),
      html.match(/<div[^>]+id=["']feature-bullets["'][^>]*>([\s\S]*?)<\/div>/i),
    ];
    for (const m of descMatches) {
      if (m?.[1]) {
        const cleaned = stripHtmlToVisibleText(m[1]);
        if (cleaned && !isBlockedOrGenericDescription(cleaned)) {
          rawDescription = cleaned;
          break;
        }
      }
    }
  }
  let description = decodeHtmlEntities(rawDescription || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1200);
  if (isBlockedOrGenericDescription(description)) description = '';

  // Price
  let priceStr = '';
  let originalPriceStr;
  const metaCurrency =
    extractMeta(html, 'product:price:currency') ||
    extractMeta(html, 'og:price:currency') ||
    extractMicrodataContent(html, 'priceCurrency') ||
    undefined;

  const ldOffer = extractOfferPrice(productLd?.offers);
  if (ldOffer) {
    priceStr = formatPriceWithCurrency(ldOffer.amount, ldOffer.currency || metaCurrency);
  }
  if (!priceStr && Array.isArray(shopifyProduct?.variants) && shopifyProduct.variants[0]?.price) {
    priceStr = formatPriceWithCurrency(shopifyProduct.variants[0].price, metaCurrency);
    if (shopifyProduct.variants[0]?.compare_at_price) {
      const comp = formatPriceWithCurrency(shopifyProduct.variants[0].compare_at_price, metaCurrency);
      if (comp && comp !== priceStr) originalPriceStr = comp;
    }
  }
  if (!priceStr && html) {
    const metaPrice =
      extractMeta(html, 'product:price:amount') ||
      extractMeta(html, 'og:price:amount') ||
      extractMicrodataContent(html, 'price');
    if (metaPrice) priceStr = formatPriceWithCurrency(metaPrice, metaCurrency);
  }
  if (!priceStr && html) {
    const priceMarkupPatterns = [
      /<span[^>]+class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*([$€£¥]\s*[\d,]+(?:\.\d{2})?)\s*<\/span>/i,
      /<span[^>]+id=["']priceblock_(?:ourprice|dealprice|saleprice)["'][^>]*>([\s\S]*?)<\/span>/i,
    ];
    for (const rx of priceMarkupPatterns) {
      const m = html.match(rx);
      if (m?.[1]) {
        const formatted = formatPriceWithCurrency(stripHtmlToVisibleText(m[1]), metaCurrency);
        if (formatted) {
          priceStr = formatted;
          break;
        }
      }
    }
  }
  if (!priceStr && visibleText) {
    const visiblePriceMatch = visibleText.match(/([$€£])\s*(\d{1,4}(?:,\d{3})*\.\d{2})\b/);
    if (visiblePriceMatch) {
      const sym = visiblePriceMatch[1];
      const currencyFromSym = sym === '€' ? 'EUR' : sym === '£' ? 'GBP' : 'USD';
      priceStr = formatPriceWithCurrency(visiblePriceMatch[2], currencyFromSym);
    }
  }

  // Images
  const rawPhotos = [];
  const pushPhoto = (candidate) => {
    if (!candidate || typeof candidate !== 'string') return;
    const resolved = resolveImageUrl(candidate, resolvedUrlObj.origin);
    if (!resolved) return;
    const lower = resolved.toLowerCase();
    if (
      lower.includes('1x1') ||
      lower.includes('pixel') ||
      lower.includes('spacer.gif') ||
      lower.includes('spinner') ||
      lower.includes('transparent.png') ||
      lower.includes('sprite') ||
      lower.includes('favicon') ||
      lower.endsWith('.svg')
    ) {
      return;
    }
    if (!rawPhotos.includes(resolved)) rawPhotos.push(resolved);
  };

  if (Array.isArray(shopifyProduct?.images)) {
    for (const item of shopifyProduct.images) {
      pushPhoto(typeof item === 'string' ? item : item?.src);
    }
  }
  if (productLd?.image) {
    const ldImages = Array.isArray(productLd.image) ? productLd.image : [productLd.image];
    for (const img of ldImages) {
      pushPhoto(typeof img === 'string' ? img : img?.url || img?.contentUrl);
    }
  }
  for (const prop of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    pushPhoto(extractMeta(html, prop));
  }
  if (html) {
    for (const m of html.matchAll(/"hiRes"\s*:\s*"(https?:\/\/[^"]+)"/g)) {
      pushPhoto(m[1]);
      if (rawPhotos.length >= 12) break;
    }
    for (const m of html.matchAll(/data-old-hires=["'](https?:\/\/[^"']+)["']/gi)) {
      pushPhoto(m[1]);
      if (rawPhotos.length >= 12) break;
    }
    const dynMatch = html.match(/data-a-dynamic-image=["'](\{[^"']+\})["']/i);
    if (dynMatch?.[1]) {
      try {
        const parsed = JSON.parse(decodeHtmlEntities(dynMatch[1]));
        if (parsed && typeof parsed === 'object') {
          for (const k of Object.keys(parsed)) {
            pushPhoto(k);
            if (rawPhotos.length >= 12) break;
          }
        }
      } catch {}
    }
    const itempropImg = extractMicrodataContent(html, 'image');
    if (itempropImg) pushPhoto(itempropImg);
  }
  if (rawPhotos.length === 0 && html) {
    for (const match of html.matchAll(/<img\b[^>]+>/gi)) {
      const tag = match[0];
      if (/(?:logo|icon|avatar|badge|payment|visa|mastercard|paypal|flag|captcha)/i.test(tag)) {
        continue;
      }
      const srcMatch = tag.match(/\b(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i);
      if (srcMatch?.[1]) {
        pushPhoto(srcMatch[1]);
        if (rawPhotos.length >= 8) break;
      }
    }
  }
  const photos = rawPhotos.slice(0, 12);

  // Rating & Review Count
  let rating = null;
  let reviewsCount = null;
  const agg = productLd?.aggregateRating;
  if (agg && typeof agg === 'object') {
    rating = parseStrictRating(agg.ratingValue);
    reviewsCount = parseStrictCount(agg.reviewCount ?? agg.ratingCount);
  }
  if (rating === null && html) rating = parseStrictRating(extractMicrodataContent(html, 'ratingValue'));
  if (reviewsCount === null && html) {
    reviewsCount =
      parseStrictCount(extractMicrodataContent(html, 'reviewCount')) ??
      parseStrictCount(extractMicrodataContent(html, 'ratingCount'));
  }
  if (rating === null && html) {
    const ratingPatterns = [
      /aria-label=["'](\d(?:\.\d{1,2})?)\s+out\s+of\s+5(?:\s+stars?)?["']/i,
      /\b(\d(?:\.\d{1,2})?)\s+out\s+of\s+5(?:\s+stars?)?\b/i,
      /rated\s+(\d(?:\.\d{1,2})?)\s+out\s+of\s+5\b/i,
    ];
    for (const rx of ratingPatterns) {
      const m = html.match(rx) || visibleText.match(rx);
      if (m?.[1]) {
        const parsed = parseStrictRating(m[1]);
        if (parsed !== null) {
          rating = parsed;
          break;
        }
      }
    }
  }
  if (reviewsCount === null && html) {
    const amazonReviewEl = html.match(/<span[^>]+id=["']acrCustomerReviewText["'][^>]*>([\s\S]*?)<\/span>/i);
    if (amazonReviewEl?.[1]) reviewsCount = parseStrictCount(stripHtmlToVisibleText(amazonReviewEl[1]));
  }
  if (reviewsCount === null && visibleText) {
    const reviewTextMatch = visibleText.match(
      /\b([\d,]{1,9})\s+(?:global\s+)?(?:customer\s+)?(?:ratings?|reviews?)\b/i
    );
    if (reviewTextMatch?.[1]) reviewsCount = parseStrictCount(reviewTextMatch[1]);
  }

  let category = 'sound_healing';
  const textCorpus = `${title} ${description}`.toLowerCase();
  if (/(?:shirt|linen|shawl|apparel|blanket)/.test(textCorpus)) category = 'apparel_fabrics';
  else if (/(?:headphone|earphone|iem)/.test(textCorpus)) category = 'audio_headphones';
  else if (/(?:speaker|dac|amplifier|transducer)/.test(textCorpus)) category = 'audio_speakers_dacs';
  else if (/(?:incense|sandalwood|smudge|resin|palo santo|copal)/.test(textCorpus)) category = 'incense_smudge';
  else if (/(?:altar|lamp|mat|cushion|statue)/.test(textCorpus)) category = 'atmosphere_altar';
  else if (/(?:bundle|kit|set|pack)/.test(textCorpus)) category = 'ritual_bundles';
  else if (/(?:crystal|quartz|amethyst|selenite)/.test(textCorpus)) category = 'crystals';
  else if (/(?:book|treatise|guide)/.test(textCorpus)) category = 'books';

  return {
    url: targetUrl,
    title,
    tagline: '',
    description,
    shortDescription: '',
    longDescription: '',
    price: priceStr,
    originalPrice: originalPriceStr,
    category,
    partner: detectPartner(resolvedUrlObj.hostname) || partner,
    rating,
    reviewsCount,
    photos,
    image: photos[0] || '',
    pros: [],
    sampleReviews: [],
    verifiedFields: {
      title: Boolean(title),
      price: Boolean(priceStr),
      description: Boolean(description),
      images: photos.length > 0,
      rating: rating !== null,
      reviewsCount: reviewsCount !== null,
    },
    isCategoryPage: false,
    fetchNotice,
    wasFallback: !html && !shopifyProduct,
  };
}
