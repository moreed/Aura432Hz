import React, { useState, useEffect } from 'react';
import { sanitizeExternalUrl, sanitizeArticleImageUrl } from '../services/safeUrl';
import {
  Download,
  ShoppingBag,
  BookOpen,
  ExternalLink,
  Check,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  RefreshCw,
  Search,
  Filter,
  Trash2,
  Edit3,
  Layers,
  Tag,
  Plus,
  Eye,
  FileText,
  Link as LinkIcon,
  Image as ImageIcon,
  X,
  Wand2,
  Mail,
  Send,
  RotateCcw,
} from 'lucide-react';
import type { FetchedProductData, FetchedArticleData } from '../server/metadataFetcher';
import { stagingStorage, StagedContentDraft } from '../services/stagingStorage';
import { getAdminAuthHeaders } from '../services/adminAuth';
import { MinimalPermissionUser } from '../services/teamPermissions';
import { FullArticleTextField } from './FullArticleTextField';
import { ArticleImageSlotField } from './ArticleImageSlotField';

const CATEGORY_PAGE_WARNING =
  'This looks like a category page. Paste a specific product link.';

function isCategoryOrCollectionUrlClient(urlObj: URL): boolean {
  const path = urlObj.pathname;
  const lowerPath = path.toLowerCase().replace(/\/+$/, '') || '/';

  // Explicit single-product URLs (never flag these as category pages)
  if (
    /(?:\/dp\/|\/gp\/product\/|\/gp\/aw\/d\/)[a-z0-9]{10}(?:[/?#]|$)/i.test(path) ||
    /\/products\/[^/?#]+/i.test(lowerPath) ||
    /\/product\/[^/?#]+/i.test(lowerPath) ||
    /\/listing\/\d+/i.test(lowerPath) ||
    /\/item\/[^/?#]+/i.test(lowerPath) ||
    /\/p\/[^/?#]+/i.test(lowerPath) ||
    /\/ip\/[^/?#]+/i.test(lowerPath) ||
    /\/store\/detail\/[^/?#]+/i.test(lowerPath) ||
    /\/pd\/[^/?#]+/i.test(lowerPath)
  ) {
    return false;
  }

  const segments = lowerPath.split('/').filter(Boolean);
  if (segments.length === 0) return true;
  if (segments.length === 1 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0])) {
    return true;
  }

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

const ARTICLE_PAGE_WARNING =
  'This does not look like an article. Paste a specific article link.';

function isNonArticleUrlClient(urlObj: URL): boolean {
  const host = urlObj.hostname.toLowerCase();
  const path = urlObj.pathname.replace(/\/+$/, '') || '/';
  const lowerPath = path.toLowerCase();

  // Explicit single-article URLs (never flag these)
  const isPubMedSingle =
    (host.includes('pubmed.ncbi.nlm.nih.gov') && /^\/\d{1,12}(?:\/[^/?#]+)?$/i.test(path)) ||
    /^\/pubmed\/\d{1,12}(?:\/|$)/i.test(lowerPath) ||
    /\/pmc\/articles\/pmc\d+/i.test(lowerPath) ||
    (host.includes('pmc.') && /^\/articles\/pmc\d+/i.test(lowerPath)) ||
    (host.includes('europepmc.org') && /\/(?:article\/pmc|articles)\/pmc\d+/i.test(lowerPath));
  if (isPubMedSingle) return false;

  if (
    ((host === 'doi.org' || host === 'dx.doi.org') && /^\/10\.\d{4,9}\/\S+/i.test(path)) ||
    /\/doi\/(?:abs\/|full\/|epdf\/|pdf\/)?10\.\d{4,9}\//i.test(path)
  ) {
    return false;
  }

  const hasListingSubpath =
    /\/(?:categor(?:y|ies)|tags?|topics?|subjects?|archive|archives|search|page|author|authors|feed|rss)(?:\/|$)/i.test(
      lowerPath
    );

  if (
    !hasListingSubpath &&
    (/\/articles\/[^/?#]+/i.test(lowerPath) ||
      /\/article\/[^/?#]+/i.test(lowerPath) ||
      /\/abs\/[^/?#]+/i.test(lowerPath) ||
      /\/science\/article\/[^/?#]+/i.test(lowerPath) ||
      /\/content\/[^/?#]+\/[^/?#]+/i.test(lowerPath) ||
      /\/p\/[^/?#]+/i.test(lowerPath) ||
      /\/@[^/?#]+\/[^/?#]+/i.test(lowerPath) ||
      /\/\d{4}\/\d{2}\/[^/?#]+/i.test(lowerPath) ||
      /\/(?:blog|post|posts|paper|papers|study|studies|research|publication|publications|journal)\/[^/?#]+/i.test(
        lowerPath
      ))
  ) {
    return false;
  }

  const segments = lowerPath.split('/').filter(Boolean);
  if (segments.length === 0) return true;
  if (segments.length === 1 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0])) return true;

  const bareRoots = new Set([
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
  if (segments.length === 1 && bareRoots.has(segments[0])) return true;
  if (segments.length === 2 && /^[a-z]{2}(?:-[a-z]{2})?$/i.test(segments[0]) && bareRoots.has(segments[1])) {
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

function renderFieldStatusBadge(isVerified: boolean) {
  return isVerified ? (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-medium normal-case tracking-normal">
      <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />
      <span>Verified from page</span>
    </span>
  ) : (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-slate-800/90 border border-slate-700 text-amber-300 text-[10px] font-medium normal-case tracking-normal">
      <AlertCircle className="w-2.5 h-2.5 shrink-0" />
      <span>Not found</span>
    </span>
  );
}

export const SANCTUARY_CATEGORIES: {
  value: FetchedProductData['category'];
  label: string;
  icon: string;
}[] = [
  { value: 'sound_healing', label: 'Sound Healing (Singing Bowls, Chimes, Tuning Forks)', icon: '🔔' },
  { value: 'audio_headphones', label: 'Audiophile & Studio Headphones (432Hz Compatible)', icon: '🎧' },
  { value: 'audio_speakers_dacs', label: 'Acoustic Speakers, DACs & Transducers', icon: '🔊' },
  { value: 'incense_smudge', label: 'Sacred Incense, Resins, Smudges & Censers', icon: '🕯️' },
  { value: 'atmosphere_altar', label: 'Sanctuary Atmosphere, Altar & Sacred Geometry', icon: '🪷' },
  { value: 'ritual_bundles', label: 'Meditation & Sound Bath Bundles', icon: '🌿' },
  { value: 'apparel_fabrics', label: 'Grounding Apparel & Organic Fabrics', icon: '🧘' },
  { value: 'crystals', label: 'Crystals, Gemstones & Mineral Resonators', icon: '💎' },
  { value: 'books', label: 'Acoustic Science & Healing Literature', icon: '📖' },
];

export const SANCTUARY_HARMONICS = [
  { value: '432Hz Concert Pitch (Natural Harmonic / Heart Tuning)', label: '432Hz Concert Pitch — Natural Harmonic / Heart Tuning' },
  { value: '528Hz Solfeggio (DNA Repair & Miracle Frequency)', label: '528Hz Solfeggio — DNA Repair & Miracle Frequency' },
  { value: '396Hz Solfeggio (Liberation from Fear & Root Grounding)', label: '396Hz Solfeggio — Liberation from Fear & Root Grounding' },
  { value: '417Hz Solfeggio (Facilitating Change & Sacral Flow)', label: '417Hz Solfeggio — Facilitating Change & Sacral Flow' },
  { value: '639Hz Solfeggio (Harmonizing Relationships & Heart Connection)', label: '639Hz Solfeggio — Harmonizing Relationships & Heart Connection' },
  { value: '741Hz Solfeggio (Awakening Intuition & Throat Cleansing)', label: '741Hz Solfeggio — Awakening Intuition & Throat Expression' },
  { value: '852Hz Solfeggio (Returning to Spiritual Order & Third Eye)', label: '852Hz Solfeggio — Spiritual Order & Third Eye Awakening' },
  { value: '963Hz Solfeggio (Crown Chakra & Divine Consciousness)', label: '963Hz Solfeggio — Crown Chakra & Pure Consciousness' },
  { value: '174Hz Solfeggio (Natural Anesthetic & Physical Relief)', label: '174Hz Solfeggio — Natural Anesthetic & Physical Tension Relief' },
  { value: '285Hz Solfeggio (Cellular Regeneration & Energy Fields)', label: '285Hz Solfeggio — Cellular Regeneration & Energy Fields' },
  { value: 'Schumann Resonance 7.83Hz (Earth Grounding Frequency)', label: 'Schumann Resonance 7.83Hz — Earth Grounding Pulse' },
  { value: 'Universal Multi-Harmonic Spectrum (All Solfeggio Suites)', label: 'Universal Multi-Harmonic Spectrum — Full Suite' },
  { value: 'Acoustic Pure Resonance (Broadband Analog Natural)', label: 'Acoustic Pure Resonance — Broadband Analog Natural' },
];

const SHOP_PRESETS = [
  {
    label: '432Hz Quartz Crystal Singing Bowl (8-Inch A Note - Verified Photos)',
    url: 'https://www.amazon.com/dp/B07CY1CCDY/quartz-crystal-singing-bowl-432hz',
    partner: 'Amazon Associates',
  },
  {
    label: 'Koshi Bamboo Wind Chimes Aria 432Hz (Handmade - Verified Photos)',
    url: 'https://www.amazon.com/dp/B07HKPC2P4/koshi-aria-wind-chimes',
    partner: 'Amazon Associates',
  },
  {
    label: 'Sennheiser HD650 Audiophile Headphones (Verified High-Res Photos)',
    url: 'https://www.amazon.com/dp/B07Q9MJKBV/sennheiser-hd-650-open-back-audiophile-headphones',
    partner: 'Amazon Associates',
  },
  {
    label: 'Audio-Technica ATH-M50x Studio Headphones (18 Multi-Angle Real Photos)',
    url: 'https://www.amazon.com/dp/B00HVLUR86/audio-technica-ath-m50x-professional-studio-monitor-headphones',
    partner: 'Amazon Associates',
  },
];

const BLOG_PRESETS = [
  {
    label: 'PubMed (NCBI): 432Hz vs 440Hz Clinical Pilot on Autonomic Vital Signs',
    url: 'https://pubmed.ncbi.nlm.nih.gov/31221443/music-tuned-to-432-hz-versus-440-hz-pilot-study',
    journal: 'PubMed Central',
  },
  {
    label: 'Journal of Acoustic Ecology: Sacred Geometry & 432Hz Liquid Cymatics',
    url: 'https://www.nature.com/articles/s41598-020-0432-cymatics-water-frequency',
    journal: 'Nature Acoustics',
  },
  {
    label: 'Acoustic Neuroscience: Vagal Nerve Autonomic Modulation Through Harmonic Chimes',
    url: 'https://www.sciencedirect.com/science/article/pii/S030645222030432X',
    journal: 'ScienceDirect',
  },
];

interface ContentFetcherSectionProps {
  onNavigateToShop?: () => void;
  onNavigateToBlog?: () => void;
  onEditArticle?: (articleId: string) => void;
  isFullAdmin?: boolean;
  canManageShop?: boolean;
  canManageBlog?: boolean;
  currentUser?: MinimalPermissionUser | null;
}

export const ContentFetcherSection: React.FC<ContentFetcherSectionProps> = ({
  onNavigateToShop,
  onNavigateToBlog,
  isFullAdmin = true,
  canManageShop = true,
  canManageBlog = true,
  currentUser,
}) => {
  const allowShop = isFullAdmin || canManageShop;
  const allowBlog = isFullAdmin || canManageBlog;
  // Destination: 'shop' (Curated Shop Affiliate Product) vs 'blog' (Science & Research Blog Human Article)
  const [destination, setDestination] = useState<'shop' | 'blog'>(() => (allowShop ? 'shop' : 'blog'));
  const [activeTab, setActiveTab] = useState<'fetcher' | 'queue'>('fetcher');

  // Fetcher Inputs & States
  const [url, setUrl] = useState('');
  const [isFetching, setIsFetching] = useState(false);
  const [isSubmittingDraft, setIsSubmittingDraft] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  // Extracted Data Preview
  const [extractedProduct, setExtractedProduct] = useState<FetchedProductData | null>(null);
  const [extractedArticle, setExtractedArticle] = useState<FetchedArticleData | null>(null);

  // Description view & edit mode: 'original' vs 'short' vs 'long'
  const [productDescTab, setProductDescTab] = useState<'original' | 'short' | 'long'>('original');
  const [newPhotoUrlInput, setNewPhotoUrlInput] = useState('');

  // Staging Queue & Modal Edit State
  const [drafts, setDrafts] = useState<StagedContentDraft[]>(() => stagingStorage.getStagedDrafts());
  const [queueFilter, setQueueFilter] = useState<'all' | 'shop' | 'blog'>(() =>
    allowShop && allowBlog ? 'all' : allowShop ? 'shop' : 'blog'
  );
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'rejected' | 'approved'>('all');
  const [searchDraftQuery, setSearchDraftQuery] = useState('');

  // Admin revision-request inline state
  const [rejectingDraftId, setRejectingDraftId] = useState<string | null>(null);
  const [rejectNotesInput, setRejectNotesInput] = useState('');

  // Editing Draft Modal State
  const [editingDraft, setEditingDraft] = useState<StagedContentDraft | null>(null);
  const [editingDraftDescTab, setEditingDraftDescTab] = useState<'original' | 'short' | 'long'>('original');
  const [editingDraftNewPhotoUrl, setEditingDraftNewPhotoUrl] = useState('');
  const [previewPhotoModalUrl, setPreviewPhotoModalUrl] = useState<string | null>(null);

  // UI Toast notification
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    if (destination === 'shop' && !allowShop && allowBlog) {
      setDestination('blog');
      setFetchError(null);
    } else if (destination === 'blog' && !allowBlog && allowShop) {
      setDestination('shop');
      setFetchError(null);
    }
  }, [allowShop, allowBlog, destination]);

  useEffect(() => {
    const unsub = stagingStorage.subscribe((updated) => {
      setDrafts(updated);
    });
    void stagingStorage.syncFromFirestore({
      isFullAdmin,
      submittedByUid: currentUser?.uid,
    });
    return unsub;
  }, [isFullAdmin, currentUser?.uid]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 4200);
  };

  // Scope visible drafts for Team Staff to their permitted destinations & own submissions
  const scopedDrafts = drafts.filter((d) => {
    if (d.destination === 'shop' && !allowShop) return false;
    if (d.destination === 'blog' && !allowBlog) return false;
    if (!isFullAdmin) {
      if (d.submittedByUid && currentUser?.uid && d.submittedByUid !== currentUser.uid) {
        return false;
      }
      if (d.submittedByEmail && currentUser?.email && d.submittedByEmail.toLowerCase() !== currentUser.email.toLowerCase()) {
        return false;
      }
    }
    return true;
  });

  const pendingDraftsCount = scopedDrafts.filter((d) => d.status === 'pending_review').length;

  // Auto-generate short description from main description
  const handleAutoGenerateShort = (targetProduct: FetchedProductData) => {
    const mainDesc = targetProduct.description || '';
    const firstSentence = mainDesc.split(/[.!?]/)[0] || mainDesc;
    const shortSummary = firstSentence.length > 140 ? firstSentence.slice(0, 137) + '...' : firstSentence;
    return shortSummary;
  };

  // Generate deep sanctuary harmonic dossier template
  const handleGenerateHarmonicTemplate = (targetProduct: FetchedProductData) => {
    const harmonic = targetProduct.harmonicSupported || '432Hz Concert Pitch (Natural Harmonic / Heart Tuning)';
    const categoryName = targetProduct.category?.replace(/_/g, ' ') || 'sound healing';
    return `${targetProduct.description || ''}\n\nSanctuary Harmonic Resonance Dossier:\n- Harmonic Tuning: Calibrated for ${harmonic} resonance and pristine acoustic decay.\n- Sanctuary Audio Compatibility: Pairs seamlessly with 432Hz Sanctuary ambient sine waves and binaural brainwave entrainment.\n- Category Standard: Curated specifically for ${categoryName} sanctuary practice.\n- Craftsmanship: Verified for natural non-toxic material resonance and diaphragmatic breath synchronization.\n- Meditative Protocol: Ideal for daily intention setting, restorative sound baths, and autonomic nervous system calm.`;
  };

  // Handle URL Fetch Execution
  const handleFetch = async (targetUrl?: string) => {
    const queryUrl = (targetUrl || url).trim();
    if (!queryUrl) {
      setFetchError('Please provide a valid web URL or affiliate link.');
      return;
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(queryUrl);
    } catch {
      setFetchError('Invalid URL structure. Ensure it begins with http:// or https://');
      return;
    }

    // Rule 3: Block category / collection / search URLs immediately without creating a draft
    if (destination === 'shop' && isCategoryOrCollectionUrlClient(parsedUrl)) {
      setExtractedProduct(null);
      setExtractedArticle(null);
      setFetchError(CATEGORY_PAGE_WARNING);
      return;
    }

    // Science Blog Rule 4: Block home / category / listing URLs immediately without creating a preview
    if (destination === 'blog' && isNonArticleUrlClient(parsedUrl)) {
      setExtractedProduct(null);
      setExtractedArticle(null);
      setFetchError(ARTICLE_PAGE_WARNING);
      return;
    }

    setIsFetching(true);
    setFetchError(null);
    setExtractedProduct(null);
    setExtractedArticle(null);

    try {
      let authHeaders: Record<string, string> = getAdminAuthHeaders();
      if (!authHeaders.Authorization) {
        try {
          const { getStaffOrAdminAuthHeaders } = await import('../services/firebase');
          authHeaders = await getStaffOrAdminAuthHeaders();
        } catch {}
      }

      if (destination === 'shop') {
        const res = await fetch('/api/fetch-product-metadata', {
          method: 'POST',
          credentials: 'include',
          headers: {
            'Content-Type': 'application/json',
            ...authHeaders,
          },
          body: JSON.stringify({ url: queryUrl }),
        });

        let data: any = null;
        try {
          data = await res.json();
        } catch {}

        if (data?.isCategoryPage || data?.product?.isCategoryPage) {
          setExtractedProduct(null);
          setFetchError(data?.error || data?.product?.categoryWarning || CATEGORY_PAGE_WARNING);
          return;
        }

        if (!res.ok || !data?.success || !data?.product) {
          setExtractedProduct(null);
          setFetchError(
            data?.error ||
              'Could not fetch this product page to extract real data. Please verify the link and try again.'
          );
          return;
        }

        const prod: FetchedProductData = data.product;
        const vf = prod.verifiedFields || {
          title: Boolean(prod.title?.trim()),
          price: Boolean(prod.price?.trim()),
          description: Boolean(prod.description?.trim()),
          images: Array.isArray(prod.photos) && prod.photos.length > 0,
          rating: prod.rating !== null && prod.rating !== undefined,
          reviewsCount: prod.reviewsCount !== null && prod.reviewsCount !== undefined,
        };
        const verifiedCount = Object.values(vf).filter(Boolean).length;

        setExtractedProduct({
          ...prod,
          verifiedFields: vf,
        });
        setProductDescTab('original');
        showToast(
          verifiedCount > 0
            ? `Extracted ${verifiedCount} of 6 verified fields from page. Missing fields are marked "Not found".`
            : 'No structured product fields were found on this page. Missing fields are marked "Not found".'
        );
      } else {
        // Blog destination (strictly real page data — 20s timeout, never invented defaults)
        const ARTICLE_FETCH_ERROR_MSG =
          'Could not read this page. Paste the details manually or try another link.';
        const controller = new AbortController();
        const timeoutId = window.setTimeout(() => controller.abort(), 20_000);
        let res: Response;
        try {
          res = await fetch('/api/fetch-article-metadata', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              ...authHeaders,
            },
            body: JSON.stringify({ url: queryUrl }),
            signal: controller.signal,
          });
        } finally {
          window.clearTimeout(timeoutId);
        }

        let data: any = null;
        try {
          data = await res.json();
        } catch {}

        if (data?.isNonArticlePage || data?.article?.isNonArticlePage) {
          setExtractedArticle(null);
          setFetchError(data?.error || data?.article?.articleWarning || ARTICLE_PAGE_WARNING);
          return;
        }

        if (!res.ok || !data?.success || !data?.article) {
          setExtractedArticle(null);
          setFetchError(ARTICLE_FETCH_ERROR_MSG);
          return;
        }

        const art: FetchedArticleData = data.article;
        const vf = art.verifiedFields || {
          title: Boolean(art.title?.trim()),
          authors: Boolean(art.author?.name?.trim()),
          journal: Boolean(art.sourceCitation?.publication?.trim()),
          publishedDate: Boolean(art.publishedDate?.trim()),
          doi: Boolean(art.sourceCitation?.doiOrArchive?.trim()),
          abstract: Boolean(art.summary?.trim()),
        };
        const verifiedCount = Object.values(vf).filter(Boolean).length;

        setExtractedArticle({
          ...art,
          bodyText: '',
          articleImage: undefined,
          authorImage: undefined,
          verifiedFields: vf,
        });
        showToast(
          art.isBlockedPage
            ? art.fetchNotice ||
                'Could not read this page (blocked). Paste the title, authors and abstract manually or try another link.'
            : verifiedCount > 0
            ? `Extracted ${verifiedCount} of 6 verified article fields from page. Missing fields are marked "Not found".`
            : 'No structured article fields were found on this page. Missing fields are marked "Not found".'
        );
      }
    } catch (err: any) {
      if (destination === 'shop') {
        console.warn('[Fetcher] Shop product extraction failed:', err);
        setExtractedProduct(null);
        setFetchError(
          err?.message ||
            'Could not fetch this product page to extract real data. No placeholder draft was created.'
        );
        return;
      }

      console.warn('[Fetcher] Science article extraction failed:', err);
      setExtractedArticle(null);
      setFetchError('Could not read this page. Paste the details manually or try another link.');
    } finally {
      setIsFetching(false);
    }
  };

  // Stage Draft for Review (Team Staff always triggers Admin Email Notification)
  const handleStageDraft = async () => {
    if (destination === 'shop' && extractedProduct) {
      if (!isFullAdmin) {
        setIsSubmittingDraft(true);
        try {
          const result = await stagingStorage.submitForAdminApproval(
            {
              destination: 'shop',
              actionType: 'create',
              sourceUrl: extractedProduct.url,
              productData: extractedProduct,
              editorialNotes: `Fetched from ${extractedProduct.partner || 'Affiliate Partner'} by Team Shop Editor.`,
            },
            currentUser
          );
          showToast(
            result.emailSent
              ? 'Submitted product draft for Admin approval · Admin notified by email.'
              : 'Submitted product draft for Admin approval · Logged to Admin approval inbox.'
          );
          setExtractedProduct(null);
          setUrl('');
          setActiveTab('queue');
        } finally {
          setIsSubmittingDraft(false);
        }
        return;
      }

      stagingStorage.addStagedDraft({
        destination: 'shop',
        sourceUrl: extractedProduct.url,
        productData: extractedProduct,
        editorialNotes: `Fetched from ${extractedProduct.partner || 'Affiliate Partner'}.`,
      });
      showToast('Product staged in draft queue for admin review.');
      setExtractedProduct(null);
      setUrl('');
      setActiveTab('queue');
    } else if (destination === 'blog' && extractedArticle) {
      if (!isFullAdmin) {
        setIsSubmittingDraft(true);
        try {
          const result = await stagingStorage.submitForAdminApproval(
            {
              destination: 'blog',
              actionType: 'create',
              sourceUrl: extractedArticle.url,
              articleData: extractedArticle,
              editorialNotes: `Human-authored article from ${extractedArticle.sourceCitation?.publication || 'Scholarly Archive'} submitted by Team Blog Editor.`,
            },
            currentUser
          );
          showToast(
            result.emailSent
              ? 'Submitted article draft for Admin approval · Admin notified by email.'
              : 'Submitted article draft for Admin approval · Logged to Admin approval inbox.'
          );
          setExtractedArticle(null);
          setUrl('');
          setActiveTab('queue');
        } finally {
          setIsSubmittingDraft(false);
        }
        return;
      }

      stagingStorage.addStagedDraft({
        destination: 'blog',
        sourceUrl: extractedArticle.url,
        articleData: extractedArticle,
        editorialNotes: `Human-authored article from ${extractedArticle.sourceCitation?.publication || 'Scholarly Archive'}.`,
      });
      showToast('Article staged in draft queue for admin review.');
      setExtractedArticle(null);
      setUrl('');
      setActiveTab('queue');
    }
  };

  // 1-Click Direct Publish (Admin only — bypasses queue)
  const handleDirectPublish = () => {
    if (!isFullAdmin) return;
    if (destination === 'shop' && extractedProduct) {
      const draft = stagingStorage.addStagedDraft({
        destination: 'shop',
        sourceUrl: extractedProduct.url,
        productData: extractedProduct,
      });
      stagingStorage.approveAndPublishDraft(draft.id, currentUser?.email);
      showToast('Product approved and published directly to Curated Shop!');
      setExtractedProduct(null);
      setUrl('');
    } else if (destination === 'blog' && extractedArticle) {
      const draft = stagingStorage.addStagedDraft({
        destination: 'blog',
        sourceUrl: extractedArticle.url,
        articleData: extractedArticle,
      });
      stagingStorage.approveAndPublishDraft(draft.id, currentUser?.email);
      showToast('Article approved and published directly to Sanctuary Blog!');
      setExtractedArticle(null);
      setUrl('');
    }
  };

  // Queue 1-Click Approve Action (Admin only)
  const handleApproveDraft = (draftId: string) => {
    if (!isFullAdmin) return;
    const res = stagingStorage.approveAndPublishDraft(draftId, currentUser?.email);
    if (res.success) {
      showToast(
        res.destination === 'shop'
          ? 'Approved & published to Curated Shop catalogue!'
          : 'Approved & published to Science & Research Blog!'
      );
    } else {
      showToast(`Approval failed: ${res.error || 'Unknown error'}`);
    }
  };

  // Queue Request Revision / Reject Action (Admin only)
  const handleRejectDraft = (draftId: string) => {
    if (!isFullAdmin) return;
    stagingStorage.rejectDraft(
      draftId,
      rejectNotesInput.trim() || 'Please refine details before live publication.',
      currentUser?.email
    );
    setRejectingDraftId(null);
    setRejectNotesInput('');
    showToast('Revision requested · Draft returned to submitter.');
  };

  // Queue Discard Action
  const handleDiscardDraft = (draftId: string) => {
    stagingStorage.discardDraft(draftId);
    showToast('Draft safely discarded from staging queue.');
  };

  // Filtered Drafts
  const filteredDrafts = scopedDrafts.filter((d) => {
    const matchesDest = queueFilter === 'all' || d.destination === queueFilter;
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'pending' && d.status === 'pending_review') ||
      (statusFilter === 'rejected' && d.status === 'rejected') ||
      (statusFilter === 'approved' && d.status === 'approved');
    const title =
      d.destination === 'shop'
        ? d.productData?.title || ''
        : d.articleData?.title || '';
    const author =
      d.destination === 'shop'
        ? d.productData?.partner || ''
        : d.articleData?.author?.name || '';
    const matchesSearch =
      searchDraftQuery.trim() === '' ||
      title.toLowerCase().includes(searchDraftQuery.toLowerCase()) ||
      author.toLowerCase().includes(searchDraftQuery.toLowerCase()) ||
      (d.submittedByEmail || '').toLowerCase().includes(searchDraftQuery.toLowerCase()) ||
      d.sourceUrl.toLowerCase().includes(searchDraftQuery.toLowerCase());
    return matchesDest && matchesStatus && matchesSearch;
  });

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 px-4 py-3 bg-slate-900 border border-sky-500/40 text-slate-100 rounded-xl shadow-2xl flex items-center gap-2 text-xs animate-in slide-in-from-bottom-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-2xl p-4 sm:p-6 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-sky-400 font-medium mb-1">
            <Download className="w-4 h-4 text-sky-400 shrink-0" />
            <span>Sanctuary Ingestion Engine</span>
            <span aria-hidden="true">·</span>
            <span>Automated Metadata &amp; Content Extraction</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-100">
            Content &amp; Link Fetcher
          </h2>
          <p className="text-xs sm:text-sm text-slate-400 mt-1 max-w-2xl">
            {isFullAdmin
              ? 'Import affiliate products or free-to-share research articles from verified human authors. Review extracted metadata and team submissions in the staging draft queue before publishing live.'
              : 'Fetch affiliate products or scholarly research articles into the Staging Draft Queue. Every submission notifies the Administrator by email and stays in Staging until approved.'}
          </p>
        </div>

        {/* View Switcher: Fetcher vs Staging Queue */}
        <div className="flex items-center gap-1.5 p-1 bg-slate-950 border border-slate-800 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('fetcher')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer ${
              activeTab === 'fetcher'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Fetch New Link</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('queue')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all flex items-center gap-1.5 cursor-pointer relative ${
              activeTab === 'queue'
                ? 'bg-sky-500 text-slate-950 shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Staging Queue</span>
            {pendingDraftsCount > 0 && (
              <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-mono font-bold ${
                activeTab === 'queue'
                  ? 'bg-slate-950 text-sky-400'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
              }`}>
                {pendingDraftsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {activeTab === 'fetcher' ? (
        /* =================================================================== */
        /* TAB 1: FETCHER WORKSPACE                                            */
        /* =================================================================== */
        <div className="space-y-6">
          {/* Destination Selector */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div>
                <span className="text-xs font-semibold text-slate-200 block">
                  Step 1: Choose Ingestion Destination
                </span>
                <span className="text-[11px] text-slate-400">
                  Select whether this link is an affiliate audio/spiritual tool or a research article.
                </span>
              </div>
              <div className="flex items-center gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {allowShop && (
                  <button
                    type="button"
                    onClick={() => {
                      setDestination('shop');
                      setExtractedProduct(null);
                      setExtractedArticle(null);
                      setFetchError(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      destination === 'shop'
                        ? 'bg-gradient-to-r from-emerald-500 to-sky-500 text-slate-950 font-bold shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Curated Shop (Affiliate Gear)</span>
                  </button>
                )}
                {allowBlog && (
                  <button
                    type="button"
                    onClick={() => {
                      setDestination('blog');
                      setExtractedProduct(null);
                      setExtractedArticle(null);
                      setFetchError(null);
                    }}
                    className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                      destination === 'blog'
                        ? 'bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-bold shadow-sm'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Science Blog (Human Article)</span>
                  </button>
                )}
              </div>
            </div>

            {/* URL Input Form */}
            <div className="space-y-3">
              <label htmlFor="fetch-url-input" className="text-xs font-semibold text-slate-300 block">
                {destination === 'shop'
                  ? 'Paste Affiliate Link or Product URL (Amazon, Sweetwater, Thomann, Artisan Maker):'
                  : 'Paste Research Article or Paper URL (PubMed, Nature, Substack, Open Access Scholar):'}
              </label>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                <div className="relative flex-1">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                    <LinkIcon className="w-4 h-4" />
                  </div>
                  <input
                    id="fetch-url-input"
                    type="url"
                    value={url}
                    onChange={(e) => {
                      setUrl(e.target.value);
                      if (fetchError) setFetchError(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleFetch();
                    }}
                    placeholder={
                      destination === 'shop'
                        ? 'https://www.amazon.com/dp/... or https://www.thomann.de/...'
                        : 'https://pubmed.ncbi.nlm.nih.gov/... or https://www.nature.com/articles/...'
                    }
                    className="w-full bg-slate-950 border border-slate-700/80 rounded-xl pl-9 pr-3 py-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400 transition-colors"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleFetch()}
                    disabled={isFetching || !url.trim()}
                    className="flex-1 sm:flex-none px-4 py-2.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer"
                  >
                    {isFetching ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Extracting...</span>
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        <span>Fetch &amp; Extract</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const text = await navigator.clipboard.readText();
                        if (text && text.startsWith('http')) {
                          setUrl(text);
                          handleFetch(text);
                        } else {
                          showToast('No valid URL found in clipboard.');
                        }
                      } catch (e) {
                        showToast('Clipboard access was not granted.');
                      }
                    }}
                    className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-300 text-xs font-medium border border-slate-700 transition-colors cursor-pointer shrink-0"
                    title="Paste from clipboard and fetch immediately"
                  >
                    Paste
                  </button>
                </div>
              </div>

              {fetchError && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{fetchError}</span>
                </div>
              )}
            </div>

            {/* Verification Presets Showcase */}
            <div className="pt-2 border-t border-slate-800/80">
              <span className="text-[11px] text-slate-400 font-medium block mb-2">
                Verified Presets (Click to instant-test extraction):
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(destination === 'shop' ? SHOP_PRESETS : BLOG_PRESETS).map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setUrl(p.url);
                      handleFetch(p.url);
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950/80 hover:bg-slate-850 border border-slate-800 text-[11px] text-slate-300 flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3 h-3 text-sky-400 shrink-0" />
                    <span className="truncate max-w-[240px] sm:max-w-xs">{p.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* =============================================================== */}
          {/* EXTRACTED PREVIEW CARD (SHOP DESTINATION)                       */}
          {/* =============================================================== */}
          {extractedProduct && destination === 'shop' && (
            <div className="bg-slate-900 border border-emerald-500/40 rounded-2xl p-4 sm:p-6 space-y-5 shadow-2xl animate-in fade-in">
              {/* Card Header with Status & Attribution */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-xs text-emerald-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>Extracted Product Preview &amp; Harmonic Customizer</span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-400 font-mono">
                    Partner: <strong className="text-sky-300">{extractedProduct.partner}</strong>
                  </span>
                  <span className="text-slate-600">·</span>
                  {extractedProduct.photos && extractedProduct.photos.length > 0 ? (
                    <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold">
                      {extractedProduct.photos.length} Real Photos Found
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-amber-300 text-[10px] font-mono font-bold">
                      Images: Not found
                    </span>
                  )}
                </div>
              </div>

              {extractedProduct.fetchNotice && (
                <div className="p-3 rounded-xl bg-amber-950/35 border border-amber-500/35 text-xs text-amber-200 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                  <span>{extractedProduct.fetchNotice}</span>
                </div>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* ========================================================= */}
                {/* LEFT COLUMN: REAL PHOTO MANAGER & GALLERY (5 of 12 cols)  */}
                {/* ========================================================= */}
                <div className="lg:col-span-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
                        <span>Images ({extractedProduct.photos?.length || 0})</span>
                      </span>
                      {renderFieldStatusBadge(
                        Boolean(
                          extractedProduct.verifiedFields?.images &&
                            extractedProduct.photos &&
                            extractedProduct.photos.length > 0
                        )
                      )}
                    </div>
                    {extractedProduct.photos && extractedProduct.photos.length > 0 && (
                      <span className="text-[10px] text-slate-400">
                        Click any photo to set as cover
                      </span>
                    )}
                  </div>

                  {/* Primary Large Cover Photo */}
                  <div className="aspect-square rounded-2xl bg-slate-950 border border-slate-800 overflow-hidden relative group/img shadow-inner flex items-center justify-center">
                    {extractedProduct.image || extractedProduct.photos?.[0] ? (
                      <>
                        <img
                          src={extractedProduct.image || extractedProduct.photos?.[0]}
                          alt={extractedProduct.title || 'Extracted product image'}
                          className="w-full h-full object-cover transition-transform duration-500 group-hover/img:scale-105"
                          referrerPolicy="no-referrer"
                          onError={() => {
                            const broken = extractedProduct.image || extractedProduct.photos?.[0];
                            const remaining = (extractedProduct.photos || []).filter((p) => p !== broken);
                            setExtractedProduct({
                              ...extractedProduct,
                              photos: remaining,
                              image: remaining[0] || '',
                              verifiedFields: {
                                title: Boolean(extractedProduct.verifiedFields?.title),
                                price: Boolean(extractedProduct.verifiedFields?.price),
                                description: Boolean(extractedProduct.verifiedFields?.description),
                                rating: Boolean(extractedProduct.verifiedFields?.rating),
                                reviewsCount: Boolean(extractedProduct.verifiedFields?.reviewsCount),
                                images: remaining.length > 0 && Boolean(extractedProduct.verifiedFields?.images),
                              },
                            });
                          }}
                        />
                        <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-slate-950/85 backdrop-blur-md border border-emerald-500/40 text-emerald-300 text-[10px] font-bold font-mono flex items-center gap-1 shadow-md">
                          <Check className="w-3 h-3 text-emerald-400" />
                          <span>Primary Cover Photo</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => setPreviewPhotoModalUrl(extractedProduct.image || extractedProduct.photos?.[0])}
                          className="absolute bottom-2.5 right-2.5 p-2 rounded-xl bg-slate-950/80 hover:bg-slate-900 border border-slate-700 text-slate-300 text-[11px] font-medium flex items-center gap-1 backdrop-blur-sm cursor-pointer transition-colors shadow-md"
                          title="Inspect full resolution"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Enlarge</span>
                        </button>
                      </>
                    ) : (
                      <div className="p-6 text-center space-y-2">
                        <ImageIcon className="w-8 h-8 text-slate-600 mx-auto" />
                        <p className="text-xs font-semibold text-slate-400">No product images found on page</p>
                        <div>{renderFieldStatusBadge(false)}</div>
                      </div>
                    )}
                  </div>

                  {/* Extracted Photos Thumbnails Strip */}
                  {extractedProduct.photos && extractedProduct.photos.length > 0 && (
                    <div className="space-y-1.5">
                      <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-48 overflow-y-auto p-1 bg-slate-950/60 rounded-xl border border-slate-800/80">
                        {extractedProduct.photos.map((ph, idx) => {
                          const isCover = (extractedProduct.image || extractedProduct.photos[0]) === ph;
                          return (
                            <div
                              key={idx}
                              className={`relative group aspect-square rounded-xl overflow-hidden border cursor-pointer transition-all ${
                                isCover
                                  ? 'border-emerald-400 ring-2 ring-emerald-400/50 shadow-md scale-95'
                                  : 'border-slate-800 hover:border-sky-400 opacity-80 hover:opacity-100'
                              }`}
                              onClick={() => setExtractedProduct({ ...extractedProduct, image: ph })}
                              title={isCover ? 'Current cover photo' : 'Click to select as cover'}
                            >
                              <img
                                src={ph}
                                alt={`photo-${idx + 1}`}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                              {isCover && (
                                <div className="absolute inset-0 bg-emerald-950/30 flex items-center justify-center pointer-events-none">
                                  <div className="w-4 h-4 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center font-bold text-[9px]">
                                    ✓
                                  </div>
                                </div>
                              )}
                              {/* Remove individual photo button */}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const updated = extractedProduct.photos.filter((p) => p !== ph);
                                  const newCover = isCover ? updated[0] || '' : extractedProduct.image;
                                  setExtractedProduct({
                                    ...extractedProduct,
                                    photos: updated,
                                    image: newCover,
                                  });
                                  showToast('Photo removed from product gallery.');
                                }}
                                className="absolute top-1 right-1 p-1 rounded-md bg-slate-950/90 text-rose-400 hover:text-white hover:bg-rose-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
                                title="Remove photo"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Add Real Photo URL Input Field */}
                  <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-xl space-y-2">
                    <span className="text-[11px] font-semibold text-slate-300 block">
                      + Add Real Photo URL directly:
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        placeholder="https://... (CDN or manufacturer high-res photo)"
                        value={newPhotoUrlInput}
                        onChange={(e) => setNewPhotoUrlInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            const val = newPhotoUrlInput.trim();
                            if (val && val.startsWith('http')) {
                              const curr = extractedProduct.photos || [];
                              setExtractedProduct({
                                ...extractedProduct,
                                photos: [val, ...curr],
                                image: val,
                              });
                              setNewPhotoUrlInput('');
                              showToast('Custom photo added & set as cover!');
                            }
                          }
                        }}
                        className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          const val = newPhotoUrlInput.trim();
                          if (val && val.startsWith('http')) {
                            const curr = extractedProduct.photos || [];
                            setExtractedProduct({
                              ...extractedProduct,
                              photos: [val, ...curr],
                              image: val,
                            });
                            setNewPhotoUrlInput('');
                            showToast('Custom photo added & set as cover!');
                          } else {
                            showToast('Please enter a valid URL starting with http:// or https://');
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0 transition-colors"
                      >
                        Add
                      </button>
                    </div>
                  </div>
                </div>

                {/* ========================================================= */}
                {/* RIGHT COLUMN: DETAILS, DROPDOWNS & DESCRIPTIONS (7 of 12)  */}
                {/* ========================================================= */}
                <div className="lg:col-span-7 space-y-4">
                  {/* Title & Tagline */}
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                        Product Title:
                      </label>
                      {renderFieldStatusBadge(
                        Boolean(extractedProduct.verifiedFields?.title && extractedProduct.title.trim())
                      )}
                    </div>
                    <input
                      type="text"
                      value={extractedProduct.title}
                      onChange={(e) =>
                        setExtractedProduct({ ...extractedProduct, title: e.target.value })
                      }
                      placeholder="Not found on page"
                      className="w-full text-base sm:text-lg font-bold text-slate-100 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={extractedProduct.tagline}
                      onChange={(e) =>
                        setExtractedProduct({ ...extractedProduct, tagline: e.target.value })
                      }
                      placeholder="Optional subtitle / tagline"
                      className="w-full text-xs text-slate-400 bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  {/* Price, Rating, Review Count & Partner Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <label className="text-[11px] font-semibold text-slate-400">
                          Price:
                        </label>
                        {renderFieldStatusBadge(
                          Boolean(extractedProduct.verifiedFields?.price && extractedProduct.price.trim())
                        )}
                      </div>
                      <input
                        type="text"
                        value={extractedProduct.price}
                        onChange={(e) =>
                          setExtractedProduct({ ...extractedProduct, price: e.target.value })
                        }
                        placeholder="Not found"
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-1.5 text-xs text-emerald-400 font-bold font-mono placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Partner Brand:
                      </label>
                      <input
                        type="text"
                        value={extractedProduct.partner}
                        onChange={(e) =>
                          setExtractedProduct({ ...extractedProduct, partner: e.target.value })
                        }
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 focus:border-sky-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <label className="text-[11px] font-semibold text-slate-400">
                          Rating:
                        </label>
                        {renderFieldStatusBadge(
                          Boolean(
                            extractedProduct.verifiedFields?.rating &&
                              extractedProduct.rating !== null &&
                              extractedProduct.rating !== undefined
                          )
                        )}
                      </div>
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="5"
                        value={extractedProduct.rating ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const parsed = raw === '' ? null : parseFloat(raw);
                          setExtractedProduct({
                            ...extractedProduct,
                            rating: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                          });
                        }}
                        placeholder="Not found"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-mono text-amber-300 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between gap-1.5 mb-1">
                        <label className="text-[11px] font-semibold text-slate-400">
                          Review Count:
                        </label>
                        {renderFieldStatusBadge(
                          Boolean(
                            extractedProduct.verifiedFields?.reviewsCount &&
                              extractedProduct.reviewsCount !== null &&
                              extractedProduct.reviewsCount !== undefined
                          )
                        )}
                      </div>
                      <input
                        type="number"
                        step="1"
                        min="0"
                        value={extractedProduct.reviewsCount ?? ''}
                        onChange={(e) => {
                          const raw = e.target.value.trim();
                          const parsed = raw === '' ? null : parseInt(raw, 10);
                          setExtractedProduct({
                            ...extractedProduct,
                            reviewsCount: parsed !== null && Number.isFinite(parsed) ? parsed : null,
                          });
                        }}
                        placeholder="Not found"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs font-mono text-slate-200 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* ======================================================= */}
                  {/* DROPDOWN 1: SANCTUARY CATEGORY                          */}
                  {/* ======================================================= */}
                  <div className="space-y-1.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                    <label
                      htmlFor="select-sanctuary-category"
                      className="text-xs font-semibold text-slate-200 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5 text-emerald-400">
                        <Tag className="w-3.5 h-3.5" />
                        <span>Sanctuary Category (Dropdown)</span>
                      </span>
                      <span className="text-[10px] text-slate-400 font-mono">
                        Active: {extractedProduct.category}
                      </span>
                    </label>
                    <select
                      id="select-sanctuary-category"
                      value={extractedProduct.category}
                      onChange={(e) =>
                        setExtractedProduct({
                          ...extractedProduct,
                          category: e.target.value as any,
                        })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 font-medium focus:border-emerald-400 focus:outline-none cursor-pointer"
                    >
                      {SANCTUARY_CATEGORIES.map((cat) => (
                        <option
                          key={cat.value}
                          value={cat.value}
                          className="bg-slate-900 text-slate-100 py-1"
                        >
                          {cat.icon} {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* ======================================================= */}
                  {/* DROPDOWN 2: SANCTUARY HARMONIC SUPPORTED                 */}
                  {/* ======================================================= */}
                  <div className="space-y-1.5 p-3 rounded-xl bg-slate-950/70 border border-slate-800">
                    <label
                      htmlFor="select-harmonic-supported"
                      className="text-xs font-semibold text-slate-200 flex items-center justify-between"
                    >
                      <span className="flex items-center gap-1.5 text-amber-300">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Sanctuary Harmonic Supported (Dropdown)</span>
                      </span>
                      <span className="text-[10px] text-amber-300/80 font-mono">
                        Tuning Filter
                      </span>
                    </label>
                    <select
                      id="select-harmonic-supported"
                      value={
                        extractedProduct.harmonicSupported ||
                        '432Hz Concert Pitch (Natural Harmonic / Heart Tuning)'
                      }
                      onChange={(e) => {
                        const val = e.target.value;
                        setExtractedProduct({
                          ...extractedProduct,
                          harmonicSupported: val,
                          badge: `★ ${val}`,
                        });
                      }}
                      className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-amber-200 font-medium focus:border-amber-400 focus:outline-none cursor-pointer"
                    >
                      {SANCTUARY_HARMONICS.map((h) => (
                        <option
                          key={h.value}
                          value={h.value}
                          className="bg-slate-900 text-slate-100 py-1"
                        >
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* ======================================================= */}
                  {/* DESCRIPTION SUITE: ORIGINAL, SHORT & LONG OPTIONS       */}
                  {/* ======================================================= */}
                  <div className="space-y-2 p-3.5 rounded-xl bg-slate-950/70 border border-slate-800">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800/80 pb-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-sky-400" />
                          <span>Description</span>
                        </span>
                        {renderFieldStatusBadge(
                          Boolean(
                            extractedProduct.verifiedFields?.description &&
                              extractedProduct.description.trim()
                          )
                        )}
                      </div>

                      {/* Segmented Tabs */}
                      <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-slate-800 shrink-0">
                        <button
                          type="button"
                          onClick={() => setProductDescTab('original')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                            productDescTab === 'original'
                              ? 'bg-sky-500 text-slate-950 font-bold shadow-xs'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Original / Main
                        </button>
                        <button
                          type="button"
                          onClick={() => setProductDescTab('short')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                            productDescTab === 'short'
                              ? 'bg-emerald-500 text-slate-950 font-bold shadow-xs'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Short Description
                        </button>
                        <button
                          type="button"
                          onClick={() => setProductDescTab('long')}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                            productDescTab === 'long'
                              ? 'bg-purple-500 text-white font-bold shadow-xs'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          Long Description
                        </button>
                      </div>
                    </div>

                    {/* Active Description Editor Tab */}
                    {productDescTab === 'original' && (
                      <div className="space-y-2 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span>Original link description parsed from e-commerce page:</span>
                          <span className="font-mono">
                            {extractedProduct.description?.length || 0} chars
                          </span>
                        </div>
                        <textarea
                          rows={4}
                          value={extractedProduct.description || ''}
                          onChange={(e) =>
                            setExtractedProduct({
                              ...extractedProduct,
                              description: e.target.value,
                            })
                          }
                          placeholder="Not found on page"
                          className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700/80 rounded-xl p-3 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                        />
                      </div>
                    )}

                    {productDescTab === 'short' && (
                      <div className="space-y-2 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="text-emerald-400 font-medium">
                            Short Summary (Used for mobile quick cards &amp; audio preview tooltips):
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const generated = handleAutoGenerateShort(extractedProduct);
                                setExtractedProduct({
                                  ...extractedProduct,
                                  shortDescription: generated,
                                });
                                showToast('Short summary auto-generated from main description.');
                              }}
                              className="px-2 py-0.5 rounded bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-[10px] font-semibold border border-emerald-500/40 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Wand2 className="w-2.5 h-2.5" />
                              <span>Auto-Generate from Main</span>
                            </button>
                            <span className="font-mono text-slate-400">
                              {extractedProduct.shortDescription?.length || 0} / 160 chars
                            </span>
                          </div>
                        </div>
                        <textarea
                          rows={3}
                          value={extractedProduct.shortDescription || ''}
                          onChange={(e) =>
                            setExtractedProduct({
                              ...extractedProduct,
                              shortDescription: e.target.value,
                            })
                          }
                          placeholder="Brief 1-2 sentence short summary for quick catalogue cards..."
                          className="w-full text-xs text-emerald-200 bg-slate-900 border border-emerald-500/40 rounded-xl p-3 focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                    )}

                    {productDescTab === 'long' && (
                      <div className="space-y-2 animate-in fade-in duration-150">
                        <div className="flex items-center justify-between text-[11px] text-slate-400">
                          <span className="text-purple-300 font-medium">
                            Long Description Dossier (Detailed sanctuary testing, acoustic specifications &amp; meditation protocol):
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const generated = handleGenerateHarmonicTemplate(extractedProduct);
                                setExtractedProduct({
                                  ...extractedProduct,
                                  longDescription: generated,
                                });
                                showToast('Sanctuary harmonic long description template applied.');
                              }}
                              className="px-2 py-0.5 rounded bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-[10px] font-semibold border border-purple-500/40 flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Wand2 className="w-2.5 h-2.5" />
                              <span>Generate Harmonic Template</span>
                            </button>
                            <span className="font-mono text-slate-400">
                              {extractedProduct.longDescription?.length || 0} chars
                            </span>
                          </div>
                        </div>
                        <textarea
                          rows={5}
                          value={extractedProduct.longDescription || ''}
                          onChange={(e) =>
                            setExtractedProduct({
                              ...extractedProduct,
                              longDescription: e.target.value,
                            })
                          }
                          placeholder="Detailed multi-paragraph sanctuary long description dossier..."
                          className="w-full text-xs text-purple-100 bg-slate-900 border border-purple-500/40 rounded-xl p-3 focus:border-purple-400 focus:outline-none font-mono"
                        />
                      </div>
                    )}
                  </div>

                  {/* Sanctuary Harmonic Pros */}
                  {extractedProduct.pros && extractedProduct.pros.length > 0 && (
                    <div className="space-y-1.5 p-3 rounded-xl bg-slate-950/60 border border-slate-800/80">
                      <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider block">
                        Sanctuary Harmonic Pros:
                      </span>
                      <ul className="space-y-1 text-xs text-slate-300">
                        {extractedProduct.pros.map((pro, idx) => (
                          <li key={idx} className="flex items-center gap-1.5">
                            <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            <span>{pro}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      disabled={isSubmittingDraft}
                      onClick={handleStageDraft}
                      className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all whitespace-nowrap"
                    >
                      {isFullAdmin ? <Layers className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                      <span>
                        {isSubmittingDraft
                          ? 'Submitting...'
                          : isFullAdmin
                          ? 'Stage Draft for Admin Review'
                          : 'Submit for Admin Approval'}
                      </span>
                    </button>

                    {isFullAdmin && (
                      <button
                        type="button"
                        onClick={handleDirectPublish}
                        className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-all whitespace-nowrap"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>1-Click Direct Publish to Shop</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setExtractedProduct(null)}
                      className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-slate-200 text-xs transition-colors cursor-pointer ml-auto"
                    >
                      Discard Preview
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* =============================================================== */}
          {/* EXTRACTED PREVIEW CARD (BLOG DESTINATION)                        */}
          {/* =============================================================== */}
          {extractedArticle && destination === 'blog' && (
            <div className="bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 sm:p-6 space-y-4 shadow-xl animate-in fade-in">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div className="flex items-center gap-2 text-xs text-indigo-400 font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Extracted Research Article Preview</span>
                </div>
                {extractedArticle.sourceCitation?.publication && (
                  <span className="text-xs text-slate-400 font-mono">
                    Journal: <strong className="text-sky-300">{extractedArticle.sourceCitation.publication}</strong>
                  </span>
                )}
              </div>

              {extractedArticle.fetchNotice && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 text-xs flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                  <span>{extractedArticle.fetchNotice}</span>
                </div>
              )}

              <div className="space-y-4">
                {/* 1. Article Title */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Title:
                    </label>
                    {renderFieldStatusBadge(
                      Boolean(extractedArticle.verifiedFields?.title && extractedArticle.title.trim())
                    )}
                  </div>
                  <input
                    type="text"
                    value={extractedArticle.title}
                    onChange={(e) =>
                      setExtractedArticle({
                        ...extractedArticle,
                        title: e.target.value,
                        sourceCitation: {
                          ...extractedArticle.sourceCitation,
                          workTitle: e.target.value,
                        },
                      })
                    }
                    placeholder="Not found on page"
                    className="w-full text-base sm:text-lg font-bold text-slate-100 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {/* 2. Authors (Shown only when real authors were extracted; never defaults or shows fake author card/photo/badges) */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Authors:
                    </label>
                    {renderFieldStatusBadge(
                      Boolean(extractedArticle.verifiedFields?.authors && extractedArticle.author?.name?.trim())
                    )}
                  </div>
                  {extractedArticle.verifiedFields?.authors || extractedArticle.isBlockedPage ? (
                    <input
                      type="text"
                      value={extractedArticle.author.name}
                      onChange={(e) =>
                        setExtractedArticle({
                          ...extractedArticle,
                          author: {
                            ...extractedArticle.author,
                            name: e.target.value,
                          },
                        })
                      }
                      placeholder={extractedArticle.isBlockedPage ? 'Paste authors manually' : 'Not found on page'}
                      className="w-full text-xs text-slate-100 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                  ) : (
                    <p className="text-xs text-slate-500 bg-slate-950/60 border border-slate-800/80 rounded-xl px-3 py-2">
                      No authors found on page.
                    </p>
                  )}
                </div>

                {/* 3, 4, 5. Journal, Publication Date, DOI */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-400">
                        Journal:
                      </label>
                      {renderFieldStatusBadge(
                        Boolean(
                          extractedArticle.verifiedFields?.journal &&
                            extractedArticle.sourceCitation?.publication?.trim()
                        )
                      )}
                    </div>
                    <input
                      type="text"
                      value={extractedArticle.sourceCitation?.publication || ''}
                      onChange={(e) =>
                        setExtractedArticle({
                          ...extractedArticle,
                          sourceCitation: {
                            ...extractedArticle.sourceCitation,
                            publication: e.target.value,
                          },
                        })
                      }
                      placeholder="Not found"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-400">
                        Publication Date:
                      </label>
                      {renderFieldStatusBadge(
                        Boolean(
                          extractedArticle.verifiedFields?.publishedDate &&
                            extractedArticle.publishedDate?.trim()
                        )
                      )}
                    </div>
                    <input
                      type="text"
                      value={extractedArticle.publishedDate || ''}
                      onChange={(e) =>
                        setExtractedArticle({
                          ...extractedArticle,
                          publishedDate: e.target.value,
                          sourceCitation: {
                            ...extractedArticle.sourceCitation,
                            yearOrDate: e.target.value,
                          },
                        })
                      }
                      placeholder="Not found"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-slate-200 font-mono placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between gap-1.5">
                      <label className="text-[11px] font-semibold text-slate-400">
                        DOI:
                      </label>
                      {renderFieldStatusBadge(
                        Boolean(
                          extractedArticle.verifiedFields?.doi &&
                            extractedArticle.sourceCitation?.doiOrArchive?.trim()
                        )
                      )}
                    </div>
                    <input
                      type="text"
                      value={extractedArticle.sourceCitation?.doiOrArchive || ''}
                      onChange={(e) =>
                        setExtractedArticle({
                          ...extractedArticle,
                          sourceCitation: {
                            ...extractedArticle.sourceCitation,
                            doiOrArchive: e.target.value,
                          },
                        })
                      }
                      placeholder="Not found"
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-2.5 py-1.5 text-xs text-sky-300 font-mono placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                {/* 6. Abstract */}
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                      Abstract:
                    </label>
                    {renderFieldStatusBadge(
                      Boolean(extractedArticle.verifiedFields?.abstract && extractedArticle.summary?.trim())
                    )}
                  </div>
                  <textarea
                    rows={5}
                    value={extractedArticle.summary}
                    onChange={(e) =>
                      setExtractedArticle({
                        ...extractedArticle,
                        summary: e.target.value,
                        content: e.target.value.trim()
                          ? [{ heading: 'Abstract', body: [e.target.value] }]
                          : [],
                      })
                    }
                    placeholder="Not found on page"
                    className="w-full text-xs text-slate-300 bg-slate-950/80 border border-slate-800 rounded-xl p-2.5 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {/* 7. Full article text (optional) */}
                <FullArticleTextField
                  id="fetched-article-body-text"
                  value={extractedArticle.bodyText || ''}
                  onChange={(nextBodyText) =>
                    setExtractedArticle({
                      ...extractedArticle,
                      bodyText: nextBodyText,
                    })
                  }
                />

                {/* 8. Optional Article image & Author image */}
                <div className="space-y-3 pt-1">
                  <ArticleImageSlotField
                    idPrefix="fetched-article-image"
                    label="Article image"
                    description="A picture that fits the article."
                    variant="article"
                    value={extractedArticle.articleImage}
                    onChange={(nextArticleImage) =>
                      setExtractedArticle({
                        ...extractedArticle,
                        articleImage: nextArticleImage,
                      })
                    }
                  />

                  <ArticleImageSlotField
                    idPrefix="fetched-author-image"
                    label="Author image"
                    description="A small photo of the author."
                    helperText="Only use a photo we have permission to publish."
                    variant="author"
                    value={extractedArticle.authorImage}
                    onChange={(nextAuthorImage) =>
                      setExtractedArticle({
                        ...extractedArticle,
                        authorImage: nextAuthorImage,
                      })
                    }
                  />
                </div>

                {/* Actions */}
                <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={isSubmittingDraft}
                    onClick={handleStageDraft}
                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 hover:from-indigo-400 hover:to-purple-400 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2 shadow-md cursor-pointer transition-all whitespace-nowrap"
                  >
                    {isFullAdmin ? <Layers className="w-4 h-4" /> : <Send className="w-4 h-4" />}
                    <span>
                      {isSubmittingDraft
                        ? 'Submitting...'
                        : isFullAdmin
                        ? 'Stage Draft for Admin Review'
                        : 'Submit for Admin Approval'}
                    </span>
                  </button>

                  {isFullAdmin && (
                    <button
                      type="button"
                      onClick={handleDirectPublish}
                      className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-all whitespace-nowrap"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>1-Click Direct Publish to Blog</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setExtractedArticle(null)}
                    className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 text-slate-400 hover:text-slate-200 text-xs transition-colors cursor-pointer ml-auto"
                  >
                    Discard Preview
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* =================================================================== */
        /* TAB 2: STAGING DRAFT QUEUE                                          */
        /* =================================================================== */
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 mr-1 flex items-center gap-1">
                <Filter className="w-3.5 h-3.5" />
                <span>Filter:</span>
              </span>

              {/* Destination Filter */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs">
                {allowShop && allowBlog && (
                  <button
                    type="button"
                    onClick={() => setQueueFilter('all')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      queueFilter === 'all'
                        ? 'bg-sky-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    All Types ({scopedDrafts.length})
                  </button>
                )}
                {allowShop && (
                  <button
                    type="button"
                    onClick={() => setQueueFilter('shop')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      queueFilter === 'shop'
                        ? 'bg-emerald-500 text-slate-950 font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Shop ({scopedDrafts.filter((d) => d.destination === 'shop').length})
                  </button>
                )}
                {allowBlog && (
                  <button
                    type="button"
                    onClick={() => setQueueFilter('blog')}
                    className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                      queueFilter === 'blog'
                        ? 'bg-indigo-500 text-white font-bold'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Blog ({scopedDrafts.filter((d) => d.destination === 'blog').length})
                  </button>
                )}
              </div>

              {/* Status Filter */}
              <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 text-xs flex-wrap">
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap ${
                    statusFilter === 'all' ? 'text-sky-300 font-bold underline' : 'text-slate-400'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('pending')}
                  className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap tabular-nums ${
                    statusFilter === 'pending' ? 'text-amber-300 font-bold underline' : 'text-slate-400'
                  }`}
                >
                  Pending ({scopedDrafts.filter((d) => d.status === 'pending_review').length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('rejected')}
                  className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap tabular-nums ${
                    statusFilter === 'rejected' ? 'text-rose-300 font-bold underline' : 'text-slate-400'
                  }`}
                >
                  Revision ({scopedDrafts.filter((d) => d.status === 'rejected').length})
                </button>
                <button
                  type="button"
                  onClick={() => setStatusFilter('approved')}
                  className={`px-2 py-1 rounded-lg cursor-pointer whitespace-nowrap tabular-nums ${
                    statusFilter === 'approved' ? 'text-emerald-300 font-bold underline' : 'text-slate-400'
                  }`}
                >
                  Approved ({scopedDrafts.filter((d) => d.status === 'approved').length})
                </button>
              </div>
            </div>

            {/* Search Input */}
            <div className="relative w-full md:w-64">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchDraftQuery}
                onChange={(e) => setSearchDraftQuery(e.target.value)}
                placeholder="Search staged drafts..."
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-sky-400"
              />
            </div>
          </div>

          {/* Drafts List */}
          {filteredDrafts.length === 0 ? (
            <div className="bg-slate-900/40 border border-slate-800/80 rounded-2xl p-12 text-center space-y-3">
              <Layers className="w-8 h-8 text-slate-600 mx-auto" />
              <h4 className="text-sm font-semibold text-slate-300">No drafts in this queue</h4>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                No items match your active filters. Paste a new external URL above to extract metadata and stage it for review.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('fetcher')}
                className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Fetch a New URL</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredDrafts.map((draft) => {
                const isShop = draft.destination === 'shop';
                const title = isShop ? draft.productData?.title : draft.articleData?.title;
                const authorOrPartner = isShop
                  ? draft.productData?.partner
                  : draft.articleData?.author?.name;
                const image = isShop
                  ? draft.productData?.image || draft.productData?.photos?.[0]
                  : !draft.articleData?.articleImage?.url && !draft.articleData?.authorImage?.url
                  ? draft.articleData?.author?.avatar
                  : undefined;

                return (
                  <div
                    key={draft.id}
                    className={`bg-slate-900/90 border rounded-2xl p-4 sm:p-5 transition-all shadow-sm ${
                      draft.status === 'approved'
                        ? 'border-emerald-500/30 bg-emerald-950/10'
                        : draft.status === 'rejected'
                        ? 'border-rose-500/35 bg-rose-950/10'
                        : 'border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
                      <div className="flex flex-wrap items-center gap-2 text-[11px]">
                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                            isShop
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                          }`}
                        >
                          {isShop ? 'Shop Product' : 'Research Blog'}
                        </span>

                        <span
                          className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold uppercase ${
                            draft.status === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                              : draft.status === 'rejected'
                              ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                          }`}
                        >
                          {draft.status === 'approved'
                            ? '✓ Published Live'
                            : draft.status === 'rejected'
                            ? 'Revision Requested'
                            : 'Pending Admin Approval'}
                        </span>

                        {draft.actionType === 'update' && (
                          <span className="text-[10px] font-mono text-sky-300">
                            · Edit Proposal
                          </span>
                        )}

                        {draft.submittedByEmail && (
                          <span className="text-slate-400">
                            · Submitted by <strong className="text-slate-200">{draft.submittedByName || draft.submittedByEmail}</strong>
                          </span>
                        )}

                        {draft.emailNotification && (
                          <span className="text-slate-400 inline-flex items-center gap-1">
                            · <Mail className="w-3 h-3 text-sky-400" />
                            <span>
                              {draft.emailNotification.status === 'sent'
                                ? 'Admin emailed'
                                : 'In Admin approval inbox'}
                            </span>
                          </span>
                        )}

                        <span className="text-slate-500 font-mono tabular-nums hidden sm:inline">
                          · {new Date(draft.fetchedAt).toLocaleDateString()}
                        </span>
                      </div>

                      <a
                        href={sanitizeExternalUrl(draft.sourceUrl, '#')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] text-sky-400 hover:text-sky-300 flex items-center gap-1 font-mono truncate max-w-xs"
                      >
                        <span className="truncate">{draft.sourceUrl}</span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    </div>

                    <div className="py-3 flex flex-col md:flex-row items-start md:items-center gap-4">
                      {image && (
                        <img
                          src={image}
                          alt={title}
                          className="w-14 h-14 rounded-xl object-cover border border-slate-800 shrink-0"
                          referrerPolicy="no-referrer"
                        />
                      )}
                      <div className="min-w-0 flex-1 space-y-1">
                        <h4 className="text-sm sm:text-base font-bold text-slate-100 truncate">
                          {title}
                        </h4>
                        <div className="text-xs text-slate-400 flex flex-wrap items-center gap-2">
                          <span>By/Partner: <strong className="text-slate-200">{authorOrPartner}</strong></span>
                          {isShop && draft.productData?.price && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-emerald-400 font-mono font-bold">
                                {draft.productData.price}
                              </span>
                            </>
                          )}
                          {!isShop && draft.articleData?.sourceCitation?.publication && (
                            <>
                              <span className="text-slate-600">·</span>
                              <span className="text-indigo-300 font-mono">
                                {draft.articleData.sourceCitation.publication}
                              </span>
                            </>
                          )}
                        </div>
                        {draft.editorialNotes && (
                          <p className="text-[11px] text-slate-500 italic">
                            "{draft.editorialNotes}"
                          </p>
                        )}
                        {draft.reviewNotes && (
                          <p className="text-[11px] text-rose-300 bg-rose-950/40 border border-rose-500/30 rounded-lg px-2.5 py-1.5 mt-1">
                            <strong>Admin Review Note:</strong> {draft.reviewNotes}
                          </p>
                        )}
                        {!isShop && (
                          <div className="mt-2 pt-2 border-t border-slate-800/70 space-y-1">
                            <div className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="font-semibold text-slate-400 uppercase tracking-wider">
                                Full article text
                              </span>
                              {draft.articleData?.bodyText && draft.articleData.bodyText.trim().length > 0 && (
                                <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                                  {draft.articleData.bodyText.length.toLocaleString()} chars
                                </span>
                              )}
                            </div>
                            {draft.articleData?.bodyText && draft.articleData.bodyText.trim().length > 0 ? (
                              <div className="max-h-48 overflow-y-auto rounded-xl bg-slate-950/90 border border-slate-800 p-3 text-xs text-slate-300 leading-relaxed whitespace-pre-wrap break-words">
                                {draft.articleData.bodyText}
                              </div>
                            ) : (
                              <p className="text-[11px] text-slate-500 italic">No full text added</p>
                            )}

                            {/* Attached Article & Author Images (Admin Approval View) */}
                            {(() => {
                              const articleImgUrl = sanitizeArticleImageUrl(
                                draft.articleData?.articleImage?.url
                              );
                              const authorImgUrl = sanitizeArticleImageUrl(
                                draft.articleData?.authorImage?.url
                              );
                              if (!articleImgUrl && !authorImgUrl) return null;
                              return (
                                <div className="pt-2 mt-2 border-t border-slate-800/70 grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {articleImgUrl && (
                                    <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                                      <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                        Article image
                                      </div>
                                      <div className="rounded-lg overflow-hidden border border-slate-800 bg-slate-900/60 flex items-center justify-center">
                                        <img
                                          src={articleImgUrl}
                                          alt={draft.articleData?.articleImage?.alt || title || 'Article image'}
                                          loading="lazy"
                                          referrerPolicy="no-referrer"
                                          className="max-h-32 w-auto h-auto object-contain"
                                        />
                                      </div>
                                      <div className="text-[11px] text-slate-300 space-y-0.5 break-words">
                                        <div>
                                          <span className="text-slate-500">Alt text:</span>{' '}
                                          {draft.articleData?.articleImage?.alt?.trim() || (
                                            <span className="text-slate-500 italic">Not set</span>
                                          )}
                                        </div>
                                        <div>
                                          <span className="text-slate-500">Credit / license:</span>{' '}
                                          {draft.articleData?.articleImage?.credit?.trim() || (
                                            <span className="text-slate-500 italic">None</span>
                                          )}
                                        </div>
                                      </div>
                                    </div>
                                  )}

                                  {authorImgUrl && (
                                    <div className="p-2.5 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                                      <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                                        Author image
                                      </div>
                                      <div className="flex items-center gap-3">
                                        <img
                                          src={authorImgUrl}
                                          alt={
                                            draft.articleData?.authorImage?.alt ||
                                            authorOrPartner ||
                                            'Author image'
                                          }
                                          loading="lazy"
                                          referrerPolicy="no-referrer"
                                          className="w-12 h-12 rounded-full object-cover border border-slate-700 shrink-0"
                                        />
                                        <div className="text-[11px] text-slate-300 space-y-0.5 min-w-0 break-words">
                                          <div>
                                            <span className="text-slate-500">Alt text:</span>{' '}
                                            {draft.articleData?.authorImage?.alt?.trim() || (
                                              <span className="text-slate-500 italic">Not set</span>
                                            )}
                                          </div>
                                          <div>
                                            <span className="text-slate-500">Credit / license:</span>{' '}
                                            {draft.articleData?.authorImage?.credit?.trim() || (
                                              <span className="text-slate-500 italic">None</span>
                                            )}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })()}
                          </div>
                        )}
                      </div>

                      {/* Draft Action Buttons */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 md:pt-0 w-full md:w-auto justify-end">
                        {draft.status === 'pending_review' || draft.status === 'rejected' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDraft(JSON.parse(JSON.stringify(draft)));
                                setEditingDraftDescTab('original');
                                setEditingDraftNewPhotoUrl('');
                              }}
                              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                              title="Edit draft details before approval"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-sky-400" />
                              <span>{draft.status === 'rejected' && !isFullAdmin ? 'Revise & Resubmit' : 'Edit Draft'}</span>
                            </button>

                            {isFullAdmin && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRejectingDraftId(rejectingDraftId === draft.id ? null : draft.id);
                                    setRejectNotesInput(draft.reviewNotes || '');
                                  }}
                                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-rose-950/60 text-rose-300 border border-slate-700 hover:border-rose-500/40 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                  <span>Request Revision</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => handleApproveDraft(draft.id)}
                                  className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm transition-all cursor-pointer whitespace-nowrap"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Approve &amp; Publish Live</span>
                                </button>
                              </>
                            )}
                          </>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            {isShop && onNavigateToShop && (
                              <button
                                type="button"
                                onClick={onNavigateToShop}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs font-semibold border border-emerald-500/40 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View in Shop</span>
                              </button>
                            )}
                            {!isShop && onNavigateToBlog && (
                              <button
                                type="button"
                                onClick={onNavigateToBlog}
                                className="px-3 py-1.5 rounded-lg bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-300 text-xs font-semibold border border-indigo-500/40 flex items-center gap-1 cursor-pointer whitespace-nowrap"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>View on Blog</span>
                              </button>
                            )}
                          </div>
                        )}

                        {(isFullAdmin || draft.status !== 'approved') && (
                          <button
                            type="button"
                            onClick={() => handleDiscardDraft(draft.id)}
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-300 hover:bg-rose-950/40 border border-transparent hover:border-rose-500/40 transition-colors cursor-pointer"
                            title="Discard this draft"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Inline Admin Request Revision Box */}
                    {isFullAdmin && rejectingDraftId === draft.id && (
                      <div className="mt-3 pt-3 border-t border-slate-800/80 flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                        <input
                          type="text"
                          value={rejectNotesInput}
                          onChange={(e) => setRejectNotesInput(e.target.value)}
                          placeholder="Add review note for the team editor (e.g., verify affiliate URL or citation)..."
                          className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-rose-400"
                        />
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setRejectingDraftId(null)}
                            className="px-3 py-2 rounded-xl bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRejectDraft(draft.id)}
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                          >
                            Send Revision Note
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* EDIT STAGED DRAFT MODAL                                             */}
      {/* =================================================================== */}
      {editingDraft && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/85 backdrop-blur-md overflow-y-auto"
        >
          <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-3xl w-full max-h-[92dvh] flex flex-col shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="p-4 border-b border-slate-800 flex items-center justify-between bg-slate-900/95 sticky top-0 z-10">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-sky-500/20 text-sky-400 border border-sky-500/40 flex items-center justify-center">
                  <Edit3 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Edit Staged {editingDraft.destination === 'shop' ? 'Shop Product' : 'Blog Article'} Draft
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Customize Category, Harmonic Tuning, Descriptions &amp; Photos before approval.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4">
              {editingDraft.destination === 'shop' && editingDraft.productData && (
                <>
                  {/* Photo Preview & Management */}
                  <div className="space-y-2">
                    <label className="text-[11px] font-semibold text-slate-300 block">
                      Product Photos ({editingDraft.productData.photos?.length || 0}):
                    </label>
                    <div className="flex items-start gap-4">
                      <div className="w-24 h-24 rounded-xl bg-slate-950 border border-slate-800 overflow-hidden shrink-0 relative flex items-center justify-center">
                        {editingDraft.productData.image || editingDraft.productData.photos?.[0] ? (
                          <>
                            <img
                              src={editingDraft.productData.image || editingDraft.productData.photos?.[0]}
                              alt="Cover"
                              className="w-full h-full object-cover"
                              referrerPolicy="no-referrer"
                            />
                            <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-slate-950/80 text-[9px] text-emerald-300 font-bold">
                              Cover
                            </span>
                          </>
                        ) : (
                          <span className="text-[10px] text-slate-500 text-center px-1">Not found</span>
                        )}
                      </div>

                      <div className="flex-1 space-y-2">
                        {/* Thumbnails */}
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {editingDraft.productData.photos?.map((ph, idx) => {
                            const isCover = (editingDraft.productData?.image || editingDraft.productData?.photos?.[0]) === ph;
                            return (
                              <div
                                key={idx}
                                className={`relative w-12 h-12 rounded-lg overflow-hidden border cursor-pointer ${
                                  isCover ? 'border-emerald-400 ring-2 ring-emerald-400/50' : 'border-slate-800 opacity-80'
                                }`}
                                onClick={() => {
                                  if (editingDraft.productData) {
                                    setEditingDraft({
                                      ...editingDraft,
                                      productData: {
                                        ...editingDraft.productData,
                                        image: ph,
                                      },
                                    });
                                  }
                                }}
                              >
                                <img src={ph} alt="thumb" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                              </div>
                            );
                          })}
                        </div>

                        {/* Add custom photo input */}
                        <div className="flex items-center gap-1.5">
                          <input
                            type="url"
                            placeholder="Add photo URL..."
                            value={editingDraftNewPhotoUrl}
                            onChange={(e) => setEditingDraftNewPhotoUrl(e.target.value)}
                            className="flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              const val = editingDraftNewPhotoUrl.trim();
                              if (val && val.startsWith('http') && editingDraft.productData) {
                                const curr = editingDraft.productData.photos || [];
                                setEditingDraft({
                                  ...editingDraft,
                                  productData: {
                                    ...editingDraft.productData,
                                    photos: [val, ...curr],
                                    image: val,
                                  },
                                });
                                setEditingDraftNewPhotoUrl('');
                                showToast('Photo added to draft!');
                              }
                            }}
                            className="px-2.5 py-1 bg-sky-500 text-slate-950 font-bold text-xs rounded-lg cursor-pointer"
                          >
                            Add
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Title & Price */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Title:
                      </label>
                      <input
                        type="text"
                        value={editingDraft.productData.title}
                        onChange={(e) => {
                          if (editingDraft.productData) {
                            setEditingDraft({
                              ...editingDraft,
                              productData: {
                                ...editingDraft.productData,
                                title: e.target.value,
                              },
                            });
                          }
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-100 font-bold focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        Price:
                      </label>
                      <input
                        type="text"
                        value={editingDraft.productData.price}
                        onChange={(e) => {
                          if (editingDraft.productData) {
                            setEditingDraft({
                              ...editingDraft,
                              productData: {
                                ...editingDraft.productData,
                                price: e.target.value,
                              },
                            });
                          }
                        }}
                        className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-emerald-400 font-bold font-mono focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Category Dropdown */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-emerald-400 block">
                      Category (Dropdown):
                    </label>
                    <select
                      value={editingDraft.productData.category}
                      onChange={(e) => {
                        if (editingDraft.productData) {
                          setEditingDraft({
                            ...editingDraft,
                            productData: {
                              ...editingDraft.productData,
                              category: e.target.value as any,
                            },
                          });
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-100 focus:border-emerald-400 focus:outline-none cursor-pointer"
                    >
                      {SANCTUARY_CATEGORIES.map((cat) => (
                        <option key={cat.value} value={cat.value} className="bg-slate-900 text-slate-100">
                          {cat.icon} {cat.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Sanctuary Harmonic Supported Dropdown */}
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-amber-300 block">
                      Sanctuary Harmonic Supported (Dropdown):
                    </label>
                    <select
                      value={
                        editingDraft.productData.harmonicSupported ||
                        '432Hz Concert Pitch (Natural Harmonic / Heart Tuning)'
                      }
                      onChange={(e) => {
                        if (editingDraft.productData) {
                          const val = e.target.value;
                          setEditingDraft({
                            ...editingDraft,
                            productData: {
                              ...editingDraft.productData,
                              harmonicSupported: val,
                              badge: `★ ${val}`,
                            },
                          });
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-amber-200 focus:border-amber-400 focus:outline-none cursor-pointer"
                    >
                      {SANCTUARY_HARMONICS.map((h) => (
                        <option key={h.value} value={h.value} className="bg-slate-900 text-slate-100">
                          {h.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Description Suite (Original, Short, Long) */}
                  <div className="space-y-2 p-3 rounded-xl bg-slate-950/80 border border-slate-800">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <span className="text-xs font-semibold text-slate-200">
                        Description Suite:
                      </span>
                      <div className="flex items-center gap-1 p-0.5 bg-slate-900 rounded-lg border border-slate-800 text-[11px]">
                        <button
                          type="button"
                          onClick={() => setEditingDraftDescTab('original')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            editingDraftDescTab === 'original' ? 'bg-sky-500 text-slate-950 font-bold' : 'text-slate-400'
                          }`}
                        >
                          Original
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDraftDescTab('short')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            editingDraftDescTab === 'short' ? 'bg-emerald-500 text-slate-950 font-bold' : 'text-slate-400'
                          }`}
                        >
                          Short
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingDraftDescTab('long')}
                          className={`px-2 py-0.5 rounded cursor-pointer ${
                            editingDraftDescTab === 'long' ? 'bg-purple-500 text-white font-bold' : 'text-slate-400'
                          }`}
                        >
                          Long Dossier
                        </button>
                      </div>
                    </div>

                    {editingDraftDescTab === 'original' && (
                      <textarea
                        rows={3}
                        value={editingDraft.productData.description || ''}
                        onChange={(e) => {
                          if (editingDraft.productData) {
                            setEditingDraft({
                              ...editingDraft,
                              productData: {
                                ...editingDraft.productData,
                                description: e.target.value,
                              },
                            });
                          }
                        }}
                        className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-xl p-2.5 focus:border-sky-400 focus:outline-none"
                        placeholder="Original product description..."
                      />
                    )}

                    {editingDraftDescTab === 'short' && (
                      <textarea
                        rows={3}
                        value={editingDraft.productData.shortDescription || ''}
                        onChange={(e) => {
                          if (editingDraft.productData) {
                            setEditingDraft({
                              ...editingDraft,
                              productData: {
                                ...editingDraft.productData,
                                shortDescription: e.target.value,
                              },
                            });
                          }
                        }}
                        className="w-full text-xs text-emerald-200 bg-slate-900 border border-emerald-500/40 rounded-xl p-2.5 focus:border-emerald-400 focus:outline-none"
                        placeholder="Short card summary (1-2 sentences)..."
                      />
                    )}

                    {editingDraftDescTab === 'long' && (
                      <textarea
                        rows={5}
                        value={editingDraft.productData.longDescription || ''}
                        onChange={(e) => {
                          if (editingDraft.productData) {
                            setEditingDraft({
                              ...editingDraft,
                              productData: {
                                ...editingDraft.productData,
                                longDescription: e.target.value,
                              },
                            });
                          }
                        }}
                        className="w-full text-xs text-purple-200 bg-slate-900 border border-purple-500/40 rounded-xl p-2.5 focus:border-purple-400 focus:outline-none font-mono"
                        placeholder="Long acoustic specifications dossier..."
                      />
                    )}
                  </div>
                </>
              )}

              {editingDraft.destination === 'blog' && editingDraft.articleData && (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Article Title:
                    </label>
                    <input
                      type="text"
                      value={editingDraft.articleData.title}
                      onChange={(e) => {
                        if (editingDraft.articleData) {
                          setEditingDraft({
                            ...editingDraft,
                            articleData: {
                              ...editingDraft.articleData,
                              title: e.target.value,
                            },
                          });
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-100 font-bold focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Author Name:
                    </label>
                    <input
                      type="text"
                      value={editingDraft.articleData.author?.name || ''}
                      onChange={(e) => {
                        if (editingDraft.articleData) {
                          setEditingDraft({
                            ...editingDraft,
                            articleData: {
                              ...editingDraft.articleData,
                              author: {
                                ...editingDraft.articleData.author,
                                name: e.target.value,
                              },
                            },
                          });
                        }
                      }}
                      className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-100 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                      Abstract / Summary:
                    </label>
                    <textarea
                      rows={4}
                      value={editingDraft.articleData.summary || ''}
                      onChange={(e) => {
                        if (editingDraft.articleData) {
                          setEditingDraft({
                            ...editingDraft,
                            articleData: {
                              ...editingDraft.articleData,
                              summary: e.target.value,
                            },
                          });
                        }
                      }}
                      className="w-full text-xs text-slate-200 bg-slate-950 border border-slate-700 rounded-xl p-2.5 focus:border-sky-400 focus:outline-none"
                    />
                  </div>

                  <FullArticleTextField
                    id="edit-draft-article-body-text"
                    value={editingDraft.articleData.bodyText || ''}
                    onChange={(nextBodyText) => {
                      if (editingDraft.articleData) {
                        setEditingDraft({
                          ...editingDraft,
                          articleData: {
                            ...editingDraft.articleData,
                            bodyText: nextBodyText,
                          },
                        });
                      }
                    }}
                  />

                  <div className="space-y-3 pt-1">
                    <ArticleImageSlotField
                      idPrefix="edit-draft-article-image"
                      label="Article image"
                      description="A picture that fits the article."
                      variant="article"
                      value={editingDraft.articleData.articleImage}
                      onChange={(nextArticleImage) => {
                        if (editingDraft.articleData) {
                          setEditingDraft({
                            ...editingDraft,
                            articleData: {
                              ...editingDraft.articleData,
                              articleImage: nextArticleImage,
                            },
                          });
                        }
                      }}
                    />

                    <ArticleImageSlotField
                      idPrefix="edit-draft-author-image"
                      label="Author image"
                      description="A small photo of the author."
                      helperText="Only use a photo we have permission to publish."
                      variant="author"
                      value={editingDraft.articleData.authorImage}
                      onChange={(nextAuthorImage) => {
                        if (editingDraft.articleData) {
                          setEditingDraft({
                            ...editingDraft,
                            articleData: {
                              ...editingDraft.articleData,
                              authorImage: nextAuthorImage,
                            },
                          });
                        }
                      }}
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer Actions */}
            <div className="p-4 border-t border-slate-800 bg-slate-900/95 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setEditingDraft(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer transition-colors"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                {isFullAdmin ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (editingDraft) {
                          stagingStorage.updateStagedDraft(editingDraft.id, {
                            productData: editingDraft.productData,
                            articleData: editingDraft.articleData,
                          });
                          showToast('Draft changes saved successfully.');
                          setEditingDraft(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-colors whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Save Changes</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (editingDraft) {
                          stagingStorage.updateStagedDraft(editingDraft.id, {
                            productData: editingDraft.productData,
                            articleData: editingDraft.articleData,
                          });
                          handleApproveDraft(editingDraft.id);
                          setEditingDraft(null);
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-all whitespace-nowrap"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Save &amp; Approve Live</span>
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    disabled={isSubmittingDraft}
                    onClick={async () => {
                      if (!editingDraft) return;
                      setIsSubmittingDraft(true);
                      try {
                        const res = await stagingStorage.resubmitDraftForApproval(editingDraft.id, {
                          productData: editingDraft.productData,
                          articleData: editingDraft.articleData,
                        });
                        showToast(
                          res.emailSent
                            ? 'Draft saved & resubmitted for Admin approval · Admin notified by email.'
                            : 'Draft saved & resubmitted for Admin approval · Logged to Admin inbox.'
                        );
                        setEditingDraft(null);
                      } finally {
                        setIsSubmittingDraft(false);
                      }
                    }}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-sky-500 hover:from-emerald-400 hover:to-sky-400 disabled:opacity-50 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md cursor-pointer transition-all whitespace-nowrap"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{isSubmittingDraft ? 'Resubmitting...' : 'Save & Resubmit for Approval'}</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* PHOTO LIGHTBOX MODAL                                                */}
      {/* =================================================================== */}
      {previewPhotoModalUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewPhotoModalUrl(null)}
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-950/90 backdrop-blur-md cursor-zoom-out"
        >
          <div
            className="max-w-3xl max-h-[85vh] relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl bg-slate-950"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={previewPhotoModalUrl}
              alt="Enlarged preview"
              className="w-full h-full object-contain max-h-[80vh]"
              referrerPolicy="no-referrer"
            />
            <button
              type="button"
              onClick={() => setPreviewPhotoModalUrl(null)}
              className="absolute top-3 right-3 p-2 rounded-full bg-slate-900/80 text-slate-200 hover:bg-slate-800 cursor-pointer shadow-lg"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
