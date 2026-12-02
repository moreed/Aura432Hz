/**
 * Aura 432Hz Sanctuary — External Link Metadata Extractor
 * Fetches and parses OpenGraph, Schema.org JSON-LD, Twitter Cards, HTML Meta,
 * and high-resolution media for Affiliate Products & Science/Blog Articles.
 */

import dns from 'dns';
import net from 'net';

export interface ProductVerifiedFields {
  title: boolean;
  price: boolean;
  description: boolean;
  images: boolean;
  rating: boolean;
  reviewsCount: boolean;
}

export interface ProductImageSlot {
  url: string;
  alt: string;
  credit?: string;
}

export interface FetchedProductData {
  url: string;
  title: string;
  tagline: string;
  description: string;
  longDescription?: string;
  shortDescription?: string;
  harmonicSupported?: string;
  price: string;
  originalPrice?: string;
  discountBadge?: string;
  category:
    | 'sound_healing'
    | 'audio_headphones'
    | 'audio_speakers_dacs'
    | 'incense_smudge'
    | 'atmosphere_altar'
    | 'ritual_bundles'
    | 'apparel_fabrics'
    | 'crystals'
    | 'audio_gears'
    | 'incense'
    | 'books';
  partner: string;
  rating: number | null;
  reviewsCount: number | null;
  photos: string[];
  image: string;
  productImage?: ProductImageSlot;
  badge?: string;
  pros: string[];
  sampleReviews: {
    author: string;
    rating: number;
    text: string;
    date: string;
  }[];
  verifiedFields?: ProductVerifiedFields;
  isCategoryPage?: boolean;
  categoryWarning?: string;
  fetchNotice?: string;
  wasFallback?: boolean;
}

export interface ArticleImageSlot {
  url: string;
  alt: string;
  credit?: string;
}

export interface ArticleVerifiedFields {
  title: boolean;
  authors: boolean;
  journal: boolean;
  publishedDate: boolean;
  doi: boolean;
  abstract: boolean;
}

export interface FetchedArticleData {
  url: string;
  title: string;
  subtitle: string;
  category: 'science' | 'brainwaves' | 'solfeggio' | 'sleep' | 'protocols' | 'audio';
  publishedDate: string;
  readTimeMinutes: number;
  authors?: string[];
  author: {
    name: string;
    role: string;
    credentials: string;
    affiliations: string;
    bio: string;
    avatar: string;
  };
  sourceCitation: {
    workTitle: string;
    publication: string;
    yearOrDate: string;
    doiOrArchive?: string;
    copyrightNotice: string;
  };
  summary: string;
  bodyText?: string;
  articleImage?: ArticleImageSlot;
  authorImage?: ArticleImageSlot;
  keyTakeaways: string[];
  tags: string[];
  content: {
    heading: string;
    body: string[];
    quote?: string;
  }[];
  heroImage?: string;
  verifiedFields?: ArticleVerifiedFields;
  isNonArticlePage?: boolean;
  isBlockedPage?: boolean;
  articleWarning?: string;
  fetchNotice?: string;
  wasFallback?: boolean;
}

// Helper to decode HTML / XML entities
function decodeHtmlEntities(str: string): string {
  if (!str) return '';
  return str
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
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
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = Number(dec);
      return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
    })
    .trim();
}

// Helper to resolve and validate absolute image URLs
function resolveImageUrl(imgUrl: string, baseOrigin: string): string | null {
  if (!imgUrl || typeof imgUrl !== 'string') return null;
  let clean = decodeHtmlEntities(imgUrl).trim();
  if (clean.startsWith('data:')) return null; // Skip data URIs / tracking pixels
  if (clean.startsWith('//')) return `https:${clean}`;
  if (clean.startsWith('/')) {
    try {
      return new URL(clean, baseOrigin).href;
    } catch {
      return null;
    }
  }
  if (clean.startsWith('http://') || clean.startsWith('https://')) {
    return clean;
  }
  return null;
}

// Extract tag content by regex
function extractMeta(html: string, propertyOrName: string): string | null {
  if (!html) return null;
  const escaped = propertyOrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i'),
  ];
  for (const p of patterns) {
    const match = html.match(p);
    if (match && match[1]) {
      return decodeHtmlEntities(match[1]);
    }
  }
  return null;
}

// Extract ALL matching meta tag contents (e.g. multiple citation_author / dc.creator tags)
function extractAllMeta(html: string, propertyOrName: string): string[] {
  if (!html) return [];
  const escaped = propertyOrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const results: string[] = [];
  const seen = new Set<string>();
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'gi'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'gi'),
  ];
  for (const p of patterns) {
    for (const match of html.matchAll(p)) {
      const val = match[1] ? decodeHtmlEntities(match[1]).replace(/\s+/g, ' ').trim() : '';
      if (val && !seen.has(val.toLowerCase())) {
        seen.add(val.toLowerCase());
        results.push(val);
      }
    }
  }
  return results;
}

// Extract JSON-LD scripts
function extractJsonLd(html: string): any[] {
  if (!html) return [];
  const results: any[] = [];
  const regex = /<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const parsed = JSON.parse(match[1].trim());
      if (Array.isArray(parsed)) {
        results.push(...parsed);
      } else if (parsed['@graph'] && Array.isArray(parsed['@graph'])) {
        results.push(...parsed['@graph']);
      } else {
        results.push(parsed);
      }
    } catch {
      // Ignore malformed JSON-LD
    }
  }
  return results;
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

function formatBrandFromHostname(hostname: string): string {
  const cleanHost = String(hostname || '')
    .toLowerCase()
    .trim()
    .replace(/^\[|\]$/g, '')
    .replace(/\.$/, '');
  if (!cleanHost) return '';

  const parts = cleanHost.split('.').filter(Boolean);
  if (parts.length === 0) return '';

  // Remove trailing TLD (including common 2-part public suffixes like co.uk / com.au)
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

  // Strip generic storefront subdomains (www, shop, store, m, locale) if a registrable label remains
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

function cleanBrandCandidate(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  let text = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!text) return '';

  // If the brand candidate is formatted like "Aparmita - Singing Bowls & Sound Healing", keep the concise brand segment
  const splitMatch = text.split(/\s*(?:\||—|–| - )\s*/);
  if (splitMatch.length > 1 && splitMatch[0].trim().length >= 2 && splitMatch[0].trim().length <= 36) {
    text = splitMatch[0].trim();
  }

  // If it looks like a bare domain (e.g. "aparmita.com" or "www.aparmita.com"), format it cleanly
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

// Determine store/partner brand from known marketplaces, page brand metadata, or real domain name
function detectPartner(
  hostname: string,
  context?: {
    html?: string;
    productLd?: any;
    shopifyProduct?: any;
    jsonLdObjects?: any[];
  }
): string {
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

    // 1. Open Graph site_name (authoritative store brand on Shopify, WooCommerce, custom stores)
    if (html) {
      const ogSiteName = cleanBrandCandidate(extractMeta(html, 'og:site_name'));
      if (ogSiteName) return ogSiteName;
    }

    // 2. JSON-LD Product brand
    const ldBrandRaw =
      typeof productLd?.brand === 'string'
        ? productLd.brand
        : typeof productLd?.brand?.name === 'string'
          ? productLd.brand.name
          : '';
    const ldBrand = cleanBrandCandidate(ldBrandRaw);
    if (ldBrand) return ldBrand;

    // 3. Shopify product vendor
    const shopifyVendor = cleanBrandCandidate(shopifyProduct?.vendor);
    if (shopifyVendor) return shopifyVendor;

    // 4. JSON-LD Organization / WebSite name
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

  // 5. Real domain name derived from hostname (e.g. "aparmita.com" -> "Aparmita")
  return formatBrandFromHostname(hostname);
}

const MAX_FETCH_HTML_BYTES = 2 * 1024 * 1024; // 2 MB cap to prevent memory exhaustion

function isPublicIpv4(ip: string): boolean {
  const parts = ip.split('.').map((p) => Number(p));
  if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
    return false;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return false;
  if (a === 100 && b >= 64 && b <= 127) return false; // CGNAT 100.64.0.0/10
  if (a === 169 && b === 254) return false; // Link-local / cloud metadata
  if (a === 172 && b >= 16 && b <= 31) return false; // RFC 1918
  if (a === 192 && b === 168) return false; // RFC 1918
  if (a === 192 && b === 0 && (parts[2] === 0 || parts[2] === 2)) return false;
  if (a === 198 && (b === 18 || b === 19)) return false; // Benchmark
  if (a >= 224) return false; // Multicast & reserved
  return true;
}

export function isPublicIpAddress(ip: string): boolean {
  const normalized = ip.trim().toLowerCase().replace(/^\[|\]$/g, '');
  const version = net.isIP(normalized);
  if (version === 4) {
    return isPublicIpv4(normalized);
  }
  if (version === 6) {
    if (normalized === '::' || normalized === '::1') return false;
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIP(mapped) === 4) {
        return isPublicIpv4(mapped);
      }
      return false;
    }
    if (
      normalized.startsWith('fe8') ||
      normalized.startsWith('fe9') ||
      normalized.startsWith('fea') ||
      normalized.startsWith('feb') ||
      normalized.startsWith('fc') ||
      normalized.startsWith('fd') ||
      normalized.startsWith('ff')
    ) {
      return false;
    }
    return true;
  }
  return false;
}

// Helper to validate external URLs against SSRF and internal network probing
export function validateSafeUrl(rawUrl: string): URL {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    throw new Error('Invalid URL parameter');
  }
  let urlObj: URL;
  try {
    urlObj = new URL(rawUrl);
  } catch {
    throw new Error('Malformed URL');
  }

  // Enforce standard web protocols
  if (urlObj.protocol !== 'http:' && urlObj.protocol !== 'https:') {
    throw new Error('Invalid URL protocol. Only HTTP and HTTPS are permitted.');
  }

  // Reject embedded credentials
  if (urlObj.username || urlObj.password) {
    throw new Error('URLs with embedded credentials are prohibited.');
  }

  // Normalize hostname (strip IPv6 brackets and trailing dot)
  const host = urlObj.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');

  // Reject obfuscated integer, hex, or octal IPv4 forms (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
  const isObfuscatedNumericIp =
    /^\d+$/.test(host) ||
    /^0x[0-9a-f]+$/i.test(host) ||
    /^0\d+\./.test(host) ||
    /\.0\d+/.test(host);

  const isLiteralIp = net.isIP(host) !== 0;
  const isPrivateOrLoopback =
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host === '169.254.169.254' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    isObfuscatedNumericIp ||
    (isLiteralIp && !isPublicIpAddress(host));

  if (isPrivateOrLoopback) {
    throw new Error('Access to private or internal network addresses is prohibited.');
  }

  return urlObj;
}

// Resolves DNS and verifies every returned IP address is strictly public (prevents DNS rebinding / internal A records)
async function validateSafeUrlWithDns(rawUrl: string): Promise<URL> {
  const urlObj = validateSafeUrl(rawUrl);
  const host = urlObj.hostname.toLowerCase().replace(/^\[|\]$/g, '').replace(/\.$/, '');
  if (net.isIP(host) !== 0) {
    if (!isPublicIpAddress(host)) {
      throw new Error('Access to private or internal network addresses is prohibited.');
    }
    return urlObj;
  }

  let resolved: dns.LookupAddress[];
  try {
    resolved = await dns.promises.lookup(host, { all: true, verbatim: true });
  } catch {
    throw new Error('Could not resolve external hostname.');
  }
  if (!Array.isArray(resolved) || resolved.length === 0) {
    throw new Error('External hostname did not resolve to any address.');
  }
  for (const record of resolved) {
    if (!record?.address || !isPublicIpAddress(record.address)) {
      throw new Error('Resolved destination points to a private or internal network address.');
    }
  }
  return urlObj;
}

