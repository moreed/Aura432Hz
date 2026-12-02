/**
 * Aura 432Hz Sanctuary — Curated Products Catalogue Data
 */

export interface SpiritualProduct {
  id: string;
  name: string;
  brand: string;
  category:
    | 'incense_smudge'
    | 'sound_healing'
    | 'atmosphere_altar'
    | 'audio_headphones'
    | 'audio_speakers_dacs'
    | 'ritual_bundles'
    | 'apparel_fabrics'
    | 'crystals'
    | 'audio_gears'
    | 'incense'
    | 'books';
  price: string;
  priceEstimate: number;
  rating: number;
  reviewCount: number;
  badge: string;
  commissionBadge: string;
  affiliatePartner: string;
  affiliateUrl: string;
  spiritualVibe: string;
  description: string;
  shortDescription?: string;
  longDescription?: string;
  harmonicSupported?: string;
  whyForSanctuary: string;
  specifications: { label: string; value: string }[];
  pros: string[];
  gradient: string;
  iconType: 'flame' | 'bowl' | 'chime' | 'crystal' | 'lamp' | 'cushion' | 'headphones' | 'speaker' | 'dac' | 'bundle' | 'shirt';
  soundDemoType?: 'bowl' | 'chime' | 'fork' | 'stage' | 'crystal' | 'bundle';
  imageUrl?: string;
  photos?: string[];
  productImage?: {
    url: string;
    alt: string;
    credit?: string;
  };
}

export const SPIRITUAL_AND_AUDIO_PRODUCTS: SpiritualProduct[] = [];
