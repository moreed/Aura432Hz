/**
 * Cloudflare Worker Edge Science / Research Article Metadata Extractor
 * Strictly extracts only real values present on the fetched page (title, authors,
 * journal, publication date, DOI, and abstract). Never invents defaults, placeholders,
 * subtitles, author cards, license lines, or stock photos.
 * Zero global-scope I/O, timers, or randomness (Cloudflare Workers Error 10021 safe).
 */

const NON_ARTICLE_PAGE_WARNING =
  'This does not look like an article. Paste a specific article link.';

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
  const escaped = propertyOrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(`<meta[^>]+(?:property|name)=["']${escaped}["'][^>]+content=["']([^"']+)["']`, 'i'),
    new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${escaped}["']`, 'i'),
  ];
  for (const p of patterns) {
    const match = html.match(p);
    if (match && match[1]) return decodeHtmlEntities(match[1]);
  }
  return null;
}

function extractAllMeta(html, propertyOrName) {
  if (!html) return [];
  const escaped = propertyOrName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const results = [];
  const seen = new Set();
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

function isExplicitSingleArticleUrl(urlObj) {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.replace(/\/+$/, '') || '/';
  const lowerPath = path.toLowerCase();

  if (host.includes('pubmed.ncbi.nlm.nih.gov') && /^\/\d{5,10}(?:\/[^/?#]+)?$/i.test(path)) {
    return true;
  }
  if (/^\/pubmed\/\d{5,10}(?:\/|$)/i.test(lowerPath)) return true;
  if (/\/pmc\/articles\/pmc\d+/i.test(lowerPath) || (host.includes('pmc.') && /^\/articles\/pmc\d+/i.test(lowerPath))) {
    return true;
  }

  if (host === 'doi.org' || host === 'dx.doi.org') {
    return /^\/10\.\d{4,9}\/\S+/i.test(path);
  }
  if (/\/doi\/(?:abs\/|full\/|epdf\/|pdf\/)?10\.\d{4,9}\//i.test(path)) return true;

  if (
    /\/(?:categor(?:y|ies)|tags?|topics?|subjects?|archive|archives|search|page|author|authors|feed|rss)(?:\/|$)/i.test(
      lowerPath
    )
  ) {
    return false;
  }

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

const BARE_LISTING_ROOTS = new Set([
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

function isNonArticleUrl(urlObj) {
  if (isExplicitSingleArticleUrl(urlObj)) return false;

  const lowerPath = urlObj.pathname.toLowerCase().replace(/\/+$/, '') || '/';
  const segments = lowerPath.split('/').filter(Boolean);

  if (segments.length === 0) return true;
  if (segments.length === 1 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0])) return true;
  if (segments.length === 1 && BARE_LISTING_ROOTS.has(segments[0])) return true;
  if (
    segments.length === 2 &&
    /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0]) &&
    BARE_LISTING_ROOTS.has(segments[1])
  ) {
    return true;
  }

  if (
    /(?:^|\/)(?:categor(?:y|ies)|tags?|topics?|subjects?|sections?|channels?|collections?|archives?|search|browse|directory|authors?|contributors?|page|pages|feed|rss)(?:\/|$)/i.test(
      lowerPath
    )
  ) {
    return true;
  }

  if (/^\/\d{4}(?:\/\d{1,2})?$/.test(lowerPath)) return true;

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

function isNonArticleHtml(urlObj, html, jsonLdObjects, articleLd) {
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

  const canonicalMatch =
    html.match(/<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)["']/i) ||
    html.match(/<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical["']/i);
  if (canonicalMatch?.[1]) {
    try {
      const canonicalUrl = new URL(decodeHtmlEntities(canonicalMatch[1]), urlObj.origin);
      if (isNonArticleUrl(canonicalUrl) && !hasSingleArticleSignal) return true;
    } catch {}
  }

  if (!hasSingleArticleSignal && !isExplicitSingleArticleUrl(urlObj)) {
    const articleTags = html.match(/<article\b/gi);
    if (articleTags && articleTags.length >= 3) return true;
  }

  return false;
}

function isInvalidArticleTitle(title, hostname) {
  const clean = title.trim().toLowerCase();
  if (!clean || clean.length < 4) return true;
  if (/^\d+$/.test(clean)) return true;
  const hostBare = hostname.toLowerCase().replace(/^www\./, '');
  if (clean === hostBare || clean === hostname.toLowerCase()) return true;
  return /^(pubmed|ncbi|pmc|nature|sciencedirect|springer|wiley|arxiv|biorxiv|substack|medium|home|just a moment\.{0,3}|attention required!?.*|access denied.*|robot check|captcha|sorry!? something went wrong!?|page not found|404(?:\s+not found)?|403(?:\s+forbidden)?|error|blocked|security check|verify you are human)$/i.test(
    clean
  );
}

function isBoilerplateAbstract(text) {
  const clean = text.trim().toLowerCase();
  if (!clean || clean.length < 25) return true;
  return /pubmed comprises more than|national library of medicine|skip to main content|enter the characters you see below|make sure you['’]?re not a robot|enable javascript and cookies to continue|access to this page has been denied|checking if the site connection is secure|cookies help us deliver our services/i.test(
    clean
  );
}

function cleanAuthorName(raw) {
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

function extractArticleAuthors(html, articleLd) {
  const authors = [];
  const seen = new Set();
  const addAuthor = (raw) => {
    if (typeof raw !== 'string') return;
    const cleaned = cleanAuthorName(raw);
    if (!cleaned) return;
    const key = cleaned.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      authors.push(cleaned);
    }
  };

  if (html) {
    for (const m of html.matchAll(/<a[^>]+class=["'][^"']*\bfull-name\b[^"']*["'][^>]*>([^<]{2,100})<\/a>/gi)) {
      addAuthor(m[1]);
    }
  }

  if (authors.length === 0 && html) {
    for (const a of extractAllMeta(html, 'citation_author')) {
      addAuthor(a);
    }
  }

  if (authors.length === 0 && html) {
    const combined = extractMeta(html, 'citation_authors');
    if (combined) {
      for (const part of combined.split(';')) addAuthor(part);
    }
  }

  if (authors.length === 0 && articleLd?.author) {
    const rawAuthors = Array.isArray(articleLd.author) ? articleLd.author : [articleLd.author];
    for (const item of rawAuthors) {
      if (typeof item === 'string') {
        addAuthor(item);
      } else if (item && typeof item === 'object') {
        const types = getJsonLdTypes(item);
        if (!types.includes('organization')) {
          if (typeof item.name === 'string') addAuthor(item.name);
          else if (typeof item.givenName === 'string' && typeof item.familyName === 'string') {
            addAuthor(`${item.givenName} ${item.familyName}`);
          }
        }
      }
    }
  }

  if (authors.length === 0 && html) {
    for (const tagName of ['DC.Creator', 'dc.creator', 'author', 'article:author', 'parsely-author']) {
      for (const val of extractAllMeta(html, tagName)) addAuthor(val);
      if (authors.length > 0) break;
    }
  }

  if (authors.length === 0 && html) {
    const microAuthor = extractMicrodataContent(html, 'author');
    if (microAuthor) addAuthor(microAuthor);
  }

  return authors.slice(0, 20);
}

function normalizeArticleDate(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!cleaned) return '';
  const isoMatch = cleaned.match(/^(\d{4}-\d{2}-\d{2})(?:T|\s|$)/);
  if (isoMatch) return isoMatch[1];
  const slashMatch = cleaned.match(/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/);
  if (slashMatch) {
    return `${slashMatch[1]}-${slashMatch[2].padStart(2, '0')}-${slashMatch[3].padStart(2, '0')}`;
  }
  if (cleaned.length > 40) return '';
  return cleaned;
}

function extractVerifiedDoi(html, articleLd) {
  const cleanDoi = (raw) => {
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

  if (articleLd) {
    const ids = Array.isArray(articleLd.identifier)
      ? articleLd.identifier
      : articleLd.identifier
        ? [articleLd.identifier]
        : [];
    for (const id of ids) {
      const d = cleanDoi(typeof id === 'string' ? id : id?.value);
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
    const doiOrgMatch = html.match(/https?:\/\/(?:dx\.)?doi\.org\/(10\.\d{4,9}\/[^\s"'<>]+)/i);
    if (doiOrgMatch?.[1]) {
      const d = cleanDoi(doiOrgMatch[1]);
      if (d) return d;
    }
    const visibleText = stripHtmlToVisibleText(html);
    const visibleDoi = visibleText.match(/\bdoi\s*:\s*(10\.\d{4,9}\/[^\s,;)<>]+)/i);
    if (visibleDoi?.[1]) {
      const d = cleanDoi(visibleDoi[1]);
      if (d) return d;
    }
  }

  return '';
}

function extractArticleAbstract(html, articleLd) {
  const candidates = [];

  if (html) {
    const pubmedAbstractMatch =
      html.match(/<div[^>]+id=["']eng-abstract["'][^>]*>([\s\S]*?)<\/div>/i) ||
      html.match(/<div[^>]+class=["'][^"']*abstract-content[^"']*["'][^>]*>([\s\S]*?)<\/div>/i);
    if (pubmedAbstractMatch?.[1]) {
      candidates.push(stripHtmlToVisibleText(pubmedAbstractMatch[1]));
    }

    const scholarlyContainers = [
      /<section[^>]+(?:id|class)=["'][^"']*\babstract\b[^"']*["'][^>]*>([\s\S]*?)<\/section>/i,
      /<div[^>]+(?:id|class)=["'][^"']*(?:article-abstract|abstractSection|Abs1-content)[^"']*["'][^>]*>([\s\S]*?)<\/div>/i,
      /<blockquote[^>]+class=["'][^"']*abstract[^"']*["'][^>]*>([\s\S]*?)<\/blockquote>/i,
    ];
    for (const rx of scholarlyContainers) {
      const m = html.match(rx);
      if (m?.[1]) candidates.push(stripHtmlToVisibleText(m[1]));
    }

    for (const key of ['citation_abstract', 'DC.Description', 'dc.description', 'dcterms.abstract']) {
      const val = extractMeta(html, key);
      if (val) candidates.push(stripHtmlToVisibleText(val));
    }
  }

  if (typeof articleLd?.abstract === 'string') {
    candidates.push(stripHtmlToVisibleText(articleLd.abstract));
  }
  if (typeof articleLd?.description === 'string') {
    candidates.push(stripHtmlToVisibleText(articleLd.description));
  }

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

export async function fetchEdgeArticleMetadata(targetUrl) {
  const urlObj = validateSafeUrl(targetUrl);

  if (isNonArticleUrl(urlObj)) {
    return {
      isNonArticlePage: true,
      articleWarning: NON_ARTICLE_PAGE_WARNING,
    };
  }

  const reqHeaders = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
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
    fetchNotice = 'Could not read the full article page HTML directly. Missing fields are left empty.';
  }

  let resolvedUrlObj = urlObj;
  try {
    resolvedUrlObj = new URL(resolvedTargetUrl);
  } catch {}

  if (isNonArticleUrl(resolvedUrlObj)) {
    return {
      isNonArticlePage: true,
      articleWarning: NON_ARTICLE_PAGE_WARNING,
    };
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

  if (isNonArticleHtml(resolvedUrlObj, html, jsonLdObjects, articleLd)) {
    return {
      isNonArticlePage: true,
      articleWarning: NON_ARTICLE_PAGE_WARNING,
    };
  }

  const isPubMed = resolvedUrlObj.hostname.toLowerCase().includes('pubmed.ncbi.nlm.nih.gov');

  // 1. Title
  let rawTitle =
    extractMeta(html, 'citation_title') ||
    extractMeta(html, 'DC.Title') ||
    extractMeta(html, 'dc.title') ||
    (typeof articleLd?.headline === 'string' ? articleLd.headline : '') ||
    (typeof articleLd?.name === 'string' ? articleLd.name : '') ||
    '';

  if (!rawTitle && html) {
    const pubmedH1 = html.match(/<h1[^>]+class=["'][^"']*heading-title[^"']*["'][^>]*>([\s\S]*?)<\/h1>/i);
    if (pubmedH1?.[1]) rawTitle = stripHtmlToVisibleText(pubmedH1[1]);
  }
  if (!rawTitle && html) {
    rawTitle = extractMeta(html, 'og:title') || extractMeta(html, 'twitter:title') || '';
  }
  if (!rawTitle && html) {
    const h1Match = html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i);
    if (h1Match?.[1]) rawTitle = stripHtmlToVisibleText(h1Match[1]);
  }
  if (!rawTitle && html) {
    const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    if (titleMatch?.[1]) rawTitle = stripHtmlToVisibleText(titleMatch[1]);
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

  // 2. Authors
  const authors = extractArticleAuthors(html, articleLd);
  const authorNameJoined = authors.join(', ');

  // 3. Journal / Publication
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
    if (journalBtn?.[1]) rawJournal = stripHtmlToVisibleText(journalBtn[1]);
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
    /^(?:just a moment.*|access denied.*|404|error)$/i.test(journal)
  ) {
    journal = '';
  }

  // 4. Publication Date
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
      if (datePart && /\b(?:19|20)\d{2}\b/.test(datePart)) rawDate = datePart;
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

  // 5. DOI
  const doi = extractVerifiedDoi(html, articleLd);

  // 6. Abstract
  const summary = extractArticleAbstract(html, articleLd);

  // 7. Hero Image
  const rawHero =
    (typeof articleLd?.image === 'string'
      ? articleLd.image
      : articleLd?.image?.url || (Array.isArray(articleLd?.image) ? articleLd.image[0]?.url || articleLd.image[0] : '')) ||
    extractMeta(html, 'og:image') ||
    extractMeta(html, 'twitter:image') ||
    '';
  const heroImage = resolveImageUrl(rawHero, resolvedUrlObj.origin) || '';

  // 8. Category
  let category = 'science';
  const fullText = `${title} ${summary}`.toLowerCase();
  if (/\b(?:brainwave|eeg|alpha|theta|delta|gamma)\b/.test(fullText)) category = 'brainwaves';
  else if (/\b(?:solfeggio|528\s*hz|chakra)\b/.test(fullText)) category = 'solfeggio';
  else if (/\b(?:sleep|rem|insomnia|bedtime)\b/.test(fullText)) category = 'sleep';
  else if (/\b(?:protocol|breathwork|breathing\s+routine)\b/.test(fullText)) category = 'protocols';
  else if (/\b(?:headphone|speaker|dac|transducer|audio\s+gear)\b/.test(fullText)) category = 'audio';

  return {
    url: targetUrl,
    title,
    subtitle: '',
    category,
    publishedDate,
    readTimeMinutes: summary ? Math.max(2, Math.min(15, Math.round(summary.length / 220))) : 0,
    authors,
    author: {
      name: authorNameJoined,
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
    heroImage,
    verifiedFields: {
      title: Boolean(title),
      authors: authors.length > 0,
      journal: Boolean(journal),
      publishedDate: Boolean(publishedDate),
      doi: Boolean(doi),
      abstract: Boolean(summary),
    },
    isNonArticlePage: false,
    fetchNotice,
    wasFallback: !html,
  };
}