async function readResponseTextWithLimit(res: Response, maxBytes = MAX_FETCH_HTML_BYTES): Promise<string> {
  const contentLengthHeader = res.headers.get('content-length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      throw new Error('External response exceeds maximum allowed size.');
    }
  }

  if (!res.body) {
    return '';
  }

  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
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

// Fetch helper that validates every initial URL and redirect hop against DNS-aware SSRF rules
async function safeFetch(
  initialUrl: string,
  options: RequestInit,
  maxRedirects = 4
): Promise<{ response: Response; finalUrl: string }> {
  let currentUrl = (await validateSafeUrlWithDns(initialUrl)).href;

  for (let hop = 0; hop <= maxRedirects; hop++) {
    const response = await fetch(currentUrl, {
      ...options,
      redirect: 'manual',
    });

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) {
        return { response, finalUrl: currentUrl };
      }
      const nextUrl = new URL(location, currentUrl).href;
      currentUrl = (await validateSafeUrlWithDns(nextUrl)).href;
      continue;
    }

    return { response, finalUrl: currentUrl };
  }

  throw new Error('Too many redirects while fetching external URL.');
}

export const CATEGORY_PAGE_WARNING =
  'This looks like a category page. Paste a specific product link.';

function stripHtmlToVisibleText(html: string): string {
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

function isExplicitSingleProductUrl(urlObj: URL): boolean {
  const path = urlObj.pathname;
  const lowerPath = path.toLowerCase();

  // Amazon single-product ASIN patterns
  if (/(?:\/dp\/|\/gp\/product\/|\/gp\/aw\/d\/)[a-z0-9]{10}(?:[/?#]|$)/i.test(path)) {
    return true;
  }
  // Shopify product URL (including /collections/<handle>/products/<product-handle>)
  if (/\/products\/[^/?#]+/i.test(lowerPath)) {
    return true;
  }
  // Common single-product URL patterns across e-commerce platforms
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

export function isCategoryOrCollectionUrl(urlOrObj: string | URL): boolean {
  let urlObj: URL;
  try {
    urlObj = typeof urlOrObj === 'string' ? new URL(urlOrObj) : urlOrObj;
  } catch {
    return false;
  }

  if (isExplicitSingleProductUrl(urlObj)) {
    return false;
  }

  const lowerPath = urlObj.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const segments = lowerPath.split('/').filter(Boolean);

  // Bare homepage or locale-only homepage (e.g. /, /en, /en-us, /gb)
  if (segments.length === 0) return true;
  if (segments.length === 1 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0])) {
    return true;
  }

  // Known category / collection / search / directory path segments
  const categoryPathRegex =
    /^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:collections?|categor(?:y|ies)|product-category|product-tag|cat|c|b|s|search|browse|catalog(?:ue)?|departments?|brands?|tags?|market|deals|offers|sale|new-arrivals|bestsellers|best-sellers|gp\/bestsellers|gp\/browse|gp\/new-releases|store\/category|shop\/category)(?:\/|$)/i;
  if (categoryPathRegex.test(lowerPath)) {
    return true;
  }

  // Sweetwater category paths like /c590--Singing_Bowls
  if (/^\/c\d+(?:--|-|\/|$)/i.test(lowerPath)) {
    return true;
  }

  // Bare index pages without a specific item slug
  if (/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:products|items|shop|store|all|all-products)$/i.test(lowerPath)) {
    return true;
  }

  // Search / browse query parameters (without an explicit product path)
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

function getJsonLdTypes(obj: any): string[] {
  if (!obj || typeof obj !== 'object') return [];
  const raw = obj['@type'];
  if (Array.isArray(raw)) return raw.map((t) => String(t).toLowerCase());
  if (typeof raw === 'string') return [raw.toLowerCase()];
  return [];
}

function isCategoryOrCollectionHtml(
  urlObj: URL,
  html: string,
  jsonLdObjects: any[],
  productLd: any
): boolean {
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
      const elems = o.itemListElement;
      return Array.isArray(elems) && elems.length >= 2;
    }
    return false;
  });

  const ogType = (extractMeta(html, 'og:type') || '').toLowerCase();
  const isOgProduct = ogType === 'product' || ogType === 'og:product' || ogType === 'product.item';

  // Multiple top-level Product schemas on one page strongly indicate a product grid/category page
  if (productLdCount >= 3 && !isExplicitSingleProductUrl(urlObj)) {
    return true;
  }

  // CollectionPage / SearchResultsPage / ItemList without a standalone single Product schema
  if (hasCollectionLd && !productLd && !isOgProduct && !isExplicitSingleProductUrl(urlObj)) {
    return true;
  }

  // Canonical URL points to a category/collection path
  const canonicalMatch =
    html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  if (canonicalMatch?.[1]) {
    try {
      const canonicalUrl = new URL(decodeHtmlEntities(canonicalMatch[1]), urlObj.origin);
      if (isCategoryOrCollectionUrl(canonicalUrl) && !productLd && !isOgProduct) {
        return true;
      }
    } catch {}
  }

  // Amazon search results grid marker
  if (/data-component-type=["']s-search-result["']/i.test(html) && !isExplicitSingleProductUrl(urlObj)) {
    return true;
  }

  // Multiple Microdata Product cards without a single Product JSON-LD
  if (!productLd && !isOgProduct && !isExplicitSingleProductUrl(urlObj)) {
    const microdataProducts = html.match(/itemtype=["']https?:\/\/schema\.org\/Product["']/gi);
    if (microdataProducts && microdataProducts.length >= 4) {
      return true;
    }
  }

  return false;
}

function isBlockedOrGenericTitle(title: string, hostname: string): boolean {
  const clean = title.trim().toLowerCase();
  if (!clean || clean.length < 2) return true;
  const hostBare = hostname.toLowerCase().replace(/^www\./, '');
  if (clean === hostBare || clean === hostname.toLowerCase()) return true;
  return /^(amazon(?:\.[a-z.]+)?|etsy|thomann|sweetwater|just a moment\.{0,3}|attention required!?.*|access denied.*|robot check|captcha|sorry!? something went wrong!?|page not found|404(?:\s+not found)?|403(?:\s+forbidden)?|error|blocked|security check|verify you are human|pardon our interruption.*)$/i.test(
    clean
  );
}

function isBlockedOrGenericDescription(desc: string): boolean {
  const clean = desc.trim().toLowerCase();
  if (!clean || clean.length < 4) return true;
  return /enter the characters you see below|make sure you['’]?re not a robot|enable javascript and cookies to continue|access to this page has been denied|checking if the site connection is secure/i.test(
    clean
  );
}

const CURRENCY_SYMBOL_PREFIX_REGEX = /^(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|CHF|[$€£¥₹])/i;

const CURRENCY_SYMBOL_MAP: Record<string, string> = {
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

function currencyCodeFromSymbol(sym: string): string | undefined {
  const s = sym.trim().toUpperCase();
  if (s === '$') return undefined; // Ambiguous without context (USD/CAD/AUD); preserve '$' symbol directly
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

function parseNumericPrice(rawAmount: string | number): { num: number; detectedSymbol: string; detectedIso?: string } | null {
  const str = String(rawAmount ?? '').trim();
  if (!str) return null;

  let normalized = str.replace(/\s+/g, '');
  let detectedSymbol = '';
  let detectedIso: string | undefined;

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

  // Strip trailing currency symbols (e.g. "89,90€" or "120kr")
  const trailingSymMatch = normalized.match(/([$€£¥₹])$/);
  if (trailingSymMatch) {
    if (!detectedSymbol) detectedSymbol = trailingSymMatch[1];
    normalized = normalized.slice(0, -1);
  }

  // Normalize European decimal commas (e.g. "89,90" -> "89.90", "1.299,99" -> "1299.99") vs thousands commas ("1,299.99")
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

function formatPriceWithCurrency(rawAmount: string | number, rawCurrency?: string | null): string {
  const parsed = parseNumericPrice(rawAmount);
  if (!parsed) return '';

  const { num, detectedSymbol, detectedIso } = parsed;
  const explicitFromAmount = detectedIso || currencyCodeFromSymbol(detectedSymbol);
  const currency = (explicitFromAmount || rawCurrency || '')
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

function detectPageCurrency(html: string): string | undefined {
  if (!html) return undefined;
  const fromMeta =
    extractMeta(html, 'product:price:currency') ||
    extractMeta(html, 'og:price:currency') ||
    extractMicrodataContent(html, 'priceCurrency');
  if (fromMeta && /^[A-Za-z]{3}$/.test(fromMeta.trim())) {
    return fromMeta.trim().toUpperCase();
  }

  // Shopify storefront currency JSON (strictly reads active storefront currency without converting)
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

interface ExtractedOfferPriceSummary {
  minAmount: string | number;
  minNum: number;
  maxNum: number;
  currency?: string;
  isRange: boolean;
}

function collectOfferPrices(
  offers: any,
  entries: Array<{ amount: string | number; num: number; currency?: string }>,
  state: { isRange: boolean }
): void {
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

function extractOfferPriceSummary(
  productLd: any,
  jsonLdObjects: any[]
): ExtractedOfferPriceSummary | null {
  const entries: Array<{ amount: string | number; num: number; currency?: string }> = [];
  const state = { isRange: false };

  const productCandidates: any[] = [];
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

  // Keep prices in the primary currency so we never mix currencies across offers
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

function extractVisiblePriceRange(
  html: string,
  visibleText: string,
  pageCurrency?: string
): { formattedMin: string; minNum: number; isRange: boolean } | null {
  // 1. WooCommerce / structured price range element (excluding <del> strike-through sale prices)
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

  // 2. Visible page text explicit range ("$49.00 – $129.00" or "From $49.00" / "Starting from $49.00")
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
      // Avoid matching shipping promos like "Free shipping from $50"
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

function parseStrictRating(raw: any): number | null {
  if (raw === undefined || raw === null) return null;
  const str = String(raw).trim().replace(',', '.');
  if (!str) return null;
  const num = parseFloat(str);
  if (!Number.isFinite(num) || num <= 0 || num > 5) return null;
  return Math.round(num * 100) / 100;
}

function parseStrictCount(raw: any): number | null {
  if (raw === undefined || raw === null) return null;
  const cleaned = String(raw).replace(/[^\d]/g, '');
  if (!cleaned) return null;
  const num = parseInt(cleaned, 10);
  if (!Number.isFinite(num) || num <= 0) return null;
  return num;
}

function extractMicrodataContent(html: string, itemprop: string): string | null {
  if (!html) return null;
  const patterns = [
    new RegExp(`<meta[^>]+itemprop=["']${itemprop}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+itemprop=["']${itemprop}["']`, 'i'),
    new RegExp(`<[^>]+itemprop=["']${itemprop}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<[^>]+itemprop=["']${itemprop}["'][^>]*>([^<]{1,120})<`, 'i'),
  ];
  for (const rx of patterns) {
    const m = html.match(rx);
    if (m && m[1] && m[1].trim()) {
      return decodeHtmlEntities(m[1].trim());
    }
  }
  return null;
}

function extractJsonLdAggregateRating(
  productLd: any,
  jsonLdObjects: any[]
): { rating: number | null; reviewsCount: number | null } {
  let rating: number | null = null;
  let reviewsCount: number | null = null;

  const inspectAgg = (agg: any) => {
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

function extractWidgetRatingAndReviews(
  html: string,
  visibleText: string
): { rating: number | null; reviewsCount: number | null } {
  let rating: number | null = null;
  let reviewsCount: number | null = null;

  if (html) {
    // 1. Common review widget HTML attributes (Judge.me, Loox, Yotpo, Okendo, Stamped, Shopify SPR, Reviews.io, Trustpilot)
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

    // 2. Embedded JSON payloads from review widgets (Yotpo, Okendo, Judge.me, Shopify reviews metafield)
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

    // 3. Visible aria-labels & Amazon review element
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

  // 4. Visible page text fallbacks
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

type ActiveDropdownCategory =
  | 'sound_healing'
  | 'audio_headphones'
  | 'audio_speakers_dacs'
  | 'incense_smudge'
  | 'atmosphere_altar'
  | 'ritual_bundles'
  | 'apparel_fabrics'
  | 'crystals'
  | 'books';

function detectProductCategory(title: string, description: string): ActiveDropdownCategory {
  const titleLower = (title || '').toLowerCase();
  const descLower = (description || '').toLowerCase();

  const scores: Record<ActiveDropdownCategory, number> = {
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

  const addMatches = (
    cat: ActiveDropdownCategory,
    patterns: RegExp[],
    titleWeight: number,
    descWeight: number
  ) => {
    for (const rx of patterns) {
      if (rx.test(titleLower)) scores[cat] += titleWeight;
      if (descWeight > 0 && rx.test(descLower)) scores[cat] += descWeight;
    }
  };

  const isSoundInstrumentTitle =
    /\b(?:singing\s+bowls?|tibetan\s+(?:singing\s+)?bowls?|himalayan\s+(?:singing\s+)?bowls?|crystal\s+(?:singing\s+)?bowls?|quartz\s+(?:singing\s+)?bowls?|full\s+moon\s+bowls?|sound\s+bowls?|meditation\s+bowls?|tuning\s+forks?|wind\s+chimes?|energy\s+chimes?|bar\s+chimes?|koshi\b|zaphir\b|chimes?|tingshas?|ting-shas?|gongs?|handpans?|tongue\s+drums?|kalimbas?|rainsticks?|shruti\s+box(?:es)?|didgeridoos?|singing\s+pyramids?)\b/i.test(
      titleLower
    );

  // 1. Sound Healing (Singing Bowls, Chimes, Tuning Forks)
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

  // 2. Audiophile & Studio Headphones
  addMatches(
    'audio_headphones',
    [
      /\b(?:headphones?|earphones?|earbuds?|in-ear\s+monitors?|iems?|headsets?)\b/,
      /\b(?:open-back\s+headphones?|closed-back\s+headphones?|studio\s+headphones?|planar\s+magnetic)\b/,
    ],
    10,
    2
  );

  // 3. Acoustic Speakers, DACs & Transducers
  addMatches(
    'audio_speakers_dacs',
    [
      /\b(?:speakers?|subwoofers?|soundbars?|studio\s+monitors?|bookshelf\s+speakers?)\b/,
      /\b(?:dac|dacs|digital-to-analog|amplifiers?|headphone\s+amps?|preamps?|audio\s+interfaces?|transducers?|turntables?)\b/,
    ],
    10,
    2
  );

  // 4. Sacred Incense, Resins, Smudges & Censers
  addMatches(
    'incense_smudge',
    [
      /\b(?:incense(?:\s+sticks?|\s+cones?|\s+burners?|\s+holders?)?|backflow\s+incense|censers?)\b/,
      /\b(?:smudge(?:\s+sticks?|\s+bundles?)?|white\s+sage|palo\s+santo|frankincense|myrrh|copal\s+resin|sandalwood\s+(?:incense|sticks?|cones?)|resin\s+incense)\b/,
    ],
    10,
    2
  );

  // 5. Grounding Apparel & Organic Fabrics
  addMatches(
    'apparel_fabrics',
    [
      /\b(?:t-shirts?|shirts?|hoodies?|sweatshirts?|shawls?|robes?|kimonos?|ponchos?|apparel|clothing|scarf|scarves)\b/,
      /\b(?:meditation\s+(?:shawls?|wraps?|robes?|blankets?)|organic\s+(?:cotton|linen)\s+(?:shirt|tee|hoodie|blanket|shawl|throw)|grounding\s+(?:sheets?|socks?|footwear|shoes?)|throws?|blankets?)\b/,
    ],
    10,
    2
  );

  // 6. Crystals, Gemstones & Mineral Resonators (do not steal Crystal/Quartz Singing Bowls)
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

  // 7. Meditation & Sound Bath Bundles (explicit bundles/kits only; never bare "set" or "pack")
  addMatches(
    'ritual_bundles',
    [
      /\b(?:ritual\s+bundles?|meditation\s+bundles?|sound\s+bath\s+bundles?|gift\s+bundles?|wellness\s+bundles?)\b/,
      /\b(?:starter\s+kits?|meditation\s+kits?|ritual\s+kits?|smudge\s+kits?|chakra\s+healing\s+kits?)\b/,
    ],
    9,
    2
  );

  // 8. Acoustic Science & Healing Literature
  addMatches(
    'books',
    [
      /\b(?:hardcover|paperback|audiobook|e-?book|treatise|workbook|handbook|textbook|field\s+guide|monograph|anthology)\b/,
      /\bbooks?\b(?!\s+(?:a\s+session|now|appointment|consultation|your\s+session))/,
    ],
    9,
    1
  );

  // 9. Sanctuary Atmosphere, Altar & Sacred Geometry (strict genuine altar/decor items ONLY)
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
    // Bare "altar" only counts when in the product title itself
    addMatches('atmosphere_altar', [/\baltar\b/], 7, 0);
  }

  let bestCategory: ActiveDropdownCategory = 'sound_healing';
  let bestScore = 0;

  const priorityOrder: ActiveDropdownCategory[] = [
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

/**
 * Fetch and extract Affiliate Product metadata strictly from real values on the fetched page.
 * Never invents defaults, placeholders, stock images, prices, ratings, or review counts.
 */
export async function fetchProductMetadata(targetUrl: string): Promise<FetchedProductData> {
  const urlObj = validateSafeUrl(targetUrl);
  const hostname = urlObj.hostname;
  const partner = detectPartner(hostname);

  // Guard 1: Check initial URL before fetching
  if (isCategoryOrCollectionUrl(urlObj)) {
    return {
      url: targetUrl,
      title: '',
      tagline: '',
      description: '',
      price: '',
      category: 'sound_healing',
      partner,
      rating: null,
      reviewsCount: null,
      photos: [],
      image: '',
      pros: [],
      sampleReviews: [],
      verifiedFields: {
        title: false,
        price: false,
        description: false,
        images: false,
        rating: false,
        reviewsCount: false,
      },
      isCategoryPage: true,
      categoryWarning: CATEGORY_PAGE_WARNING,
    };
  }

  let html = '';
  let resolvedTargetUrl = urlObj.href;
  let fetchNotice: string | undefined;

  try {
    const { response: res, finalUrl } = await safeFetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(9000),
    });
    if (finalUrl && finalUrl.startsWith('http')) {
      resolvedTargetUrl = finalUrl;
    }
    if (res.ok) {
      html = await readResponseTextWithLimit(res);
    } else {
      fetchNotice = `Source page returned HTTP ${res.status}. Only verified fields found on the page are populated.`;
    }
  } catch (err) {
    console.warn(`[AffiliateFetcher] Direct HTML fetch failed for ${targetUrl}:`, err);
    fetchNotice = 'Could not read the full page HTML directly. Missing fields are left empty.';
  }

  // Guard 2: Check final redirected URL (e.g. shortened link that resolves to a category/search page)
  let resolvedUrlObj = urlObj;
  try {
    resolvedUrlObj = new URL(resolvedTargetUrl);
  } catch {}
  if (isCategoryOrCollectionUrl(resolvedUrlObj)) {
    return {
      url: targetUrl,
      title: '',
      tagline: '',
      description: '',
      price: '',
      category: 'sound_healing',
      partner: detectPartner(resolvedUrlObj.hostname),
      rating: null,
      reviewsCount: null,
      photos: [],
      image: '',
      pros: [],
      sampleReviews: [],
      verifiedFields: {
        title: false,
        price: false,
        description: false,
        images: false,
        rating: false,
        reviewsCount: false,
      },
      isCategoryPage: true,
      categoryWarning: CATEGORY_PAGE_WARNING,
    };
  }

  // Optional Shopify Public Product JSON API (strictly real structured product data for /products/<handle>)
  let shopifyProduct: any = null;
  if (resolvedUrlObj.pathname.includes('/products/')) {
    try {
      const shopifyHandle = resolvedUrlObj.pathname.split('/products/')[1]?.split(/[/?#]/)[0];
      if (shopifyHandle) {
        const shopifyJsonUrl = `${resolvedUrlObj.origin}/products/${shopifyHandle}.json`;
        const { response: sRes } = await safeFetch(shopifyJsonUrl, {
          headers: {
            Accept: 'application/json',
            'User-Agent':
              'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          },
          signal: AbortSignal.timeout(3500),
        });
        if (sRes.ok) {
          const sData: any = await sRes.json();
          if (sData?.product && typeof sData.product === 'object') {
            shopifyProduct = sData.product;
          }
        }
      }
    } catch {}
  }

  // 1. JSON-LD Product / ProductGroup Extraction
  const jsonLdObjects = html ? extractJsonLd(html) : [];
  const productLd =
    jsonLdObjects.find((o) => getJsonLdTypes(o).includes('product')) ||
    jsonLdObjects.find((o) => getJsonLdTypes(o).includes('productgroup'));

  // Guard 3: Check HTML / JSON-LD structure for category / collection / search listing pages
  if (!shopifyProduct && isCategoryOrCollectionHtml(resolvedUrlObj, html, jsonLdObjects, productLd)) {
    return {
      url: targetUrl,
      title: '',
      tagline: '',
      description: '',
      price: '',
      category: 'sound_healing',
      partner: detectPartner(resolvedUrlObj.hostname, { html, productLd, shopifyProduct, jsonLdObjects }),
      rating: null,
      reviewsCount: null,
      photos: [],
      image: '',
      pros: [],
      sampleReviews: [],
      verifiedFields: {
        title: false,
        price: false,
        description: false,
        images: false,
        rating: false,
        reviewsCount: false,
      },
      isCategoryPage: true,
      categoryWarning: CATEGORY_PAGE_WARNING,
    };
  }

  const visibleText = html ? stripHtmlToVisibleText(html) : '';

  // 2. Title Extraction (strictly from JSON-LD, Shopify JSON, Open Graph, or visible page text)
  let rawTitle =
    (typeof productLd?.name === 'string' ? productLd.name : '') ||
    (typeof shopifyProduct?.title === 'string' ? shopifyProduct.title : '') ||
    extractMeta(html, 'og:title') ||
    extractMeta(html, 'twitter:title') ||
    '';

  if (!rawTitle && html) {
    const amazonTitleMatch = html.match(/<span[^>]+id=["']productTitle["'][^>]*>([\s\S]*?)<\/span>/i);
    if (amazonTitleMatch?.[1]) {
      rawTitle = stripHtmlToVisibleText(amazonTitleMatch[1]);
    }
  }
  if (!rawTitle && html) {
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1Match?.[1]) {
      rawTitle = stripHtmlToVisibleText(h1Match[1]);
    }
  }
  if (!rawTitle && html) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1]) {
      rawTitle = stripHtmlToVisibleText(titleMatch[1]);
    }
  }

  let title = decodeHtmlEntities(rawTitle || '')
    .replace(/^Amazon\.com\s*:\s*/i, '')
    .replace(/\s*:\s*Amazon\.com.*$/i, '')
    .replace(/\s*\|\s*Thomann.*$/i, '')
    .replace(/\s*\|\s*Etsy.*$/i, '')
    .replace(/\s*\|\s*Sweetwater.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (isBlockedOrGenericTitle(title, resolvedUrlObj.hostname)) {
    title = '';
  }

  // 3. Description Extraction (strictly from JSON-LD, Shopify JSON, Open Graph/Meta, or visible page text)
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

  if (isBlockedOrGenericDescription(description)) {
    description = '';
  }

  // 4. Price Extraction (strictly from JSON-LD, Shopify JSON, Meta, Microdata, or visible page text — NEVER invented or converted)
  let priceStr = '';
  let extractedMinPriceNum: number | null = null;
  let isPriceRange = false;
  let originalPriceStr: string | undefined = undefined;

  const pageCurrency = detectPageCurrency(html);

  // 4a. JSON-LD offers (including AggregateOffer, multi-offer arrays, and ProductGroup variants)
  const ldOfferSummary = extractOfferPriceSummary(productLd, jsonLdObjects);
  if (ldOfferSummary) {
    const formatted = formatPriceWithCurrency(ldOfferSummary.minAmount, ldOfferSummary.currency || pageCurrency);
    if (formatted) {
      priceStr = formatted;
      extractedMinPriceNum = ldOfferSummary.minNum;
      isPriceRange = ldOfferSummary.isRange;
    }
  }

  // 4b. Shopify product JSON (inspect ALL variants to detect multi-variant starting price)
  if (Array.isArray(shopifyProduct?.variants) && shopifyProduct.variants.length > 0) {
    const variantPrices = shopifyProduct.variants
      .map((v: any) => {
        const parsed = v?.price !== undefined && v?.price !== null ? parseNumericPrice(v.price) : null;
        return parsed ? { raw: v.price, num: parsed.num, compareAt: v.compare_at_price } : null;
      })
      .filter(Boolean) as Array<{ raw: string | number; num: number; compareAt?: string | number }>;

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
        // If JSON-LD only emitted one offer while Shopify has multiple variant prices, use the verified lowest variant price as "Starting from"
        const formatted = formatPriceWithCurrency(minV.raw, ldOfferSummary?.currency || pageCurrency);
        if (formatted) {
          priceStr = formatted;
          extractedMinPriceNum = minV.num;
          isPriceRange = true;
        }
      }

      if (!isPriceRange && minV.compareAt) {
        const comp = formatPriceWithCurrency(minV.compareAt, ldOfferSummary?.currency || pageCurrency);
        if (comp && comp !== priceStr) {
          originalPriceStr = comp;
        }
      }
    }
  }

  // 4c. Open Graph / product meta tags & microdata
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

  // 4d. Check visible price range or "From ..." markup (either to populate price or confirm a range for the extracted minimum)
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

  // 4e. Known visible product price markup (e.g. Amazon a-offscreen / priceblock)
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

  // 4f. Visible page text single currency price (only stripped visible text, never raw scripts)
  if (!priceStr && visibleText) {
    const visiblePriceMatch = visibleText.match(/(CA\$|A\$|NZ\$|US\$|HK\$|S\$|R\$|[$€£¥₹])\s*(\d{1,5}(?:[.,]\d{3})*(?:[.,]\d{2}))\b/);
    if (visiblePriceMatch) {
      priceStr = formatPriceWithCurrency(`${visiblePriceMatch[1]}${visiblePriceMatch[2]}`, pageCurrency);
    }
  }

  if (priceStr && isPriceRange && !/^starting\s+from\b/i.test(priceStr)) {
    priceStr = `Starting from ${priceStr}`;
  }

  // 5. Images Extraction (strictly real URLs found on the fetched page / Shopify JSON — NEVER stock photos)
  const rawPhotos: string[] = [];
  const pushPhoto = (candidate: string | null | undefined) => {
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
    if (!rawPhotos.includes(resolved)) {
      rawPhotos.push(resolved);
    }
  };

  // 5a. Shopify product images
  if (Array.isArray(shopifyProduct?.images)) {
    for (const item of shopifyProduct.images) {
      pushPhoto(typeof item === 'string' ? item : item?.src);
    }
  }

  // 5b. JSON-LD Product images
  if (productLd?.image) {
    const ldImages = Array.isArray(productLd.image) ? productLd.image : [productLd.image];
    for (const img of ldImages) {
      const u = typeof img === 'string' ? img : img?.url || img?.contentUrl;
      pushPhoto(u);
    }
  }

  // 5c. Open Graph & Twitter Card images
  for (const prop of ['og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src']) {
    pushPhoto(extractMeta(html, prop));
  }

  // 5d. High-res product image attributes actually present in the fetched HTML (e.g. Amazon gallery JSON / Microdata)
  if (html) {
    const hiResMatches = html.matchAll(/"hiRes"\s*:\s*"(https?:\/\/[^"]+)"/g);
    for (const m of hiResMatches) {
      pushPhoto(m[1]);
      if (rawPhotos.length >= 12) break;
    }

    const oldHiresMatches = html.matchAll(/data-old-hires=["'](https?:\/\/[^"']+)["']/gi);
    for (const m of oldHiresMatches) {
      pushPhoto(m[1]);
      if (rawPhotos.length >= 12) break;
    }

    const dynamicImgMatch = html.match(/data-a-dynamic-image=["'](\{[^"']+\})["']/i);
    if (dynamicImgMatch?.[1]) {
      try {
        const parsed = JSON.parse(decodeHtmlEntities(dynamicImgMatch[1]));
        if (parsed && typeof parsed === 'object') {
          for (const imgKey of Object.keys(parsed)) {
            pushPhoto(imgKey);
            if (rawPhotos.length >= 12) break;
          }
        }
      } catch {}
    }

    const itempropImg = extractMicrodataContent(html, 'image');
    if (itempropImg) pushPhoto(itempropImg);
  }

  // 5e. Fallback to visible <img> tags in fetched HTML ONLY if structured sources found zero images
  if (rawPhotos.length === 0 && html) {
    const imgTags = html.matchAll(/<img\b[^>]+>/gi);
    for (const match of imgTags) {
      const tag = match[0];
      if (/(?:logo|icon|avatar|badge|payment|visa|mastercard|paypal|flag|captcha)/i.test(tag)) {
        continue;
      }
      const srcMatch =
        tag.match(/\b(?:data-src|data-lazy-src|src)=["']([^"']+)["']/i);
      if (srcMatch?.[1]) {
        pushPhoto(srcMatch[1]);
        if (rawPhotos.length >= 8) break;
      }
    }
  }

  const photos = rawPhotos.slice(0, 12);

  // 6. Rating & Review Count Extraction (strictly from JSON-LD aggregateRating, Microdata, review widgets, or visible page text — NEVER defaulted)
  const ldRating = extractJsonLdAggregateRating(productLd, jsonLdObjects);
  let rating: number | null = ldRating.rating;
  let reviewsCount: number | null = ldRating.reviewsCount;

  // 6b. Microdata
  if (rating === null && html) {
    rating = parseStrictRating(extractMicrodataContent(html, 'ratingValue'));
  }
  if (reviewsCount === null && html) {
    reviewsCount =
      parseStrictCount(extractMicrodataContent(html, 'reviewCount')) ??
      parseStrictCount(extractMicrodataContent(html, 'ratingCount'));
  }

  // 6c. Common review widgets (Judge.me, Loox, Yotpo, Okendo, Stamped, Shopify SPR, WooCommerce, etc.) & visible page text
  if (rating === null || reviewsCount === null) {
    const widgetStats = extractWidgetRatingAndReviews(html, visibleText);
    if (rating === null && widgetStats.rating !== null) {
      rating = widgetStats.rating;
    }
    if (reviewsCount === null && widgetStats.reviewsCount !== null) {
      reviewsCount = widgetStats.reviewsCount;
    }
  }

  // Category match from extracted product title and description (never defaults to Altar unless it genuinely fits)
  const category = detectProductCategory(title, description);

  const verifiedFields: ProductVerifiedFields = {
    title: Boolean(title),
    price: Boolean(priceStr),
    description: Boolean(description),
    images: photos.length > 0,
    rating: rating !== null,
    reviewsCount: reviewsCount !== null,
  };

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
    partner: detectPartner(resolvedUrlObj.hostname, { html, productLd, shopifyProduct, jsonLdObjects }),
    rating,
    reviewsCount,
    photos,
    image: photos[0] || '',
    pros: [],
    sampleReviews: [],
    verifiedFields,
    isCategoryPage: false,
    fetchNotice,
    wasFallback: !html && !shopifyProduct,
  };
}

const NON_ARTICLE_PAGE_WARNING =
  'This does not look like an article. Paste a specific article link.';

const BLOCKED_ARTICLE_PAGE_WARNING =
  'Could not read this page (blocked). Paste the title, authors and abstract manually or try another link.';

const ARTICLE_FETCH_ERROR_WARNING =
  'Could not read this page. Paste the details manually or try another link.';

const ARTICLE_FETCH_TIMEOUT_MS = 20_000;

function isExplicitSingleArticleUrl(urlObj: URL): boolean {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.replace(/\/+$/, '') || '/';
  const lowerPath = path.toLowerCase();

  // PubMed / PMC single article links (e.g. pubmed.ncbi.nlm.nih.gov/31221443/ or /pubmed/31221443 or /articles/PMC123456)
  if (host.includes('pubmed.ncbi.nlm.nih.gov') && /^\/\d{1,12}(?:\/[^/?#]+)?$/i.test(path)) {
    return true;
  }
  if (/^\/pubmed\/\d{1,12}(?:\/|$)/i.test(lowerPath)) return true;
  if (
    /\/pmc\/articles\/pmc\d+/i.test(lowerPath) ||
    (host.includes('pmc.') && /^\/articles\/pmc\d+/i.test(lowerPath)) ||
    (host.includes('europepmc.org') && /\/(?:article\/pmc|articles)\/pmc\d+/i.test(lowerPath))
  ) {
    return true;
  }

  // DOI resolver or inline DOI path
  if (host === 'doi.org' || host === 'dx.doi.org') {
    return /^\/10\.\d{4,9}\/\S+/i.test(path);
  }
  if (/\/doi\/(?:abs\/|full\/|epdf\/|pdf\/)?10\.\d{4,9}\//i.test(path)) return true;

  // Guard against listing/category/tag/pagination subpaths under article/blog prefixes
  if (
    /\/(?:categor(?:y|ies)|tags?|topics?|subjects?|archive|archives|search|page|author|authors|feed|rss)(?:\/|$)/i.test(
      lowerPath
    )
  ) {
    return false;
  }

  // Common scholarly & publication single-article patterns
  if (
    /\/articles\/[^/?#]+/i.test(lowerPath) ||
    /\/article\/[^/?#]+/i.test(lowerPath) ||
    /\/abs\/[^/?#]+/i.test(lowerPath) ||
    /\/science\/article\/[^/?#]+/i.test(lowerPath) ||
    /\/content\/[^/?#]+\/[^/?#]+/i.test(lowerPath) ||
    /\/p\/[^/?#]+/i.test(lowerPath) ||
    /\/@[^/?#]+\/[^/?#]+/i.test(lowerPath) ||
    /\/\d{4}\/\d{2}\/[^/?#]+/i.test(lowerPath) ||
    /\/(?:blog|post|posts|paper|papers|study|studies|research|publication|publications|journal)\/[^/?#]+/i.test(
      lowerPath
    )
  ) {
    return true;
  }

  return false;
}

export function isNonArticleUrl(urlObj: URL): boolean {
  if (isExplicitSingleArticleUrl(urlObj)) return false;

  const lowerPath = urlObj.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const segments = lowerPath.split('/').filter(Boolean);

  // Root homepage or bare locale homepage (/en, /en-us)
  if (segments.length === 0) return true;
  if (segments.length === 1 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0])) {
    return true;
  }

  // Bare index/listing/section root paths
  const bareListingRoots = new Set([
    'articles',
    'article',
    'blog',
    'blogs',
    'news',
    'posts',
    'post',
    'papers',
    'paper',
    'research',
    'science',
    'studies',
    'study',
    'publications',
    'journals',
    'journal',
    'archive',
    'archives',
    'library',
    'topics',
    'subjects',
    'categories',
    'category',
    'tags',
    'tag',
    'authors',
    'author',
    'search',
    'browse',
    'explore',
    'discover',
    'trending',
    'latest',
    'popular',
    'featured',
    'home',
    'index',
    'index.html',
    'about',
    'contact',
    'shop',
    'store',
    'products',
    'collections',
  ]);
  if (segments.length === 1 && bareListingRoots.has(segments[0])) {
    return true;
  }
  if (
    segments.length === 2 &&
    /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0]) &&
    bareListingRoots.has(segments[1])
  ) {
    return true;
  }

  // Category, tag, topic, archive, search, author directory, or paginated listing paths
  if (
    /(?:^|\/)(?:categor(?:y|ies)|tags?|topics?|subjects?|sections?|channels?|collections?|archives?|search|browse|directory|authors?|contributors?|page|pages|feed|rss)(?:\/|$)/i.test(
      lowerPath
    )
  ) {
    return true;
  }

  // Date-only archive paths (/2024 or /2024/05)
  if (/^\/\d{4}(?:\/\d{1,2})?$/.test(lowerPath)) {
    return true;
  }

  // Search / listing query params (e.g. pubmed.ncbi.nlm.nih.gov/?term=432hz)
  const sp = urlObj.searchParams;
  if (
    sp.has('term') ||
    sp.has('q') ||
    sp.has('query') ||
    sp.has('search') ||
    sp.has('search_query') ||
    sp.has('k') ||
    (sp.has('s') && (lowerPath === '/' || lowerPath === '/s' || lowerPath.includes('search')))
  ) {
    return true;
  }

  return false;
}

function isNonArticleHtml(
  urlObj: URL,
  html: string,
  jsonLdObjects: any[],
  articleLd: any
): boolean {
  if (!html) return false;

  const isPubMedHost = urlObj.hostname.toLowerCase().includes('pubmed.ncbi.nlm.nih.gov');
  const hasPubMedArticleHeading =
    isPubMedHost && /<h1[^>]+class=["'][^"']*heading-title[^"']*["']/i.test(html);
  const hasPubMedSearchResults =
    isPubMedHost &&
    (/class=["'][^"']*docsum-content[^"']*["']/i.test(html) ||
      /id=["']search-results["']/i.test(html)) &&
    !hasPubMedArticleHeading;
  if (hasPubMedSearchResults) return true;

  const ogType = (extractMeta(html, 'og:type') || '').toLowerCase();
  const hasCitationTitle = Boolean(
    extractMeta(html, 'citation_title') ||
      extractMeta(html, 'DC.Title') ||
      extractMeta(html, 'dc.title')
  );
  const hasSingleArticleSignal =
    Boolean(articleLd) ||
    ogType === 'article' ||
    hasCitationTitle ||
    hasPubMedArticleHeading;

  const hasListingLd = jsonLdObjects.some((o) => {
    const types = getJsonLdTypes(o);
    if (
      types.includes('collectionpage') ||
      types.includes('searchresultspage') ||
      types.includes('blog') ||
      types.includes('offercatalog')
    ) {
      return true;
    }
    if (types.includes('itemlist')) {
      return Array.isArray(o.itemListElement) && o.itemListElement.length >= 2;
    }
    return false;
  });

  if (hasListingLd && !hasSingleArticleSignal && !isExplicitSingleArticleUrl(urlObj)) {
    return true;
  }

  // Canonical link points to a homepage / category / listing URL without article signals
  const canonicalMatch =
    html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  if (canonicalMatch?.[1]) {
    try {
      const canonicalUrl = new URL(decodeHtmlEntities(canonicalMatch[1]), urlObj.origin);
      if (isNonArticleUrl(canonicalUrl) && !hasSingleArticleSignal) {
        return true;
      }
    } catch {}
  }

  // Multiple <article> cards on a page without single-article structured metadata => listing/category page
  if (!hasSingleArticleSignal && !isExplicitSingleArticleUrl(urlObj)) {
    const articleTags = html.match(/<article\b/gi);
    if (articleTags && articleTags.length >= 3) {
      return true;
    }
  }

  return false;
}

function isBotOrCookieWallTitle(title: string): boolean {
  const clean = decodeHtmlEntities(title || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!clean) return false;
  return /(?:cookies?\s+must\s+be\s+enabled|checking\s+your\s+browser|recaptcha|just\s+a\s+moment|access\s+denied|attention\s+required!?\s*\|\s*cloudflare|verify\s+you\s+are\s+human|are\s+you\s+a\s+robot|robot\s+check|enable\s+javascript\s+and\s+cookies|pardon\s+our\s+interruption|security\s+check|ddos\s+protection)/i.test(
    clean
  );
}

function extractBodyVisibleText(html: string): string {
  if (!html) return '';
  const bodyMatch = html.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const source = bodyMatch?.[1] ?? html;
  return stripHtmlToVisibleText(source).replace(/\s+/g, ' ').trim();
}

function isBotOrCookieWallPage(
  html: string,
  rawTitleCandidates: string[],
  httpStatus: number | null,
  hasStructuredArticleMeta: boolean
): boolean {
  // 1. Explicit bot / cookie wall titles
  for (const candidate of rawTitleCandidates) {
    if (candidate && isBotOrCookieWallTitle(candidate)) {
      return true;
    }
  }

  // 2. Explicit HTTP block statuses without verified structured article metadata
  if (
    httpStatus !== null &&
    (httpStatus === 401 || httpStatus === 403 || httpStatus === 429 || httpStatus === 503) &&
    !hasStructuredArticleMeta
  ) {
    return true;
  }

  if (!html) return false;

  const bodyText = extractBodyVisibleText(html);

  // 3. Explicit bot / cookie wall challenge markers in page markup/text
  if (!hasStructuredArticleMeta) {
    const hasChallengeMarkup =
      /(?:cf-browser-verification|\/cdn-cgi\/challenge-platform|id=["']challenge-form["']|class=["'][^"']*g-recaptcha[^"']*["'])/i.test(
        html
      );
    const hasWallBodyText =
      bodyText.length < 1500 &&
      /(?:cookies?\s+must\s+be\s+enabled|checking\s+your\s+browser|just\s+a\s+moment|access\s+denied|enable\s+javascript\s+and\s+cookies|verify\s+you\s+are\s+human|complete\s+the\s+captcha|enter\s+the\s+characters\s+you\s+see\s+below)/i.test(
        bodyText
      );
    if (hasChallengeMarkup || hasWallBodyText) {
      return true;
    }

    // 4. Page has almost no visible text (empty JS/bot/cookie shell)
    if (bodyText.length < 150) {
      return true;
    }
  }

  return false;
}

function isInvalidArticleTitle(title: string, hostname: string): boolean {
  const clean = title.trim().toLowerCase();
  if (!clean || clean.length < 4) return true;
  // Never treat a bare numeric ID (such as a PubMed ID "31221443") as a title
  if (/^\d+$/.test(clean)) return true;
  if (isBotOrCookieWallTitle(clean)) return true;
  const hostBare = hostname.toLowerCase().replace(/^www\./, '');
  if (clean === hostBare || clean === hostname.toLowerCase()) return true;
  return /^(pubmed|ncbi|pmc|nature|sciencedirect|springer|wiley|arxiv|biorxiv|substack|medium|home|just a moment\.{0,3}|attention required!?.*|access denied.*|robot check|captcha|sorry!? something went wrong!?|page not found|404(?:\s+not found)?|403(?:\s+forbidden)?|error|blocked|security check|verify you are human)$/i.test(
    clean
  );
}

function isBoilerplateAbstract(text: string): boolean {
  const clean = text.trim().toLowerCase();
  if (!clean || clean.length < 25) return true;
  return /pubmed comprises more than|national library of medicine|skip to main content|enter the characters you see below|make sure you['’]?re not a robot|enable javascript and cookies to continue|access to this page has been denied|checking if the site connection is secure|cookies help us deliver our services/i.test(
    clean
  );
}

function cleanAuthorName(raw: string): string {
  const cleaned = decodeHtmlEntities(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/^by\s+/i, '')
    .replace(/[;,\s]+$/, '')
    .trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 100) return '';
  if (/^https?:\/\//i.test(cleaned) || /@/.test(cleaned) || /^\d+$/.test(cleaned)) return '';
  if (
    /^(?:admin|administrator|editor|editorial|editorial\s+team|staff|unknown|anonymous|n\/a|none|pubmed|ncbi|nih|author|contributor|authorized\s+contributing\s+scholar)$/i.test(
      cleaned
    )
  ) {
    return '';
  }
  return cleaned;
}

function extractArticleAuthors(html: string, articleLd: any): string[] {
  const authors: string[] = [];
  const seen = new Set<string>();
  const addAuthor = (raw: unknown) => {
    if (typeof raw !== 'string') return;
    const cleaned = cleanAuthorName(raw);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      authors.push(cleaned);
    }
  };

  // 1. PubMed full author names in visible DOM (<a class="full-name">Diletta Calamassi</a>)
  if (html) {
    const pubmedFullNames = html.matchAll(
      /<a[^>]+class=["'][^"']*\bfull-name\b[^"']*["'][^>]*>([^<]{2,100})<\/a>/gi
    );
    for (const m of pubmedFullNames) {
      addAuthor(m[1]);
    }
  }

  // 2. Academic citation meta tags (citation_author can appear multiple times)
  if (authors.length === 0 && html) {
    for (const a of extractAllMeta(html, 'citation_author')) {
      addAuthor(a);
    }
  }

  // 3. Semicolon-separated citation_authors (used by PubMed when full-name links are absent)
  if (authors.length === 0 && html) {
    const combined = extractMeta(html, 'citation_authors');
    if (combined) {
      for (const part of combined.split(';')) {
        addAuthor(part);
      }
    }
  }

  // 4. JSON-LD author(s)
  if (authors.length === 0 && articleLd?.author) {
    const rawAuthors = Array.isArray(articleLd.author) ? articleLd.author : [articleLd.author];
    for (const item of rawAuthors) {
      if (typeof item === 'string') {
        addAuthor(item);
      } else if (item && typeof item === 'object') {
        const types = getJsonLdTypes(item);
        // Prefer Person or untyped author objects; skip Organization publishers when looking for human authors
        if (!types.includes('organization')) {
          if (typeof item.name === 'string') addAuthor(item.name);
          else if (typeof item.givenName === 'string' && typeof item.familyName === 'string') {
            addAuthor(`${item.givenName} ${item.familyName}`);
          }
        }
      }
    }
  }

  // 5. Dublin Core & standard HTML author meta tags
  if (authors.length === 0 && html) {
    for (const tagName of ['DC.Creator', 'dc.creator', 'author', 'article:author', 'parsely-author']) {
      for (const val of extractAllMeta(html, tagName)) {
        addAuthor(val);
      }
      if (authors.length > 0) break;
    }
  }

  // 6. Microdata itemprop="author"
  if (authors.length === 0 && html) {
    const microAuthor = extractMicrodataContent(html, 'author');
    if (microAuthor) addAuthor(microAuthor);
  }

  return authors.slice(0, 20);
}

function normalizeArticleDate(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  // ISO timestamp -> YYYY-MM-DD without inventing or shifting dates
  const isoMatch = cleaned.match(/^(\d{4}-\d{2}-\d{2})(?:T|\s|$)/);
  if (isoMatch) return isoMatch[1];
  // YYYY/MM/DD -> YYYY-MM-DD
  const slashMatch = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slashMatch) {
    return `${slashMatch[1]}-${slashMatch[2].padStart(2, '0')}-${slashMatch[3].padStart(2, '0')}`;
  }
  if (cleaned.length > 40) return '';
  return cleaned;
}

function extractVerifiedDoi(html: string, articleLd: any): string {
  const cleanDoi = (raw: string | null | undefined): string => {
    if (!raw || typeof raw !== 'string') return '';
    const m = decodeHtmlEntities(raw).match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/);
    if (!m) return '';
    return m[0].replace(/[.,;)\]]+$/, '');
  };

  if (html) {
    for (const metaKey of ['citation_doi', 'prism.doi', 'DC.Identifier', 'dc.identifier', 'bepress_citation_doi']) {
      for (const val of extractAllMeta(html, metaKey)) {
        const d = cleanDoi(val);
        if (d) return d;
      }
    }
  }

  // JSON-LD identifier / sameAs
  if (articleLd) {
    const ids = Array.isArray(articleLd.identifier)
      ? articleLd.identifier
      : articleLd.identifier
        ? [articleLd.identifier]
        : [];
    for (const id of ids) {
      const candidate = typeof id === 'string' ? id : id?.value;
      const d = cleanDoi(candidate);
      if (d) return d;
    }
    const sameAs = Array.isArray(articleLd.sameAs)
      ? articleLd.sameAs
      : articleLd.sameAs
        ? [articleLd.sameAs]
        : [];
    for (const s of sameAs) {
      const d = cleanDoi(typeof s === 'string' ? s : '');
      if (d) return d;
    }
  }

  if (html) {
    // PubMed DOI span / link
    const pubmedDoiSpan = html.match(/<span[^>]+class=["'][^"']*citation-doi[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (pubmedDoiSpan?.[1]) {
      const d = cleanDoi(stripHtmlToVisibleText(pubmedDoiSpan[1]));
      if (d) return d;
    }
    const pubmedDoiLink = html.match(/data-ga-action=["']DOI["'][^>]*>([\s\S]*?)<\/a>/i);
    if (pubmedDoiLink?.[1]) {
      const d = cleanDoi(stripHtmlToVisibleText(pubmedDoiLink[1]));
      if (d) return d;
    }

    // Explicit doi.org link
    const doiOrgMatch = html.match(/https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/[^\s"'<>]+)/i);
    if (doiOrgMatch?.[1]) {
      const d = cleanDoi(doiOrgMatch[1]);
      if (d) return d;
    }

    // Explicit "doi: 10...." in visible text
    const visibleText = stripHtmlToVisibleText(html);
    const visibleDoi = visibleText.match(/\bdoi\s*:\s*(10\.\d{4,9}\/[^\s,;)<>]+)/i);
    if (visibleDoi?.[1]) {
      const d = cleanDoi(visibleDoi[1]);
      if (d) return d;
    }
  }

  return '';
}

function extractArticleAbstract(html: string, articleLd: any): string {
  const candidates: string[] = [];

  if (html) {
    // 1. PubMed real abstract container (#eng-abstract / .abstract-content)
    const pubmedAbstractMatch =
      html.match(/<div[^>]+id=["']eng-abstract["'][^>]*>([\s\S]*?)<\/div>/i) ||
      html.match(/<div[^>]+class=["'][^"']*abstract-content[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (pubmedAbstractMatch?.[1]) {
      candidates.push(stripHtmlToVisibleText(pubmedAbstractMatch[1]));
    }

    // 2. Common scholarly abstract containers (Nature, Springer, Wiley, Frontiers, PMC, arXiv)
    const scholarlyContainers = [
      /<section[^>]+(?:id|class)=["'][^"']*\babstract\b[^"']*["'][^>]*>([\s\S]*?)<\/section>/i,
      /<div[^>]+(?:id|class)=["'][^"']*(?:article-abstract|abstractSection|Abs1-content)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
      /<blockquote[^>]+class=["'][^"']*abstract[^"']*["'][^>]*>([\s\S]*?)<\/blockquote>/i,
    ];
    for (const rx of scholarlyContainers) {
      const m = html.match(rx);
      if (m?.[1]) {
        candidates.push(stripHtmlToVisibleText(m[1]));
      }
    }

    // 3. Explicit abstract meta tags
    for (const key of ['citation_abstract', 'DC.Description', 'dc.description', 'dcterms.abstract']) {
      const val = extractMeta(html, key);
      if (val) candidates.push(stripHtmlToVisibleText(val));
    }
  }

  // 4. JSON-LD abstract / description
  if (typeof articleLd?.abstract === 'string') {
    candidates.push(stripHtmlToVisibleText(articleLd.abstract));
  }
  if (typeof articleLd?.description === 'string') {
    candidates.push(stripHtmlToVisibleText(articleLd.description));
  }

  // 5. OpenGraph / HTML meta description (strictly filtered for boilerplate)
  if (html) {
    for (const key of ['og:description', 'description', 'twitter:description']) {
      const val = extractMeta(html, key);
      if (val) candidates.push(stripHtmlToVisibleText(val));
    }
  }

  for (const raw of candidates) {
    const cleaned = decodeHtmlEntities(raw)
      .replace(/^abstract\s*:?\s*/i, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 2500);
    if (cleaned && !isBoilerplateAbstract(cleaned)) {
      return cleaned;
    }
  }

  return '';
}

function extractPubMedId(urlObj: URL): string | null {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.replace(/\/+$/, '');
  if (host === 'pubmed.ncbi.nlm.nih.gov' || host.endsWith('.pubmed.ncbi.nlm.nih.gov')) {
    const m = path.match(/^\/(\d{1,12})(?:\/|$)/);
    if (m?.[1]) return m[1];
  }
  if (host.includes('ncbi.nlm.nih.gov')) {
    const m = path.match(/^\/pubmed\/(\d{1,12})(?:\/|$)/i);
    if (m?.[1]) return m[1];
  }
  return null;
}

function extractPmcId(urlObj: URL): string | null {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname;
  if (
    host === 'pmc.ncbi.nlm.nih.gov' ||
    host.includes('ncbi.nlm.nih.gov') ||
    host === 'europepmc.org' ||
    host.endsWith('.europepmc.org')
  ) {
    const m = path.match(/\/(?:pmc\/articles|articles|article\/pmc)\/(pmc\d{1,12})(?:\/|$)/i);
    if (m?.[1]) return m[1].toUpperCase();
  }
  return null;
}

function stripXmlText(fragment: string): string {
  if (!fragment) return '';
  return decodeHtmlEntities(
    fragment
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/<[^>]+>/g, ' ')
  )
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanDoiString(raw: string | null | undefined): string {
  if (!raw || typeof raw !== 'string') return '';
  const m = decodeHtmlEntities(raw).match(/10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+/);
  if (!m) return '';
  return m[0].replace(/[.,;)\]]+$/, '');
}

function formatPubMedXmlDate(pubDateXml: string): string {
  if (!pubDateXml) return '';
  const year = stripXmlText(pubDateXml.match(/<Year\b[^>]*>([\s\S]*?)<\/Year>/i)?.[1] || '');
  const monthRaw = stripXmlText(pubDateXml.match(/<Month\b[^>]*>([\s\S]*?)<\/Month>/i)?.[1] || '');
  const dayRaw = stripXmlText(pubDateXml.match(/<Day\b[^>]*>([\s\S]*?)<\/Day>/i)?.[1] || '');
  const season = stripXmlText(pubDateXml.match(/<Season\b[^>]*>([\s\S]*?)<\/Season>/i)?.[1] || '');
  const medlineDate = stripXmlText(pubDateXml.match(/<MedlineDate\b[^>]*>([\s\S]*?)<\/MedlineDate>/i)?.[1] || '');

  const monthMap: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    may: '05',
    jun: '06',
    jul: '07',
    aug: '08',
    sep: '09',
    oct: '10',
    nov: '11',
    dec: '12',
  };

  if (year && monthRaw && dayRaw) {
    const mNum = /^\d{1,2}$/.test(monthRaw)
      ? monthRaw.padStart(2, '0')
      : monthMap[monthRaw.slice(0, 3).toLowerCase()];
    if (mNum && /^\d{1,2}$/.test(dayRaw)) {
      return `${year}-${mNum}-${dayRaw.padStart(2, '0')}`;
    }
    return `${year} ${monthRaw} ${dayRaw}`.trim();
  }
  if (year && monthRaw) return `${year} ${monthRaw}`.trim();
  if (year && season) return `${year} ${season}`.trim();
  if (medlineDate) return medlineDate;
  return year;
}

function classifyArticleCategory(title: string, summary: string): FetchedArticleData['category'] {
  const fullText = `${title} ${summary}`.toLowerCase();
  if (/\b(?:brainwave|eeg|alpha|theta|delta|gamma)\b/.test(fullText)) return 'brainwaves';
  if (/\b(?:solfeggio|528\s*hz|chakra)\b/.test(fullText)) return 'solfeggio';
  if (/\b(?:sleep|rem|insomnia|bedtime)\b/.test(fullText)) return 'sleep';
  if (/\b(?:protocol|breathwork|breathing\s+routine)\b/.test(fullText)) return 'protocols';
  if (/\b(?:headphone|speaker|dac|transducer|audio\s+gear)\b/.test(fullText)) return 'audio';
  return 'science';
}

function buildArticleResult(
  targetUrl: string,
  fields: {
    title: string;
    authors: string[];
    journal: string;
    publishedDate: string;
    doi: string;
    summary: string;
    heroImage?: string;
    isNonArticlePage?: boolean;
    isBlockedPage?: boolean;
    articleWarning?: string;
    fetchNotice?: string;
    wasFallback?: boolean;
  }
): FetchedArticleData {
  const { title, authors, journal, publishedDate, doi, summary } = fields;
  const verifiedFields: ArticleVerifiedFields = {
    title: Boolean(title),
    authors: authors.length > 0,
    journal: Boolean(journal),
    publishedDate: Boolean(publishedDate),
    doi: Boolean(doi),
    abstract: Boolean(summary),
  };

  return {
    url: targetUrl,
    title,
    subtitle: '',
    category: classifyArticleCategory(title, summary),
    publishedDate,
    readTimeMinutes: summary ? Math.max(2, Math.min(15, Math.round(summary.length / 220))) : 0,
    authors,
    author: {
      name: authors.join(', '),
      role: '',
      credentials: '',
      affiliations: '',
      bio: '',
      avatar: '',
    },
    sourceCitation: {
      workTitle: title,
      publication: journal,
      yearOrDate: publishedDate,
      doiOrArchive: doi,
      copyrightNotice: '',
    },
    summary,
    keyTakeaways: [],
    tags: [],
    content: summary ? [{ heading: 'Abstract', body: [summary] }] : [],
    heroImage: fields.heroImage || '',
    verifiedFields,
    isNonArticlePage: Boolean(fields.isNonArticlePage),
    isBlockedPage: Boolean(fields.isBlockedPage),
    articleWarning: fields.articleWarning,
    fetchNotice: fields.fetchNotice,
    wasFallback: Boolean(fields.wasFallback),
  };
}

function parsePubMedEfetchXml(xml: string, targetUrl: string): FetchedArticleData | null {
  const articleBlock =
    xml.match(/<PubmedArticle\b[^>]*>([\s\S]*?)<\/PubmedArticle>/i)?.[1] ||
    xml.match(/<PubmedBookArticle\b[^>]*>([\s\S]*?)<\/PubmedBookArticle>/i)?.[1];
  if (!articleBlock) return null;

  // Strip <ReferenceList> so we never accidentally pull a cited reference's DOI or title
  const articleWithoutRefs = articleBlock.replace(/<ReferenceList\b[^>]*>[\s\S]*?<\/ReferenceList>/gi, '');

  // 1. Title
  const rawTitle =
    stripXmlText(articleWithoutRefs.match(/<ArticleTitle\b[^>]*>([\s\S]*?)<\/ArticleTitle>/i)?.[1] || '') ||
    stripXmlText(articleWithoutRefs.match(/<BookTitle\b[^>]*>([\s\S]*?)<\/BookTitle>/i)?.[1] || '');
  const title = isInvalidArticleTitle(rawTitle, 'pubmed.ncbi.nlm.nih.gov') ? '' : rawTitle;

  // 2. Authors
  const authors: string[] = [];
  const seenAuthors = new Set<string>();
  const authorListBlock = articleWithoutRefs.match(/<AuthorList\b[^>]*>([\s\S]*?)<\/AuthorList>/i)?.[1] || '';
  for (const m of authorListBlock.matchAll(/<Author\b([^>]*)>([\s\S]*?)<\/Author>/gi)) {
    const attrs = m[1] || '';
    if (/ValidYN=["']N["']/i.test(attrs)) continue;
    const body = m[2] || '';
    const foreName = stripXmlText(body.match(/<ForeName\b[^>]*>([\s\S]*?)<\/ForeName>/i)?.[1] || '');
    const lastName = stripXmlText(body.match(/<LastName\b[^>]*>([\s\S]*?)<\/LastName>/i)?.[1] || '');
    const initials = stripXmlText(body.match(/<Initials\b[^>]*>([\s\S]*?)<\/Initials>/i)?.[1] || '');
    const collective = stripXmlText(body.match(/<CollectiveName\b[^>]*>([\s\S]*?)<\/CollectiveName>/i)?.[1] || '');

    let fullName = '';
    if (foreName && lastName) fullName = `${foreName} ${lastName}`;
    else if (lastName && initials) fullName = `${lastName} ${initials}`;
    else if (lastName) fullName = lastName;
    else if (collective) fullName = collective;

    const cleaned = cleanAuthorName(fullName);
    if (cleaned && !seenAuthors.has(cleaned.toLowerCase())) {
      seenAuthors.add(cleaned.toLowerCase());
      authors.push(cleaned);
    }
    if (authors.length >= 20) break;
  }

  // 3. Journal
  const journalBlock = articleWithoutRefs.match(/<Journal\b[^>]*>([\s\S]*?)<\/Journal>/i)?.[1] || '';
  const journal =
    stripXmlText(journalBlock.match(/<Title\b[^>]*>([\s\S]*?)<\/Title>/i)?.[1] || '') ||
    stripXmlText(journalBlock.match(/<ISOAbbreviation\b[^>]*>([\s\S]*?)<\/ISOAbbreviation>/i)?.[1] || '') ||
    stripXmlText(
      articleWithoutRefs.match(/<MedlineJournalInfo\b[^>]*>[\s\S]*?<MedlineTA\b[^>]*>([\s\S]*?)<\/MedlineTA>/i)?.[1] ||
        ''
    ) ||
    stripXmlText(articleWithoutRefs.match(/<PublisherName\b[^>]*>([\s\S]*?)<\/PublisherName>/i)?.[1] || '');

  // 4. Publication Date
  const pubDateXml =
    journalBlock.match(/<PubDate\b[^>]*>([\s\S]*?)<\/PubDate>/i)?.[1] ||
    articleWithoutRefs.match(/<PubDate\b[^>]*>([\s\S]*?)<\/PubDate>/i)?.[1] ||
    articleWithoutRefs.match(/<ArticleDate\b[^>]*>([\s\S]*?)<\/ArticleDate>/i)?.[1] ||
    '';
  const publishedDate = normalizeArticleDate(formatPubMedXmlDate(pubDateXml));

  // 5. DOI
  const pubmedDataBlock = articleWithoutRefs.match(/<PubmedData\b[^>]*>([\s\S]*?)<\/PubmedData>/i)?.[1] || '';
  const doi =
    cleanDoiString(
      pubmedDataBlock.match(/<ArticleId\b[^>]*IdType=["']doi["'][^>]*>([\s\S]*?)<\/ArticleId>/i)?.[1] || ''
    ) ||
    cleanDoiString(
      articleWithoutRefs.match(/<ELocationID\b[^>]*EIdType=["']doi["'][^>]*>([\s\S]*?)<\/ELocationID>/i)?.[1] || ''
    ) ||
    cleanDoiString(
      articleWithoutRefs.match(/<ArticleId\b[^>]*IdType=["']doi["'][^>]*>([\s\S]*?)<\/ArticleId>/i)?.[1] || ''
    );

  // 6. Abstract (supports structured multi-part <AbstractText Label="..."> sections)
  const abstractBlock = articleWithoutRefs.match(/<Abstract\b[^>]*>([\s\S]*?)<\/Abstract>/i)?.[1] || '';
  const abstractParts: string[] = [];
  for (const m of abstractBlock.matchAll(/<AbstractText\b([^>]*)>([\s\S]*?)<\/AbstractText>/gi)) {
    const attrs = m[1] || '';
    const labelRaw = attrs.match(/\bLabel=["']([^"']+)["']/i)?.[1] || '';
    const label = decodeHtmlEntities(labelRaw).trim();
    const text = stripXmlText(m[2] || '');
    if (!text) continue;
    if (
      label &&
      label.toUpperCase() !== 'UNASSIGNED' &&
      !text.toLowerCase().startsWith(`${label.toLowerCase()}:`)
    ) {
      abstractParts.push(`${label}: ${text}`);
    } else {
      abstractParts.push(text);
    }
  }
  let summary = abstractParts.join('\n\n').trim().slice(0, 4000);
  if (summary && isBoilerplateAbstract(summary)) {
    summary = '';
  }

  return buildArticleResult(targetUrl, {
    title,
    authors,
    journal,
    publishedDate,
    doi,
    summary,
  });
}

async function fetchPubMedViaEutils(pmid: string, targetUrl: string): Promise<FetchedArticleData> {
  const eutilsUrl = `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/efetch.fcgi?db=pubmed&id=${encodeURIComponent(pmid)}&retmode=xml`;
  try {
    const { response: res } = await safeFetch(eutilsUrl, {
      headers: {
        'User-Agent': 'Aura432Hz-Sanctuary/1.0 (+https://www.aura432hz.com)',
        Accept: 'application/xml, text/xml;q=0.9, */*;q=0.8',
      },
      signal: AbortSignal.timeout(ARTICLE_FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      return buildArticleResult(targetUrl, {
        title: '',
        authors: [],
        journal: '',
        publishedDate: '',
        doi: '',
        summary: '',
        isBlockedPage: true,
        fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
        wasFallback: true,
      });
    }

    const xml = await readResponseTextWithLimit(res);
    const parsed = parsePubMedEfetchXml(xml, targetUrl);
    if (!parsed) {
      return buildArticleResult(targetUrl, {
        title: '',
        authors: [],
        journal: '',
        publishedDate: '',
        doi: '',
        summary: '',
        isBlockedPage: true,
        fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
        wasFallback: true,
      });
    }
    return parsed;
  } catch (err) {
    console.warn(`[ArticleFetcher] NCBI E-utilities fetch failed for PMID ${pmid}:`, err);
    return buildArticleResult(targetUrl, {
      title: '',
      authors: [],
      journal: '',
      publishedDate: '',
      doi: '',
      summary: '',
      isBlockedPage: true,
      fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
      wasFallback: true,
    });
  }
}

async function fetchPmcViaEuropePmc(pmcid: string, targetUrl: string): Promise<FetchedArticleData> {
  const apiUrl = `https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=PMCID:${encodeURIComponent(pmcid)}&resultType=core&format=json`;
  try {
    const { response: res } = await safeFetch(apiUrl, {
      headers: {
        'User-Agent': 'Aura432Hz-Sanctuary/1.0 (+https://www.aura432hz.com)',
        Accept: 'application/json',
      },
      signal: AbortSignal.timeout(ARTICLE_FETCH_TIMEOUT_MS),
    });

    if (!res.ok) {
      return buildArticleResult(targetUrl, {
        title: '',
        authors: [],
        journal: '',
        publishedDate: '',
        doi: '',
        summary: '',
        isBlockedPage: true,
        fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
        wasFallback: true,
      });
    }

    const rawText = await readResponseTextWithLimit(res);
    const payload = JSON.parse(rawText);
    const results: any[] = Array.isArray(payload?.resultList?.result) ? payload.resultList.result : [];
    const rec =
      results.find((r) => typeof r?.pmcid === 'string' && r.pmcid.toUpperCase() === pmcid) || results[0];

    if (!rec || typeof rec !== 'object') {
      return buildArticleResult(targetUrl, {
        title: '',
        authors: [],
        journal: '',
        publishedDate: '',
        doi: '',
        summary: '',
        isBlockedPage: true,
        fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
        wasFallback: true,
      });
    }

    // 1. Title
    const rawTitle = typeof rec.title === 'string' ? stripXmlText(rec.title) : '';
    const title = isInvalidArticleTitle(rawTitle, 'pmc.ncbi.nlm.nih.gov') ? '' : rawTitle;

    // 2. Authors (prefer full firstName + lastName over abbreviated fullName like "Dubey P")
    const authors: string[] = [];
    const seenAuthors = new Set<string>();
    const addAuthor = (raw: unknown) => {
      if (typeof raw !== 'string') return;
      const cleaned = cleanAuthorName(raw);
      if (!cleaned) return;
      const key = cleaned.toLowerCase();
      if (!seenAuthors.has(key)) {
        seenAuthors.add(key);
        authors.push(cleaned);
      }
    };

    const authorEntries = Array.isArray(rec.authorList?.author) ? rec.authorList.author : [];
    for (const a of authorEntries) {
      if (!a || typeof a !== 'object') continue;
      if (typeof a.firstName === 'string' && a.firstName.trim() && typeof a.lastName === 'string' && a.lastName.trim()) {
        addAuthor(`${a.firstName} ${a.lastName}`);
      } else if (typeof a.fullName === 'string' && a.fullName.trim()) {
        addAuthor(a.fullName);
      } else if (typeof a.lastName === 'string' && a.lastName.trim()) {
        addAuthor(a.lastName);
      } else if (typeof a.collectiveName === 'string' && a.collectiveName.trim()) {
        addAuthor(a.collectiveName);
      }
      if (authors.length >= 20) break;
    }
    if (authors.length === 0 && typeof rec.authorString === 'string') {
      for (const part of rec.authorString.replace(/\.$/, '').split(',')) {
        addAuthor(part);
        if (authors.length >= 20) break;
      }
    }

    // 3. Journal
    const rawJournal =
      (typeof rec.journalInfo?.journal?.title === 'string' ? rec.journalInfo.journal.title : '') ||
      (typeof rec.journalInfo?.journal?.medlineAbbreviation === 'string'
        ? rec.journalInfo.journal.medlineAbbreviation
        : '') ||
      (typeof rec.journalTitle === 'string' ? rec.journalTitle : '') ||
      (typeof rec.bookOrReportDetails?.publisher === 'string' ? rec.bookOrReportDetails.publisher : '');
    const journal = stripXmlText(rawJournal);

    // 4. Publication Date
    const rawDate =
      (typeof rec.firstPublicationDate === 'string' ? rec.firstPublicationDate : '') ||
      (typeof rec.journalInfo?.printPublicationDate === 'string' ? rec.journalInfo.printPublicationDate : '') ||
      (typeof rec.journalInfo?.dateOfPublication === 'string' ? rec.journalInfo.dateOfPublication : '') ||
      (rec.pubYear ? String(rec.pubYear) : '');
    const publishedDate = normalizeArticleDate(rawDate);

    // 5. DOI
    const doi = cleanDoiString(typeof rec.doi === 'string' ? rec.doi : '');

    // 6. Abstract (format structured <h4> section labels cleanly)
    let summary = '';
    if (typeof rec.abstractText === 'string' && rec.abstractText.trim()) {
      const formattedHtml = rec.abstractText.replace(
        /<h[1-6][^>]*>([\s\S]*?)<\/h[1-6]>/gi,
        (_, heading) => `\n${stripXmlText(heading)}: `
      );
      const cleanedAbs = stripHtmlToVisibleText(formattedHtml)
        .replace(/^abstract\s*:?\s*/i, '')
        .replace(/[ \t]+/g, ' ')
        .replace(/\n\s*\n+/g, '\n\n')
        .trim()
        .slice(0, 4000);
      if (cleanedAbs && !isBoilerplateAbstract(cleanedAbs)) {
        summary = cleanedAbs;
      }
    }

    return buildArticleResult(targetUrl, {
      title,
      authors,
      journal,
      publishedDate,
      doi,
      summary,
    });
  } catch (err) {
    console.warn(`[ArticleFetcher] Europe PMC API fetch failed for ${pmcid}:`, err);
    return buildArticleResult(targetUrl, {
      title: '',
      authors: [],
      journal: '',
      publishedDate: '',
      doi: '',
      summary: '',
      isBlockedPage: true,
      fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
      wasFallback: true,
    });
  }
}

/**
 * Fetch and extract Science / Research Article metadata strictly from the fetched page.
 * Uses NCBI E-utilities for PubMed links and Europe PMC REST API for PMC links.
 * Detects bot / cookie walls and never invents titles, authors, journals, dates, DOIs, abstracts, subtitles, or license lines.
 */
export async function fetchArticleMetadata(targetUrl: string): Promise<FetchedArticleData> {
  const urlObj = validateSafeUrl(targetUrl);

  const emptyResult = (
    overrides: Partial<FetchedArticleData> = {}
  ): FetchedArticleData => ({
    ...buildArticleResult(targetUrl, {
      title: '',
      authors: [],
      journal: '',
      publishedDate: '',
      doi: '',
      summary: '',
    }),
    ...overrides,
  });

  // Guard 1: Check initial URL before fetching
  if (isNonArticleUrl(urlObj)) {
    return emptyResult({
      isNonArticlePage: true,
      articleWarning: NON_ARTICLE_PAGE_WARNING,
    });
  }

  // Official API path 1: PubMed -> NCBI E-utilities (efetch, db=pubmed, retmode=xml)
  const initialPmid = extractPubMedId(urlObj);
  if (initialPmid) {
    return fetchPubMedViaEutils(initialPmid, targetUrl);
  }

  // Official API path 2: PMC -> Europe PMC REST API
  const initialPmcid = extractPmcId(urlObj);
  if (initialPmcid) {
    return fetchPmcViaEuropePmc(initialPmcid, targetUrl);
  }

  let html = '';
  let resolvedTargetUrl = urlObj.href;
  let httpStatus: number | null = null;
  let fetchNotice: string | undefined;

  try {
    const { response: res, finalUrl } = await safeFetch(targetUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(ARTICLE_FETCH_TIMEOUT_MS),
    });
    httpStatus = res.status;
    if (finalUrl && finalUrl.startsWith('http')) {
      resolvedTargetUrl = finalUrl;
    }
    if (res.ok) {
      html = await readResponseTextWithLimit(res);
    } else {
      // Read error body too so bot/cookie walls on 403/429/503 are reliably identified
      try {
        html = await readResponseTextWithLimit(res, 256 * 1024);
      } catch {}
      fetchNotice = ARTICLE_FETCH_ERROR_WARNING;
    }
  } catch (err) {
    console.warn(`[ArticleFetcher] Direct HTML fetch failed for ${targetUrl}:`, err);
    return emptyResult({
      isBlockedPage: true,
      fetchNotice: ARTICLE_FETCH_ERROR_WARNING,
      wasFallback: true,
    });
  }

  let resolvedUrlObj = urlObj;
  try {
    resolvedUrlObj = new URL(resolvedTargetUrl);
  } catch {}

  // Guard 2: Check final redirected URL
  if (isNonArticleUrl(resolvedUrlObj)) {
    return emptyResult({
      isNonArticlePage: true,
      articleWarning: NON_ARTICLE_PAGE_WARNING,
    });
  }

  // If a DOI or shortlink redirected to PubMed or PMC, use the official APIs
  const redirectedPmid = extractPubMedId(resolvedUrlObj);
  if (redirectedPmid) {
    return fetchPubMedViaEutils(redirectedPmid, targetUrl);
  }
  const redirectedPmcid = extractPmcId(resolvedUrlObj);
  if (redirectedPmcid) {
    return fetchPmcViaEuropePmc(redirectedPmcid, targetUrl);
  }

  const jsonLdObjects = html ? extractJsonLd(html) : [];
  const articleLd = jsonLdObjects.find((o) => {
    const types = getJsonLdTypes(o);
    return (
      types.includes('scholarlyarticle') ||
      types.includes('medicalscholarlyarticle') ||
      types.includes('article') ||
      types.includes('newsarticle') ||
      types.includes('blogposting') ||
      types.includes('techarticle') ||
      types.includes('report')
    );
  });

  // Collect raw title candidates before cleanup to check for bot/cookie walls
  const htmlTitleTag = html
    ? stripHtmlToVisibleText(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '')
    : '';
  const htmlH1Tag = html
    ? stripHtmlToVisibleText(html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '')
    : '';
  const citationTitleMeta = extractMeta(html, 'citation_title') || extractMeta(html, 'DC.Title') || extractMeta(html, 'dc.title') || '';
  const ogTitleMeta = extractMeta(html, 'og:title') || extractMeta(html, 'twitter:title') || '';
  const ldHeadline =
    (typeof articleLd?.headline === 'string' ? articleLd.headline : '') ||
    (typeof articleLd?.name === 'string' ? articleLd.name : '');

  const rawTitleCandidates = [citationTitleMeta, ldHeadline, ogTitleMeta, htmlH1Tag, htmlTitleTag].filter(Boolean);

  // 2. Authors, 5. DOI, 6. Abstract (pre-extracted to determine whether genuine structured article metadata exists)
  const authors = extractArticleAuthors(html, articleLd);
  const doi = extractVerifiedDoi(html, articleLd);
  const summary = extractArticleAbstract(html, articleLd);

  const hasStructuredArticleMeta = Boolean(
    ((citationTitleMeta && !isBotOrCookieWallTitle(citationTitleMeta)) ||
      (ldHeadline && !isBotOrCookieWallTitle(ldHeadline))) &&
      (Boolean(summary) || authors.length > 0 || Boolean(doi))
  );

  // Guard 3: Bot or cookie wall detection (must run before trusting any title or marking Title verified)
  if (isBotOrCookieWallPage(html, rawTitleCandidates, httpStatus, hasStructuredArticleMeta)) {
    return emptyResult({
      isBlockedPage: true,
      fetchNotice: BLOCKED_ARTICLE_PAGE_WARNING,
      wasFallback: true,
    });
  }

  // Guard 4: Check HTML / JSON-LD structure for home, category, search, or listing pages
  if (isNonArticleHtml(resolvedUrlObj, html, jsonLdObjects, articleLd)) {
    return emptyResult({
      isNonArticlePage: true,
      articleWarning: NON_ARTICLE_PAGE_WARNING,
    });
  }

  const isPubMed = resolvedUrlObj.hostname.toLowerCase().includes('pubmed.ncbi.nlm.nih.gov');

  // 1. Title Extraction (strictly from the page's own metadata/heading — NEVER from URL slug or PubMed ID)
  let rawTitle = citationTitleMeta || ldHeadline || '';

  if (!rawTitle && html) {
    const pubmedH1 = html.match(/<h1[^>]+class=["'][^"']*heading-title[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i);
    if (pubmedH1?.[1]) rawTitle = stripHtmlToVisibleText(pubmedH1[1]);
  }
  if (!rawTitle && html) {
    rawTitle = ogTitleMeta || '';
  }
  if (!rawTitle && html) {
    rawTitle = htmlH1Tag || '';
  }
  if (!rawTitle && html) {
    rawTitle = htmlTitleTag || '';
  }

  let title = decodeHtmlEntities(rawTitle || '')
    .replace(/\s*[-|–—]\s*PubMed.*$/i, '')
    .replace(/\s*[-|–—]\s*PMC.*$/i, '')
    .replace(/\s*\|\s*Nature.*$/i, '')
    .replace(/\s*\|\s*ScienceDirect.*$/i, '')
    .replace(/\s*-\s*NCBI.*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (isInvalidArticleTitle(title, resolvedUrlObj.hostname)) {
    title = '';
  }

  // 3. Journal / Publication Extraction (only real journal/publication from the page)
  let rawJournal =
    extractMeta(html, 'citation_journal_title') ||
    extractMeta(html, 'citation_journal_abbrev') ||
    extractMeta(html, 'prism.publicationName') ||
    extractMeta(html, 'DC.Source') ||
    extractMeta(html, 'dc.source') ||
    '';

  if (!rawJournal && html && isPubMed) {
    const journalBtn = html.match(
      /<button[^>]+id=["']full-view-journal-trigger["'][^>]*>([\s\S]*?)<\/button>/i
    );
    if (journalBtn?.[1]) {
      rawJournal = stripHtmlToVisibleText(journalBtn[1]);
    }
  }
  if (!rawJournal && articleLd) {
    rawJournal =
      (typeof articleLd.isPartOf?.name === 'string' ? articleLd.isPartOf.name : '') ||
      (typeof articleLd.publisher?.name === 'string' ? articleLd.publisher.name : '');
  }
  if (!rawJournal && html && !isPubMed) {
    rawJournal = extractMeta(html, 'og:site_name') || '';
  }

  let journal = decodeHtmlEntities(rawJournal || '').replace(/\s+/g, ' ').trim();
  if (
    !journal ||
    journal.length < 2 ||
    (isPubMed && /^pubmed(?:\s+central)?$/i.test(journal)) ||
    isBotOrCookieWallTitle(journal) ||
    /^(?:just a moment.*|access denied.*|404|error)$/i.test(journal)
  ) {
    journal = '';
  }

  // 4. Publication Date Extraction (strictly from the page — never defaulted to today)
  let rawDate =
    extractMeta(html, 'citation_publication_date') ||
    extractMeta(html, 'citation_date') ||
    extractMeta(html, 'citation_online_date') ||
    extractMeta(html, 'prism.publicationDate') ||
    extractMeta(html, 'DC.Date') ||
    extractMeta(html, 'dc.date') ||
    extractMeta(html, 'dcterms.issued') ||
    extractMeta(html, 'article:published_time') ||
    extractMeta(html, 'publish_date') ||
    extractMeta(html, 'pubdate') ||
    (typeof articleLd?.datePublished === 'string' ? articleLd.datePublished : '') ||
    (typeof articleLd?.dateCreated === 'string' ? articleLd.dateCreated : '') ||
    '';

  if (!rawDate && html && isPubMed) {
    const citMatch = html.match(/<span[^>]+class=["'][^"']*\bcit\b[^"']*["'][^>]*>([\s\S]*?)<\/span>/i);
    if (citMatch?.[1]) {
      const citText = stripHtmlToVisibleText(citMatch[1]);
      const datePart = citText.split(';')[0]?.replace(/\.$/, '').trim();
      if (datePart && /\b(?:19|20)\d{2}\b/.test(datePart)) {
        rawDate = datePart;
      }
    }
  }
  if (!rawDate && html) {
    const microDate = extractMicrodataContent(html, 'datePublished');
    if (microDate) rawDate = microDate;
  }
  if (!rawDate && html) {
    const timeMatch = html.match(/<time[^>]+datetime=["']([^"']+)["']/i);
    if (timeMatch?.[1]) rawDate = timeMatch[1];
  }

  const publishedDate = normalizeArticleDate(rawDate);

  // 7. Hero Image (strictly from page if present, never stock Unsplash fallback)
  const rawHero =
    (typeof articleLd?.image === 'string'
      ? articleLd.image
      : articleLd?.image?.url || (Array.isArray(articleLd?.image) ? articleLd.image[0]?.url || articleLd.image[0] : '')) ||
    extractMeta(html, 'og:image') ||
    extractMeta(html, 'twitter:image') ||
    '';
  const heroImage = resolveImageUrl(rawHero, resolvedUrlObj.origin) || '';

  return buildArticleResult(targetUrl, {
    title,
    authors,
    journal,
    publishedDate,
    doi,
    summary,
    heroImage,
    isNonArticlePage: false,
    isBlockedPage: false,
    fetchNotice,
    wasFallback: !html,
  });
}
