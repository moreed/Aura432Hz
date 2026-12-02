/**
 * Aura 432Hz Sanctuary — Affiliate Product Management & Storage Service
 * Manages affiliate catalog, link tracking, clicks, commissions, and URL fetching.
 * Synchronizes with localStorage and notifies subscribers in real-time.
 */

import { SpiritualProduct, SPIRITUAL_AND_AUDIO_PRODUCTS } from '../data/spiritualProducts';
import { FetchedProductData } from '../server/metadataFetcher';
import { getAdminAuthHeaders } from './adminAuth';

export interface AffiliateProduct extends SpiritualProduct {
  photos?: string[];
  sampleReviews?: {
    author: string;
    rating: number;
    text: string;
    date: string;
  }[];
  clicksCount: number;
  dateAdded: string;
  status: 'active' | 'draft' | 'archived';
}

const STORAGE_KEY = 'aura_affiliate_products_v2';
const LEGACY_DEMO_CLEANUP_FLAG = 'aura_shop_demo_cleanup_v1';

// Exact IDs of the 31 legacy placeholder products removed in the one-time cleanup
const LEGACY_DEMO_PRODUCT_IDS = new Set<string>([
  'mayan-copal-brass-burner',
  'peruvian-palo-santo-dish',
  'white-sage-abalone-kit',
  'kyoto-temple-aloeswood-incense',
  'cascading-lotus-backflow-burner',
  'tibetan-singing-bowl-set',
  'quartz-crystal-singing-bowl-432',
  'koshi-wind-chimes-suite',
  'solfeggio-tuning-forks-set',
  'sacred-tibetan-tingsha-bells',
  'himalayan-pink-salt-lamp',
  'ultrasonic-ceramic-diffuser',
  'buckwheat-meditation-zafu-set',
  'selenite-crystal-grid-kit',
  'pure-raw-beeswax-candles',
  'sennheiser-hd660s2',
  'hifiman-sundara',
  'meze-99-classics',
  'sleepphones-wireless',
  'shokz-openrun-pro',
  'sonos-era-300',
  'bang-olufsen-beosound-a1',
  'fiio-btr7',
  'sanctuary-starter-bundle',
  'deep-sound-bath-bundle',
  'aura-432hz-cymatics-organic-cotton-tshirt',
  'flower-of-life-pure-flax-linen-altar-cloth',
  'bodhi-organic-hemp-buckwheat-zafu-cushion',
  'somna-mulberry-silk-acoustic-eye-mask',
  'aura-432hz-heavyweight-french-terry-hoodie',
  'prana-loom-bamboo-meditation-shawl',
]);

class AffiliateStorageService {
  private products: AffiliateProduct[] = [];
  private listeners: Set<(products: AffiliateProduct[]) => void> = new Set();

  constructor() {
    this.loadProducts();
  }

  private loadProducts() {
    if (typeof window === 'undefined') {
      this.products = [];
      return;
    }

    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      const cleanupDone = localStorage.getItem(LEGACY_DEMO_CLEANUP_FLAG) === 'done';

      if (stored !== null) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          let validItems = parsed.filter((item): item is AffiliateProduct =>
            Boolean(item && typeof item === 'object' && item.id)
          );

          let didCleanup = false;
          if (!cleanupDone) {
            const beforeLen = validItems.length;
            validItems = validItems.filter((item) => !LEGACY_DEMO_PRODUCT_IDS.has(item.id));
            didCleanup = validItems.length !== beforeLen;
            localStorage.setItem(LEGACY_DEMO_CLEANUP_FLAG, 'done');
          }

          this.products = validItems.map((item: AffiliateProduct) => {
            const resolvedImg =
              item.imageUrl === ''
                ? ''
                : item.productImage?.url || item.imageUrl || item.photos?.[0] || '';
            return {
              ...item,
              imageUrl: resolvedImg,
              photos: item.photos && item.photos.length > 0 ? item.photos : resolvedImg ? [resolvedImg] : [],
            };
          });

          if (didCleanup) {
            this.persist();
          }
          return;
        }
      }

      if (!cleanupDone) {
        localStorage.setItem(LEGACY_DEMO_CLEANUP_FLAG, 'done');
      }
    } catch (err) {
      console.error('[AffiliateStorage] Failed to read from localStorage:', err);
    }

    // Start empty — never re-seed placeholder demo products
    this.products = this.seedInitialProducts();
    this.persist();
  }

  private seedInitialProducts(): AffiliateProduct[] {
    const sourceList = Array.isArray(SPIRITUAL_AND_AUDIO_PRODUCTS)
      ? SPIRITUAL_AND_AUDIO_PRODUCTS.filter(Boolean)
      : [];
    if (sourceList.length === 0) {
      return [];
    }
    const now = new Date().toISOString();
    return sourceList.map((prod) => ({
      ...prod,
      clicksCount: 0,
      dateAdded: now,
      status: 'active' as const,
    }));
  }

  private persist() {
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.products));
      } catch (err) {
        console.error('[AffiliateStorage] Failed to persist products:', err);
      }
    }
    this.notify();
  }

  private notify() {
    const current = [...this.products];
    this.listeners.forEach((listener) => {
      try {
        listener(current);
      } catch (e) {
        console.error('[AffiliateStorage] Listener error:', e);
      }
    });
  }

  public getProducts(): AffiliateProduct[] {
    return [...this.products];
  }

  public getActiveProducts(): AffiliateProduct[] {
    return this.products.filter((p) => p.status === 'active');
  }

  public saveProduct(product: AffiliateProduct) {
    const idx = this.products.findIndex((p) => p.id === product.id);
    if (idx >= 0) {
      this.products[idx] = { ...product };
    } else {
      this.products.unshift({ ...product });
    }
    this.persist();
  }

  public deleteProduct(id: string) {
    this.products = this.products.filter((p) => p.id !== id);
    this.persist();
  }

  public recordClick(id: string) {
    const prod = this.products.find((p) => p.id === id);
    if (prod) {
      prod.clicksCount = (prod.clicksCount || 0) + 1;
      this.persist();
    }
  }

  public resetToDefaults() {
    this.products = this.seedInitialProducts();
    this.persist();
  }

  public subscribe(cb: (products: AffiliateProduct[]) => void): () => void {
    this.listeners.add(cb);
    cb([...this.products]);
    return () => {
      this.listeners.delete(cb);
    };
  }

  /**
   * Fetch external product link metadata via server API endpoint or fallback extractor
   */
  public async fetchProductFromUrl(url: string): Promise<FetchedProductData> {
    let authHeaders: Record<string, string> = { ...getAdminAuthHeaders() };
    if (!authHeaders.Authorization) {
      try {
        const { getStaffOrAdminAuthHeaders } = await import('./firebase');
        authHeaders = await getStaffOrAdminAuthHeaders();
      } catch {}
    }
    const response = await fetch('/api/fetch-product-metadata', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...authHeaders,
      },
      body: JSON.stringify({ url }),
    });

    let data: any = null;
    try {
      data = await response.json();
    } catch {}

    if (data?.isCategoryPage) {
      throw new Error(
        data.error || 'This looks like a category page. Paste a specific product link.'
      );
    }

    if (!response.ok) {
      throw new Error(data?.error || `Server returned ${response.status}`);
    }

    if (data?.success && data?.product) {
      return data.product;
    }
    throw new Error(data?.error || 'Failed to extract product data');
  }
}

export const affiliateStorage = new AffiliateStorageService();
