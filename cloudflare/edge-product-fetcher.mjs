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

const MULTI_PART_PUBLIC_SUFFIXES = new Set([
  'co.uk',
  'org.uk',
  'ac.uk',
  'com.au',
  'net.au',
  'org.au',
  'co.nz',
  'co.in',
  'com.br',
  'co.jp',
  'co.za',
  'com.mx',
  'com.sg',
  'com.hk',
  'co.il',
  'com.tr',
  'com.tw',
  'co.kr',
  'com.ar',
  'co.id',
  'com.my',
  'com.ph',
  'com.vn',
]);

const GENERIC_SUBDOMAINS = new Set([
  'www',
  'shop',
  'store',
  'm',
  'mobile',
  'us',
  'uk',
  'eu',
  'en',
  'de',
  'fr',
  'es',
  'it',
  'ca',
  'au',
  'intl',
  'global',
  'buy',
  'checkout',
]);

function formatBrandFromHostname(hostname) {
  const cleanHost = String(hostname || '')
    .toLowerCase()
    .trim()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (!cleanHost) return '';

  const parts = cleanHost.split('.').filter(Boolean);
  if (parts.length === 0) return '';

  let trimmed = [...parts];
  if (trimmed.length >= 3) {
    const lastTwo = `${trimmed[trimmed.length - 2]}.${trimmed[trimmed.length - 1]}`;
    if (MULTI_PART_PUBLIC_SUFFIXES.has(lastTwo)) {
      trimmed = trimmed.slice(0, -2);
    } else {
      trimmed = trimmed.slice(0, -1);
    }
  } else if (trimmed.length === 2) {
    trimmed = trimmed.slice(0, -1);
  }

  while (trimmed.length > 1 && GENERIC_SUBDOMAINS.has(trimmed[0])) {
    trimmed = trimmed.slice(1);
  }

  const coreLabel = trimmed[trimmed.length - 1] || parts[0];
  if (!coreLabel) return '';

  return coreLabel
    .split(/[-_]+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function cleanBrandCandidate(raw) {
  if (typeof raw !== 'string') return '';
  let text = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!text) return '';

  const splitMatch = text.split(/\s*(?:\||—|–| - )\s*/);
  if (splitMatch.length > 1 && splitMatch[0].trim().length >= 2 && splitMatch[0].trim().length <= 36) {
    text = splitMatch[0].trim();
  }

  if (/^(?:https?:\/\/)?(?:www\.)?[a-z0-9-]+(?:\.[a-z]{2,})+$/i.test(text)) {
    const hostOnly = text.replace(/^https?:\/\//i, '');
    return formatBrandFromHostname(hostOnly);
  }

  if (text.length < 2 || text.length > 48) return '';
  if (/^https?:\/\//i.test(text)) return '';
  if (
    /^(?:home|shop|store|online\s+store|official\s+store|my\s+store|shopify|woocommerce|default|unknown|n\/a|none|just\s+a\s+moment.*|attention\s+required.*|access\s+denied.*|robot\s+check|captcha|error|page\s+not\s+found)$/i.test(
      text
    )
  ) {
    return '';
  }

  return text;
}

function detectPartner(hostname, context) {
  const host = String(hostname || '').toLowerCase();
  if (host.includes('amazon') || host.includes('amzn.')) return 'Amazon Associates';
  if (host.includes('thomann')) return 'Thomann Music';
  if (host.includes('sweetwater')) return 'Sweetwater Sound';
  if (host.includes('etsy')) return 'Etsy Artisans';
  if (host.includes('audio-technica')) return 'Audio-Technica Direct';
  if (host.includes('sennheiser')) return 'Sennheiser Pro';
  if (host.includes('meinl')) return 'Meinl Sonic Energy';

  if (context) {
    const { html, productLd, shopifyProduct, jsonLdObjects } = context;

    if (html) {
      const ogSiteName = cleanBrandCandidate(extractMeta(html, 'og:site_name'));
      if (ogSiteName) return ogSiteName;
    }

    const ldBrandRaw =
      typeof productLd?.brand === 'string'
        ? productLd.brand
        : typeof productLd?.brand?.name === 'string'
          ? productLd.brand.name
          : '';
    const ldBrand = cleanBrandCandidate(ldBrandRaw);
    if (ldBrand) return ldBrand;

    const shopifyVendor = cleanBrandCandidate(shopifyProduct?.vendor);
    if (shopifyVendor) return shopifyVendor;

    if (Array.isArray(jsonLdObjects)) {
      for (const obj of jsonLdObjects) {
        const types = getJsonLdTypes(obj);
        if (types.includes('organization') || types.includes('website') || types.includes('store')) {
          const orgName = cleanBrandCandidate(obj?.name);
          if (orgName) return orgName;
        }
      }
    }
  }

  return formatBrandFromHostname(hostname);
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

const CURRENCY_SYMBOL_PREFIX_REGEX = /^(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF|[$€£¥₹])/i;

const CURRENCY_SYMBOL_MAP = {
  USD: '$',
  EUR: '€',
  GBP: '£',
  CAD: 'CA$',
  AUD: 'A$',
  NZD: 'NZ$',
  JPY: '¥',
  INR: '₹',
  CHF: 'CHF ',
  BRL: 'R$',
  SGD: 'S$',
  HKD: 'HK$',
};

function currencyCodeFromSymbol(sym) {
  const s = String(sym || '').trim().toUpperCase();
  if (s === '$') return undefined;
  if (s === 'US$') return 'USD';
  if (s === 'CA$') return 'CAD';
  if (s === 'A$') return 'AUD';
  if (s === 'NZ$') return 'NZD';
  if (s === 'HK$') return 'HKD';
  if (s === 'S$') return 'SGD';
  if (s === 'R$') return 'BRL';
  if (s === '€') return 'EUR';
  if (s === '£') return 'GBP';
  if (s === '¥') return 'JPY';
  if (s === '₹') return 'INR';
  if (s === 'CHF') return 'CHF';
  return undefined;
}

function parseNumericPrice(rawAmount) {
  const str = String(rawAmount ?? '').trim();
  if (!str) return null;

  let normalized = str.replace(/\s+/g, '');
  let detectedSymbol = '';
  let detectedIso;

  const isoLeadMatch = normalized.match(/^([A-Z]{3})(?=\d)/);
  if (isoLeadMatch) {
    detectedIso = isoLeadMatch[1];
    normalized = normalized.slice(3);
  } else {
    const symMatch = normalized.match(CURRENCY_SYMBOL_PREFIX_REGEX);
    if (symMatch) {
      detectedSymbol = symMatch[1];
      normalized = normalized.slice(detectedSymbol.length);
    }
  }

  const trailingSymMatch = normalized.match(/([$€£¥₹])$/);
  if (trailingSymMatch) {
    if (!detectedSymbol) detectedSymbol = trailingSymMatch[1];
    normalized = normalized.slice(0, -1);
  }

  if (/^\d{1,3}(?:\.\d{3})*,\d{2}$/.test(normalized)) {
    normalized = normalized.replace(/\./g, '').replace(',', '.');
  } else if (/^\d+,\d{2}$/.test(normalized)) {
    normalized = normalized.replace(',', '.');
  } else {
    normalized = normalized.replace(/,/g, '');
  }

  const num = parseFloat(normalized);
  if (!Number.isFinite(num) || num <= 0 || num > 1000000) return null;
  return { num, detectedSymbol, detectedIso };
}

function formatPriceWithCurrency(rawAmount, rawCurrency) {
  const parsed = parseNumericPrice(rawAmount);
  if (!parsed) return '';

  const { num, detectedSymbol, detectedIso } = parsed;
  const explicitFromAmount = detectedIso || currencyCodeFromSymbol(detectedSymbol);
  const currency = String(explicitFromAmount || rawCurrency || '')
    .trim()
    .toUpperCase();

  let prefix = '';
  if (currency && CURRENCY_SYMBOL_MAP[currency]) {
    prefix = CURRENCY_SYMBOL_MAP[currency];
  } else if (currency && /^[A-Z]{3}$/.test(currency)) {
    prefix = `${currency} `;
  } else if (detectedSymbol) {
    prefix = detectedSymbol.toUpperCase() === 'CHF' ? 'CHF ' : detectedSymbol;
  }

  if (currency === 'JPY' || currency === 'KRW' || detectedSymbol === '¥') {
    return `${prefix}${Math.round(num).toLocaleString('en-US')}`;
  }
  return `${prefix}${num.toFixed(2)}`;
}

function detectPageCurrency(html) {
  if (!html) return undefined;
  const fromMeta =
    extractMeta(html, 'product:price:currency') ||
    extractMeta(html, 'og:price:currency') ||
    extractMicrodataContent(html, 'priceCurrency');
  if (fromMeta && /^[A-Za-z]{3}$/.test(fromMeta.trim())) {
    return fromMeta.trim().toUpperCase();
  }

  const shopifyCurrencyPatterns = [
    /Shopify\.currency\s*=\s*\{[^}]{0,200}["']active["']\s*:\s*["']([A-Z]{3})["']/i,
    /["']currency["']\s*:\s*["']([A-Z]{3})["']/i,
    /data-shop-currency=["']([A-Z]{3})["']/i,
  ];
  for (const rx of shopifyCurrencyPatterns) {
    const m = html.match(rx);
    if (m?.[1] && /^[A-Z]{3}$/.test(m[1].toUpperCase())) {
      return m[1].toUpperCase();
    }
  }
  return undefined;
}

function collectOfferPrices(offers, entries, state) {
  if (!offers) return;
  const list = Array.isArray(offers) ? offers : [offers];

  for (const offer of list) {
    if (!offer || typeof offer !== 'object') continue;
    const types = getJsonLdTypes(offer);
    const currency =
      offer.priceCurrency ||
      offer.priceSpecification?.priceCurrency ||
      (Array.isArray(offer.priceSpecification) ? offer.priceSpecification[0]?.priceCurrency : undefined);

    const lowRaw = offer.lowPrice ?? offer.priceSpecification?.minPrice;
    const highRaw = offer.highPrice ?? offer.priceSpecification?.maxPrice;
    const lowParsed = lowRaw !== undefined && lowRaw !== null ? parseNumericPrice(lowRaw) : null;
    const highParsed = highRaw !== undefined && highRaw !== null ? parseNumericPrice(highRaw) : null;

    if (lowParsed) {
      entries.push({ amount: lowRaw, num: lowParsed.num, currency });
      if (highParsed && highParsed.num > lowParsed.num) {
        entries.push({ amount: highRaw, num: highParsed.num, currency });
        state.isRange = true;
      } else if (types.includes('aggregateoffer')) {
        const offerCount = parseInt(String(offer.offerCount ?? ''), 10);
        if (Number.isFinite(offerCount) && offerCount > 1) {
          state.isRange = true;
        }
      }
    }

    const singleRaw =
      offer.price ??
      offer.priceSpecification?.price ??
      (Array.isArray(offer.priceSpecification) ? offer.priceSpecification[0]?.price : undefined);
    if (singleRaw !== undefined && singleRaw !== null && String(singleRaw).trim() !== '') {
      const singleParsed = parseNumericPrice(singleRaw);
      if (singleParsed) {
        entries.push({ amount: singleRaw, num: singleParsed.num, currency });
      }
    }

    if (offer.offers) {
      collectOfferPrices(offer.offers, entries, state);
    }
  }
}

function extractOfferPriceSummary(productLd, jsonLdObjects) {
  const entries = [];
  const state = { isRange: false };

  const productCandidates = [];
  if (productLd) productCandidates.push(productLd);
  for (const obj of jsonLdObjects) {
    if (obj === productLd) continue;
    const types = getJsonLdTypes(obj);
    if (types.includes('product') || types.includes('productgroup')) {
      productCandidates.push(obj);
    }
  }

  for (const prod of productCandidates) {
    if (prod?.offers) {
      collectOfferPrices(prod.offers, entries, state);
    }
    if (Array.isArray(prod?.hasVariant)) {
      for (const variant of prod.hasVariant) {
        if (variant?.offers) {
          collectOfferPrices(variant.offers, entries, state);
        }
      }
    }
  }

  if (entries.length === 0) return null;

  const primaryCurrency = entries.find((e) => e.currency)?.currency;
  const scoped = primaryCurrency
    ? entries.filter((e) => !e.currency || e.currency.toUpperCase() === primaryCurrency.toUpperCase())
    : entries;

  let minEntry = scoped[0];
  let maxEntry = scoped[0];
  for (const e of scoped) {
    if (e.num < minEntry.num) minEntry = e;
    if (e.num > maxEntry.num) maxEntry = e;
  }

  const hasMultipleDistinctPrices = maxEntry.num > minEntry.num + 0.001;
  return {
    minAmount: minEntry.amount,
    minNum: minEntry.num,
    maxNum: maxEntry.num,
    currency: minEntry.currency || primaryCurrency,
    isRange: state.isRange || hasMultipleDistinctPrices,
  };
}

function extractVisiblePriceRange(html, visibleText, pageCurrency) {
  if (html) {
    const wooPriceBlock = html.match(
      /<(?:p|div|span)[^>]+class=["'][^"']*\bprice\b[^"']*["'][^>]*>([\s\S]{0,600}?)<\/(?:p|div|span)>/i
    );
    if (wooPriceBlock?.[1] && !/<del\b/i.test(wooPriceBlock[1])) {
      const blockText = stripHtmlToVisibleText(wooPriceBlock[1]);
      const blockRange = blockText.match(
        /(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF\s*|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)\s*(?:[-–—]|to)\s*(?:CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF\s*|[$€£¥₹])?\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)/i
      );
      if (blockRange) {
        const lowStr = `${blockRange[1]}${blockRange[2]}`;
        const highStr = `${blockRange[1]}${blockRange[3]}`;
        const lowP = parseNumericPrice(lowStr);
        const highP = parseNumericPrice(highStr);
        if (lowP && highP && highP.num > lowP.num && highP.num <= lowP.num * 50) {
          const formatted = formatPriceWithCurrency(lowStr, pageCurrency);
          if (formatted) return { formattedMin: formatted, minNum: lowP.num, isRange: true };
        }
      }
      const blockFrom = blockText.match(
        /\b(?:starting\s+(?:from|at)|from)\s+(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF\s*|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)/i
      );
      if (blockFrom) {
        const lowStr = `${blockFrom[1]}${blockFrom[2]}`;
        const lowP = parseNumericPrice(lowStr);
        const formatted = formatPriceWithCurrency(lowStr, pageCurrency);
        if (lowP && formatted) return { formattedMin: formatted, minNum: lowP.num, isRange: true };
      }
    }
  }

  if (visibleText) {
    const rangeMatch = visibleText.match(
      /(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF\s*|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)\s*(?:[-–—]|to)\s*(?:CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF\s*|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)/i
    );
    if (rangeMatch) {
      const lowStr = `${rangeMatch[1]}${rangeMatch[2]}`;
      const highStr = `${rangeMatch[1]}${rangeMatch[3]}`;
      const lowP = parseNumericPrice(lowStr);
      const highP = parseNumericPrice(highStr);
      if (lowP && highP && highP.num > lowP.num && highP.num <= lowP.num * 50) {
        const formatted = formatPriceWithCurrency(lowStr, pageCurrency);
        if (formatted) return { formattedMin: formatted, minNum: lowP.num, isRange: true };
      }
    }

    const fromMatch = visibleText.match(
      /\b(?:starting\s+(?:from|at)|from)\s+(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF\s*|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2})?)/i
    );
    if (fromMatch) {
      const matchIdx = fromMatch.index ?? 0;
      const beforeContext = visibleText.slice(Math.max(0, matchIdx - 32), matchIdx).toLowerCase();
      if (!/(?:shipping|delivery|orders?|spend|save|discount)/.test(beforeContext)) {
        const lowStr = `${fromMatch[1]}${fromMatch[2]}`;
        const lowP = parseNumericPrice(lowStr);
        const formatted = formatPriceWithCurrency(lowStr, pageCurrency);
        if (lowP && formatted) return { formattedMin: formatted, minNum: lowP.num, isRange: true };
      }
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
  if (!Number.isFinite(num) || num <= 0) return null;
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

function extractJsonLdAggregateRating(productLd, jsonLdObjects) {
  let rating = null;
  let reviewsCount = null;

  const inspectAgg = (agg) => {
    if (!agg || typeof agg !== 'object') return;
    if (Array.isArray(agg)) {
      for (const item of agg) inspectAgg(item);
      return;
    }
    const r = parseStrictRating(agg.ratingValue);
    const c = parseStrictCount(agg.reviewCount ?? agg.ratingCount);
    if (rating === null && r !== null) rating = r;
    if (reviewsCount === null && c !== null) reviewsCount = c;
  };

  if (productLd?.aggregateRating) {
    inspectAgg(productLd.aggregateRating);
  }

  for (const obj of jsonLdObjects) {
    if (!obj || typeof obj !== 'object') continue;
    const types = getJsonLdTypes(obj);
    if (types.includes('aggregaterating')) {
      inspectAgg(obj);
    }
    if (obj.aggregateRating) {
      inspectAgg(obj.aggregateRating);
    }
    if (obj.mainEntity?.aggregateRating) {
      inspectAgg(obj.mainEntity.aggregateRating);
    }
    if (rating !== null && reviewsCount !== null) break;
  }

  return { rating, reviewsCount };
}

function extractWidgetRatingAndReviews(html, visibleText) {
  let rating = null;
  let reviewsCount = null;

  if (html) {
    const widgetRatingAttrPatterns = [
      /data-average-rating=["'](\d(?:\.\d{1,2})?)["']/i,
      /data-rating-value=["'](\d(?:\.\d{1,2})?)["']/i,
      /data-product-rating=["'](\d(?:\.\d{1,2})?)["']/i,
      /data-review-average=["'](\d(?:\.\d{1,2})?)["']/i,
      /data-average-score=["'](\d(?:\.\d{1,2})?)["']/i,
      /(?:jdgm|loox|stamped|yotpo|spr-badge|okendo|oke-|reviews-?io)[^>]{0,260}?data-(?:rating|score)=["'](\d(?:\.\d{1,2})?)["']/i,
      /data-(?:rating|score)=["'](\d(?:\.\d{1,2})?)["'][^>]{0,260}?(?:jdgm|loox|stamped|yotpo|spr-badge|okendo|oke-|reviews-?io)/i,
      /class=["'][^"']*star-rating[^"']*["'][^>]*aria-label=["']Rated\s+(\d(?:\.\d{1,2})?)\s+out\s+of\s+5/i,
    ];
    for (const rx of widgetRatingAttrPatterns) {
      const m = html.match(rx);
      if (m?.[1]) {
        const parsed = parseStrictRating(m[1]);
        if (parsed !== null) {
          rating = parsed;
          break;
        }
      }
    }

    const widgetCountAttrPatterns = [
      /data-number-of-reviews=["']([\d,]+)["']/i,
      /data-reviews?-count=["']([\d,]+)["']/i,
      /data-total-reviews=["']([\d,]+)["']/i,
      /data-raters=["']([\d,]+)["']/i,
      /data-rating-count=["']([\d,]+)["']/i,
      /(?:stamped|loox|jdgm|yotpo|spr-badge|okendo|oke-)[^>]{0,260}?data-count=["']([\d,]+)["']/i,
      /data-count=["']([\d,]+)["'][^>]{0,260}?(?:stamped|loox|jdgm|yotpo|spr-badge|okendo|oke-)/i,
      /class=["'][^"']*woocommerce-review-link[^"']*["'][^>]*>[\s\S]{0,120}?\(?([\d,]+)\s+customer\s+reviews?/i,
      /class=["'][^"']*spr-badge-caption[^"']*["'][^>]*>\s*([\d,]+)\s+reviews?/i,
    ];
    for (const rx of widgetCountAttrPatterns) {
      const m = html.match(rx);
      if (m?.[1]) {
        const parsed = parseStrictCount(m[1]);
        if (parsed !== null) {
          reviewsCount = parsed;
          break;
        }
      }
    }

    if (rating === null) {
      const embeddedRatingPatterns = [
        /"aggregateRating"\s*:\s*\{[^}]{0,300}"ratingValue"\s*:\s*"?(\d(?:\.\d{1,2})?)"?/i,
        /"reviewAverageValue"\s*:\s*"?(\d(?:\.\d{1,2})?)"?/i,
        /"average_score"\s*:\s*"?(\d(?:\.\d{1,2})?)"?/i,
        /"averageRating"\s*:\s*"?(\d(?:\.\d{1,2})?)"?/i,
        /"value"\s*:\s*"(\d(?:\.\d{1,2})?)"\s*,\s*"scale_min"\s*:\s*"1(?:\.0)?"\s*,\s*"scale_max"\s*:\s*"5(?:\.0)?"/i,
      ];
      for (const rx of embeddedRatingPatterns) {
        const m = html.match(rx);
        if (m?.[1]) {
          const parsed = parseStrictRating(m[1]);
          if (parsed !== null) {
            rating = parsed;
            break;
          }
        }
      }
    }

    if (reviewsCount === null) {
      const embeddedCountPatterns = [
        /"aggregateRating"\s*:\s*\{[^}]{0,300}"(?:reviewCount|ratingCount)"\s*:\s*"?([\d,]+)"?/i,
        /"reviewAverageValue"\s*:\s*"?\d(?:\.\d{1,2})?"?[^}]{0,200}"reviewCount"\s*:\s*"?([\d,]+)"?/i,
        /"average_score"\s*:\s*"?\d(?:\.\d{1,2})?"?[^}]{0,200}"total_reviews"\s*:\s*"?([\d,]+)"?/i,
        /"averageRating"\s*:\s*"?\d(?:\.\d{1,2})?"?[^}]{0,200}"(?:reviewCount|reviewsCount|totalReviews)"\s*:\s*"?([\d,]+)"?/i,
        /"scale_max"\s*:\s*"5(?:\.0)?"[^}]{0,160}"rating_count"\s*:\s*"?([\d,]+)"?/i,
      ];
      for (const rx of embeddedCountPatterns) {
        const m = html.match(rx);
        if (m?.[1]) {
          const parsed = parseStrictCount(m[1]);
          if (parsed !== null) {
            reviewsCount = parsed;
            break;
          }
        }
      }
    }

    if (rating === null) {
      const ariaPatterns = [
        /aria-label=["'](\d(?:\.\d{1,2})?)\s+(?:out\s+)?of\s+5(?:\s+stars?)?["']/i,
        /aria-label=["']Rated\s+(\d(?:\.\d{1,2})?)\s+(?:out\s+)?of\s+5(?:\s+stars?)?["']/i,
      ];
      for (const rx of ariaPatterns) {
        const m = html.match(rx);
        if (m?.[1]) {
          const parsed = parseStrictRating(m[1]);
          if (parsed !== null) {
            rating = parsed;
            break;
          }
        }
      }
    }

    if (reviewsCount === null) {
      const amazonReviewEl = html.match(/<span[^>]+id=["']acrCustomerReviewText["'][^>]*>([\s\S]*?)<\/span>/i);
      if (amazonReviewEl?.[1]) {
        reviewsCount = parseStrictCount(stripHtmlToVisibleText(amazonReviewEl[1]));
      }
    }
  }

  if (rating === null && visibleText) {
    const textRatingPatterns = [
      /\b(\d(?:\.\d{1,2})?)\s+out\s+of\s+5(?:\s+stars?)?\b/i,
      /\brated\s+(\d(?:\.\d{1,2})?)\s+(?:out\s+)?of\s+5\b/i,
      /\b(\d(?:\.\d{1,2})?)\s*\/\s*5\s*(?:stars?|rating)\b/i,
    ];
    for (const rx of textRatingPatterns) {
      const m = visibleText.match(rx);
      if (m?.[1]) {
        const parsed = parseStrictRating(m[1]);
        if (parsed !== null) {
          rating = parsed;
          break;
        }
      }
    }
  }

  if (reviewsCount === null && visibleText) {
    const textReviewPatterns = [
      /\b(?:based\s+on|from)\s+([\d,]{1,9})\s+(?:verified\s+)?(?:customer\s+)?(?:ratings?|reviews?)\b/i,
      /\b([\d,]{1,9})\s+(?:verified\s+)?(?:global\s+)?(?:customer\s+)?(?:ratings?|reviews?)\b/i,
    ];
    for (const rx of textReviewPatterns) {
      const m = visibleText.match(rx);
      if (m?.[1]) {
        const parsed = parseStrictCount(m[1]);
        if (parsed !== null) {
          reviewsCount = parsed;
          break;
        }
      }
    }
  }

  return { rating, reviewsCount };
}

function detectProductCategory(title, description) {
  const titleLower = (title || '').toLowerCase();
  const descLower = (description || '').toLowerCase();

  const scores = {
    sound_healing: 0,
    audio_headphones: 0,
    audio_speakers_dacs: 0,
    incense_smudge: 0,
    atmosphere_altar: 0,
    ritual_bundles: 0,
    apparel_fabrics: 0,
    crystals: 0,
    books: 0,
  };

  const addMatches = (cat, patterns, titleWeight, descWeight) => {
    for (const rx of patterns) {
      if (rx.test(titleLower)) scores[cat] += titleWeight;
      if (descWeight > 0 && rx.test(descLower)) scores[cat] += descWeight;
    }
  };

  const isSoundInstrumentTitle =
    /\b(?:singing\s+bowls?|tibetan\s+(?:singing\s+)?bowls?|himalayan\s+(?:singing\s+)?bowls?|crystal\s+(?:singing\s+)?bowls?|quartz\s+(?:singing\s+)?bowls?|full\s+moon\s+bowls?|sound\s+bowls?|meditation\s+bowls?|tuning\s+forks?|wind\s+chimes?|energy\s+chimes?|bar\s+chimes?|koshi\b|zaphir\b|chimes?|tingshas?|ting-shas?|gongs?|handpans?|tongue\s+drums?|kalimbas?|rainsticks?|shruti\s+box(?:es)?|didgeridoos?|singing\s+pyramids?)\b/i.test(
      titleLower
    );

  addMatches(
    'sound_healing',
    [
      /\b(?:singing\s+bowls?|tibetan\s+(?:singing\s+)?bowls?|himalayan\s+(?:singing\s+)?bowls?|crystal\s+(?:singing\s+)?bowls?|quartz\s+(?:singing\s+)?bowls?|full\s+moon\s+bowls?|sound\s+bowls?|meditation\s+bowls?|chakra\s+bowls?)\b/,
      /\b(?:tuning\s+forks?|weighted\s+fork|solfeggio\s+fork)\b/,
      /\b(?:wind\s+chimes?|energy\s+chimes?|bar\s+chimes?|koshi\b|zaphir\b|chimes?|tingshas?|ting-shas?)\b/,
      /\b(?:gongs?|handpans?|tongue\s+drums?|steel\s+tongue\s+drums?|kalimbas?|rainsticks?|shruti\s+box(?:es)?|didgeridoos?|frame\s+drums?|shamanic\s+drums?|ocean\s+drums?|singing\s+pyramids?)\b/,
    ],
    10,
    3
  );
  addMatches(
    'sound_healing',
    [/\b(?:sound\s+healing|sound\s+bath|sound\s+therapy|mallet|striker|432\s*hz|528\s*hz|solfeggio)\b/],
    4,
    1
  );

  addMatches(
    'audio_headphones',
    [
      /\b(?:headphones?|earphones?|earbuds?|in-ear\s+monitors?|iems?|headsets?)\b/,
      /\b(?:open-back\s+headphones?|closed-back\s+headphones?|studio\s+headphones?|planar\s+magnetic)\b/,
    ],
    10,
    2
  );

  addMatches(
    'audio_speakers_dacs',
    [
      /\b(?:speakers?|subwoofers?|soundbars?|studio\s+monitors?|bookshelf\s+speakers?)\b/,
      /\b(?:dac|dacs|digital-to-analog|amplifiers?|headphone\s+amps?|preamps?|audio\s+interfaces?|transducers?|turntables?)\b/,
    ],
    10,
    2
  );

  addMatches(
    'incense_smudge',
    [
      /\b(?:incense(?:\s+sticks?|\s+cones?|\s+burners?|\s+holders?)?|backflow\s+incense|censers?)\b/,
      /\b(?:smudge(?:\s+sticks?|\s+bundles?)?|white\s+sage|palo\s+santo|frankincense|myrrh|copal\s+resin|sandalwood\s+(?:incense|sticks?|cones?)|resin\s+incense)\b/,
    ],
    10,
    2
  );

  addMatches(
    'apparel_fabrics',
    [
      /\b(?:t-shirts?|shirts?|hoodies?|sweatshirts?|shawls?|robes?|kimonos?|ponchos?|apparel|clothing|scarf|scarves)\b/,
      /\b(?:meditation\s+(?:shawls?|wraps?|robes?|blankets?)|organic\s+(?:cotton|linen)\s+(?:shirt|tee|hoodie|blanket|shawl|throw)|grounding\s+(?:sheets?|socks?|footwear|shoes?)|throws?|blankets?)\b/,
    ],
    10,
    2
  );

  if (!isSoundInstrumentTitle) {
    addMatches(
      'crystals',
      [
        /\b(?:amethyst|selenite|citrine|obsidian|black\s+tourmaline|rose\s+quartz|clear\s+quartz|smoky\s+quartz|fluorite|labradorite|malachite|lapis\s+lazuli|moldavite|shungite|gemstones?|mineral\s+specimens?|geodes?)\b/,
        /\b(?:crystal\s+(?:points?|towers?|clusters?|wands?|spheres?|pyramids?|palm\s+stones?|tumbled\s+stones?))\b/,
      ],
      9,
      2
    );
    addMatches('crystals', [/\b(?:crystals?|quartz)\b/], 6, 1);
  }

  addMatches(
    'ritual_bundles',
    [
      /\b(?:ritual\s+bundles?|meditation\s+bundles?|sound\s+bath\s+bundles?|gift\s+bundles?|wellness\s+bundles?)\b/,
      /\b(?:starter\s+kits?|meditation\s+kits?|ritual\s+kits?|smudge\s+kits?|chakra\s+healing\s+kits?)\b/,
    ],
    9,
    2
  );

  addMatches(
    'books',
    [
      /\b(?:hardcover|paperback|audiobook|e-?book|treatise|workbook|handbook|textbook|field\s+guide|monograph|anthology)\b/,
      /\bbooks?\b(?!\s+(?:a\s+session|now|appointment|consultation|your\s+session))/,
    ],
    9,
    1
  );

  if (!isSoundInstrumentTitle) {
    addMatches(
      'atmosphere_altar',
      [
        /\b(?:altar\s+(?:cloths?|tables?|tiles?|trays?|boxes?|shelves?|stands?|decor|pieces?))\b/,
        /\b(?:sacred\s+geometry\s+(?:wall\s+art|tapestry|grid|lamp|decor|plaque)|mandala\s+(?:tapestry|wall\s+hanging|lamp)|tapestries|tapestry|wall\s+hangings?)\b/,
        /\b(?:meditation\s+cushions?|zafu|zabuton|yoga\s+mats?|meditation\s+mats?|bolsters?)\b/,
        /\b(?:himalayan\s+salt\s+lamps?|salt\s+lamps?|ambient\s+lamps?|lotus\s+lamps?|buddha\s+statues?|deity\s+statues?|candle\s+holders?|tea\s+light\s+holders?|essential\s+oil\s+diffusers?)\b/,
      ],
      10,
      2
    );
    addMatches('atmosphere_altar', [/\baltar\b/], 7, 0);
  }

  let bestCategory = 'sound_healing';
  let bestScore = 0;

  const priorityOrder = [
    'sound_healing',
    'audio_headphones',
    'audio_speakers_dacs',
    'incense_smudge',
    'crystals',
    'apparel_fabrics',
    'ritual_bundles',
    'books',
    'atmosphere_altar',
  ];

  for (const cat of priorityOrder) {
    if (scores[cat] > bestScore) {
      bestScore = scores[cat];
      bestCategory = cat;
    }
  }

  return bestCategory;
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
  const productLd =
    jsonLdObjects.find((o) => getJsonLdTypes(o).includes('product')) ||
    jsonLdObjects.find((o) => getJsonLdTypes(o).includes('productgroup'));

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

  // Price (strictly from page; supports price ranges & multi-variant "Starting from", never converts values)
  let priceStr = '';
  let extractedMinPriceNum = null;
  let isPriceRange = false;
  let originalPriceStr;
  const pageCurrency = detectPageCurrency(html);

  const ldOfferSummary = extractOfferPriceSummary(productLd, jsonLdObjects);
  if (ldOfferSummary) {
    const formatted = formatPriceWithCurrency(ldOfferSummary.minAmount, ldOfferSummary.currency || pageCurrency);
    if (formatted) {
      priceStr = formatted;
      extractedMinPriceNum = ldOfferSummary.minNum;
      isPriceRange = ldOfferSummary.isRange;
    }
  }

  if (Array.isArray(shopifyProduct?.variants) && shopifyProduct.variants.length > 0) {
    const variantPrices = shopifyProduct.variants
      .map((v) => {
        const parsed = v?.price !== undefined && v?.price !== null ? parseNumericPrice(v.price) : null;
        return parsed ? { raw: v.price, num: parsed.num, compareAt: v.compare_at_price } : null;
      })
      .filter(Boolean);

    if (variantPrices.length > 0) {
      let minV = variantPrices[0];
      let maxV = variantPrices[0];
      for (const vp of variantPrices) {
        if (vp.num < minV.num) minV = vp;
        if (vp.num > maxV.num) maxV = vp;
      }
      const hasMultiVariantRange = maxV.num > minV.num + 0.001;

      if (!priceStr) {
        const formatted = formatPriceWithCurrency(minV.raw, pageCurrency);
        if (formatted) {
          priceStr = formatted;
          extractedMinPriceNum = minV.num;
          isPriceRange = hasMultiVariantRange;
        }
      } else if (hasMultiVariantRange) {
        const formatted = formatPriceWithCurrency(minV.raw, ldOfferSummary?.currency || pageCurrency);
        if (formatted) {
          priceStr = formatted;
          extractedMinPriceNum = minV.num;
          isPriceRange = true;
        }
      }

      if (!isPriceRange && minV.compareAt) {
        const comp = formatPriceWithCurrency(minV.compareAt, ldOfferSummary?.currency || pageCurrency);
        if (comp && comp !== priceStr) originalPriceStr = comp;
      }
    }
  }

  if (!priceStr && html) {
    const metaPrice =
      extractMeta(html, 'product:price:amount') ||
      extractMeta(html, 'og:price:amount') ||
      extractMicrodataContent(html, 'price');
    if (metaPrice) {
      const parsed = parseNumericPrice(metaPrice);
      const formatted = formatPriceWithCurrency(metaPrice, pageCurrency);
      if (parsed && formatted) {
        priceStr = formatted;
        extractedMinPriceNum = parsed.num;
      }
    }
  }

  const visibleRange = extractVisiblePriceRange(html, visibleText, pageCurrency);
  if (visibleRange) {
    if (!priceStr) {
      priceStr = visibleRange.formattedMin;
      extractedMinPriceNum = visibleRange.minNum;
      isPriceRange = true;
    } else if (
      !isPriceRange &&
      extractedMinPriceNum !== null &&
      Math.abs(visibleRange.minNum - extractedMinPriceNum) < 0.02
    ) {
      isPriceRange = true;
    }
  }

  if (!priceStr && html) {
    const priceMarkupPatterns = [
      /<span[^>]+class=["'][^"']*a-offscreen[^"']*["'][^>]*>\s*([$€£¥₹]\s*[\d,]+(?:\.\d{2})?)\s*<\/span>/i,
      /<span[^>]+id=["']priceblock_(?:ourprice|dealprice|saleprice)["'][^>]*>([\s\S]*?)<\/span>/i,
    ];
    for (const rx of priceMarkupPatterns) {
      const m = html.match(rx);
      if (m?.[1]) {
        const formatted = formatPriceWithCurrency(stripHtmlToVisibleText(m[1]), pageCurrency);
        if (formatted) {
          priceStr = formatted;
          break;
        }
      }
    }
  }

  if (!priceStr && visibleText) {
    const visiblePriceMatch = visibleText.match(/(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2}))\b/);
    if (visiblePriceMatch) {
      priceStr = formatPriceWithCurrency(`${visiblePriceMatch[1]}${visiblePriceMatch[2]}`, pageCurrency);
    }
  }

  if (priceStr && isPriceRange && !/^starting\s+from\b/i.test(priceStr)) {
    priceStr = `Starting from ${priceStr}`;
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

  // Rating & Review Count (JSON-LD aggregateRating, Microdata, review widgets, visible text — never defaulted)
  const ldRating = extractJsonLdAggregateRating(productLd, jsonLdObjects);
  let rating = ldRating.rating;
  let reviewsCount = ldRating.reviewsCount;
  if (rating === null && html) rating = parseStrictRating(extractMicrodataContent(html, 'ratingValue'));
  if (reviewsCount === null && html) {
    reviewsCount =
      parseStrictCount(extractMicrodataContent(html, 'reviewCount')) ??
      parseStrictCount(extractMicrodataContent(html, 'ratingCount'));
  }
  if (rating === null || reviewsCount === null) {
    const widgetStats = extractWidgetRatingAndReviews(html, visibleText);
    if (rating === null && widgetStats.rating !== null) rating = widgetStats.rating;
    if (reviewsCount === null && widgetStats.reviewsCount !== null) reviewsCount = widgetStats.reviewsCount;
  }

  const category = detectProductCategory(title, description);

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
    partner: detectPartner(resolvedUrlObj.hostname, { html, productLd, shopifyProduct, jsonLdObjects }) || partner,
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
