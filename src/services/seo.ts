/**
 * Aura 432Hz Sanctuary — Dynamic SEO, OpenGraph & Structured Data Manager
 * 
 * Provides dynamic document title, description, OpenGraph tags, canonical links,
 * and Schema.org structured data for sanctuary tabs, editorial articles, and shop products.
 */

import type { EditorialArticle } from './editorialStorage';
import type { SpiritualProduct } from '../data/spiritualProducts';
import routesConfig from '../config/routes.json';

const BASE_URL = routesConfig.baseUrl;
const DEFAULT_DESCRIPTION = routesConfig.defaultDescription;

function updateMetaTag(attribute: 'name' | 'property', key: string, content: string) {
  if (typeof document === 'undefined') return;
  let element = document.querySelector(`meta[${attribute}="${key}"]`);
  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }
  element.setAttribute('content', content);
}

function updateCanonical(url: string) {
  if (typeof document === 'undefined') return;
  let link = document.querySelector('link[rel="canonical"]');
  if (!link) {
    link = document.createElement('link');
    link.setAttribute('rel', 'canonical');
    document.head.appendChild(link);
  }
  link.setAttribute('href', url);
}

function updateDynamicJsonLd(schema: object | null) {
  if (typeof document === 'undefined') return;
  let script = document.getElementById('dynamic-jsonld-schema') as HTMLScriptElement | null;
  if (!schema) {
    if (script) script.remove();
    return;
  }
  if (!script) {
    script = document.createElement('script');
    script.id = 'dynamic-jsonld-schema';
    script.type = 'application/ld+json';
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema);
}

const PAGE_METADATA: Record<string, { title: string; description: string; indexable: boolean }> =
  Object.fromEntries(
    Object.entries(routesConfig.routes).map(([key, value]) => [
      key,
      {
        title: value.title,
        description: value.description,
        indexable: value.indexable,
      },
    ])
  );

/**
 * Updates page-level title and meta tags when changing sanctuary tabs
 */
export function applyPageSeo(tabName: string, isPlaying: boolean = false) {
  if (typeof document === 'undefined') return;

  const meta = PAGE_METADATA[tabName] || PAGE_METADATA.player;
  const pageTitle = isPlaying ? `▶ ${meta.title}` : meta.title;
  const canonicalPath = tabName === 'player' ? '/' : `/${tabName}`;
  const canonicalUrl = `${BASE_URL}${canonicalPath}`;

  document.title = pageTitle;
  updateMetaTag('name', 'description', meta.description);
  updateMetaTag('property', 'og:title', pageTitle);
  updateMetaTag('property', 'og:description', meta.description);
  updateMetaTag('property', 'og:type', 'website');
  updateMetaTag('property', 'og:url', canonicalUrl);
  updateMetaTag('name', 'twitter:title', pageTitle);
  updateMetaTag('name', 'twitter:description', meta.description);

  if (meta.indexable) {
    updateMetaTag(
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    updateCanonical(canonicalUrl);
  } else {
    updateMetaTag('name', 'robots', 'noindex, nofollow');
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) canonical.remove();
  }

  // Clear tab-level specific dynamic JSON-LD
  updateDynamicJsonLd(null);
}

/**
 * Applies non-indexable metadata when rendering a 404 Not Found state
 */
export function applyNotFoundSeo() {
  if (typeof document === 'undefined') return;
  const { title, description } = routesConfig.notFound;
  document.title = title;
  updateMetaTag('name', 'description', description);
  updateMetaTag('name', 'robots', 'noindex, nofollow');
  updateMetaTag('property', 'og:title', title);
  updateMetaTag('property', 'og:description', description);
  updateMetaTag('name', 'twitter:title', title);
  updateMetaTag('name', 'twitter:description', description);
  const canonical = document.querySelector('link[rel="canonical"]');
  if (canonical) canonical.remove();
  updateDynamicJsonLd(null);
}

/**
 * Updates dynamic SEO for individual research articles
 */
export function applyArticleSeo(article: EditorialArticle) {
  if (typeof document === 'undefined' || !article) return;

  const title = `${article.title} | Aura 432Hz Research`;
  const desc = article.subtitle || article.summary || DEFAULT_DESCRIPTION;
  const url = `${BASE_URL}/blog?article=${encodeURIComponent(article.id)}`;

  document.title = title;
  updateMetaTag('name', 'description', desc);
  updateMetaTag('property', 'og:title', title);
  updateMetaTag('property', 'og:description', desc);
  updateMetaTag('property', 'og:type', 'article');
  updateMetaTag('property', 'og:url', url);
  updateMetaTag('name', 'twitter:title', title);
  updateMetaTag('name', 'twitter:description', desc);
  updateCanonical(url);

  // Inject Article Structured Data
  updateDynamicJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: article.title,
    description: desc,
    author: {
      '@type': 'Organization',
      name: 'Aura 432Hz Research Editorial',
    },
    publisher: {
      '@type': 'Organization',
      name: 'Aura 432Hz Sanctuary',
      logo: `${BASE_URL}/icon.svg`,
    },
    mainEntityOfPage: url,
    datePublished: article.publishedDate || '2026-01-01',
  });
}

/**
 * Updates dynamic SEO for individual shop products
 */
export function applyProductSeo(product: SpiritualProduct) {
  if (typeof document === 'undefined' || !product) return;

  const title = `${product.name} | Aura 432Hz Shop`;
  const desc = product.description || product.whyForSanctuary || DEFAULT_DESCRIPTION;
  const url = `${BASE_URL}/gear?product=${encodeURIComponent(product.id)}`;

  document.title = title;
  updateMetaTag('name', 'description', desc);
  updateMetaTag('property', 'og:title', title);
  updateMetaTag('property', 'og:description', desc);
  updateMetaTag('property', 'og:type', 'product');
  updateMetaTag('property', 'og:url', url);
  updateMetaTag('name', 'twitter:title', title);
  updateMetaTag('name', 'twitter:description', desc);
  updateCanonical(url);

  // Inject Product Structured Data
  updateDynamicJsonLd({
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: product.name,
    description: desc,
    image: `${BASE_URL}/icon.svg`,
    category: product.category,
    brand: {
      '@type': 'Brand',
      name: 'Aura 432Hz Curated',
    },
    offers: {
      '@type': 'Offer',
      price: product.price ? product.price.replace(/[^0-9.]/g, '') : '0.00',
      priceCurrency: 'USD',
      availability: 'https://schema.org/InStock',
      url: product.affiliateUrl || url,
    },
  });
}
