import React, { useState, useEffect } from 'react';
import {
  Flame,
  Sparkles,
  Heart,
  Play,
  Pause,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Send,
  BellRing,
  Award,
  Sparkle,
  Plus,
  Edit3,
  Trash2,
  Layers,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
  X,
  ExternalLink,
  Star,
} from 'lucide-react';
import { audioEngine } from '../services/audioEngine';
import { SpiritualProduct, SPIRITUAL_AND_AUDIO_PRODUCTS } from '../data/spiritualProducts';
import { affiliateStorage, AffiliateProduct } from '../services/affiliateStorage';
import { MinimalPermissionUser } from '../services/teamPermissions';
import { applyPageSeo } from '../services/seo';
import { sanitizeExternalUrl, sanitizeHttpsImageUrl } from '../services/safeUrl';
import { useSiteContent } from '../services/siteContent';

const ShopAddProductModal = React.lazy(() =>
  import('./ShopAddProductModal').then((m) => ({ default: m.ShopAddProductModal }))
);

export type { SpiritualProduct };
export { SPIRITUAL_AND_AUDIO_PRODUCTS };

export interface SpiritualShopSectionProps {
  isAdmin?: boolean;
  isFullAdmin?: boolean;
  canManageShop?: boolean;
  currentUser?: MinimalPermissionUser | null;
  highlightProductId?: string | null;
  onOpenStagingQueue?: () => void;
}

export const SpiritualShopSection: React.FC<SpiritualShopSectionProps> = ({
  isAdmin = false,
  isFullAdmin,
  canManageShop = false,
  currentUser = null,
  highlightProductId = null,
  onOpenStagingQueue,
}) => {
  const hasFullAdmin = isFullAdmin ?? isAdmin;
  const canEditShop = hasFullAdmin || Boolean(canManageShop);

  const [isTestingSound, setIsTestingSound] = useState<string | null>(null);
  const [notifyEmail, setNotifyEmail] = useState<string>('');
  const [isSubscribed, setIsSubscribed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('aura_shop_launch_notify') === 'true';
    } catch {
      return false;
    }
  });
  const [subscribeMessage, setSubscribeMessage] = useState<string | null>(null);

  // Shop Live setting (false = Launching Soon page, true = Real Shop catalog)
  const siteContent = useSiteContent();
  const isShopLive = Boolean(siteContent.shopLive);

  // Live Shop Catalog state (also drives inline Shop Curation bar for Admin & Shop Editor Team Staff)
  const [catalogProducts, setCatalogProducts] = useState<AffiliateProduct[]>(() =>
    affiliateStorage.getProducts()
  );
  const activeLiveProducts = catalogProducts.filter((p) => p.status === 'active');
  const [selectedProduct, setSelectedProduct] = useState<AffiliateProduct | null>(null);
  const [showCatalogManager, setShowCatalogManager] = useState<boolean>(false);
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [editingProduct, setEditingProduct] = useState<AffiliateProduct | null>(null);
  const [draftSubmittedToast, setDraftSubmittedToast] = useState<{
    title: string;
    emailSent: boolean;
  } | null>(null);

  useEffect(() => {
    setCatalogProducts(affiliateStorage.getProducts());
    return affiliateStorage.subscribe((updated) => {
      setCatalogProducts(updated);
    });
  }, []);

  // Apply SEO on mount (without auto-scrolling the page)
  React.useEffect(() => {
    applyPageSeo('gear', false);
  }, [highlightProductId]);

  // Handle Notify Me Submission
  const handleNotifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!notifyEmail || !notifyEmail.includes('@')) return;

    try {
      localStorage.setItem('aura_shop_launch_notify', 'true');
      const savedList = JSON.parse(localStorage.getItem('aura_shop_notify_emails') || '[]');
      if (!savedList.includes(notifyEmail.trim().toLowerCase())) {
        savedList.push(notifyEmail.trim().toLowerCase());
        localStorage.setItem('aura_shop_notify_emails', JSON.stringify(savedList));
      }
    } catch {}

    setIsSubscribed(true);
    setSubscribeMessage('Blessing received! You are on our priority sanctuary launch circle.');
    setNotifyEmail('');
  };

  // Enhanced Sound triggers using Web Audio API via audioEngine
  const handleTriggerAcoustic = async (type: 'bowl' | 'chime' | 'fork' | 'stage' | 'crystal' | 'bundle') => {
    try {
      if (isTestingSound === type) {
        audioEngine.stop();
        setIsTestingSound(null);
        return;
      }

      setIsTestingSound(type);

      if (type === 'bundle') {
        audioEngine.playSacredBundleExperience();
        setTimeout(() => {
          audioEngine.playKoshiElementalChimes();
        }, 1200);
        setTimeout(() => setIsTestingSound(null), 6500);
      } else if (type === 'crystal') {
        audioEngine.playCrystalSingingBowl(432);
        setTimeout(() => setIsTestingSound(null), 7000);
      } else if (type === 'bowl') {
        audioEngine.strikeTibetanBowl();
        setTimeout(() => setIsTestingSound(null), 5500);
      } else if (type === 'chime') {
        audioEngine.playKoshiElementalChimes();
        setTimeout(() => setIsTestingSound(null), 5000);
      } else if (type === 'fork') {
        audioEngine.playTuningFork432();
        setTimeout(() => setIsTestingSound(null), 5500);
      } else if (type === 'stage') {
        audioEngine.playSoundstageSeparationTest();
        setTimeout(() => setIsTestingSound(null), 6000);
      }
    } catch (err) {
      console.warn('Acoustic test trigger notice:', err);
      setIsTestingSound(null);
    }
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* ========================================================================= */}
      {/* INLINE SHOP & AFFILIATE CURATION BAR (ADMIN & SHOP EDITOR TEAM STAFF ONLY) */}
      {/* ========================================================================= */}
      {canEditShop && (
        <div className="rounded-2xl bg-slate-900/90 border border-amber-500/40 p-4 sm:p-5 shadow-xl space-y-3">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center text-amber-300 shrink-0">
                <ShoppingBag className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold text-slate-100">
                    Shop &amp; Affiliate Product Manager
                  </h3>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full border uppercase font-semibold ${
                      hasFullAdmin
                        ? 'bg-indigo-500/20 text-indigo-300 border-indigo-400/40'
                        : 'bg-amber-500/20 text-amber-300 border-amber-400/40'
                    }`}
                  >
                    {hasFullAdmin ? 'Admin Live Publish' : 'Shop Editor • Staging Approval'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {hasFullAdmin
                    ? 'Create, fetch, or edit affiliate products directly on the sanctuary catalog or manage pending team submissions.'
                    : 'Create, fetch from URL, or propose edits to Shop products. All submissions route to Staging and email the Sanctuary Admin for approval.'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={() => {
                  setEditingProduct(null);
                  setIsAddModalOpen(true);
                }}
                className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 hover:from-amber-300 hover:to-orange-300 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{hasFullAdmin ? 'Add / Fetch Affiliate Product' : 'Create / Fetch Product Draft'}</span>
              </button>

              {onOpenStagingQueue && (
                <button
                  type="button"
                  onClick={onOpenStagingQueue}
                  className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>Staging Queue</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowCatalogManager((prev) => !prev)}
                className="px-3 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <span>Catalog ({catalogProducts.length})</span>
                {showCatalogManager ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {draftSubmittedToast && (
            <div className="p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200 flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  <strong className="text-white">&ldquo;{draftSubmittedToast.title}&rdquo;</strong> was saved to Staging for Admin approval
                  {draftSubmittedToast.emailSent
                    ? ' — Sanctuary Admin notified via email.'
                    : ' — queued in Admin Approval Inbox.'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                {onOpenStagingQueue && (
                  <button
                    type="button"
                    onClick={onOpenStagingQueue}
                    className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[11px] font-semibold cursor-pointer"
                  >
                    Open Staging
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setDraftSubmittedToast(null)}
                  className="p-1 text-emerald-300/70 hover:text-emerald-200 cursor-pointer"
                  aria-label="Dismiss notification"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {showCatalogManager && (
            <div className="pt-3 border-t border-slate-800 space-y-2">
              <div className="text-[11px] text-slate-400 flex items-center justify-between">
                <span>Curated Shop &amp; Affiliate Catalog ({catalogProducts.length} items)</span>
                {!hasFullAdmin && (
                  <span className="text-amber-300/90">
                    Edits submit a Staging draft; live deletion is Admin-only.
                  </span>
                )}
              </div>
              {catalogProducts.length === 0 ? (
                <div className="p-6 rounded-xl bg-slate-950/70 border border-slate-800 text-center text-xs text-slate-400">
                  No products yet. Approved drafts will appear here.
                </div>
              ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-80 overflow-y-auto pr-1">
                {catalogProducts.map((product) => {
                  const mainImgUrl = sanitizeHttpsImageUrl(
                    product.productImage?.url ||
                      product.imageUrl ||
                      (product.imageUrl === undefined ? product.photos?.[0] : '')
                  );
                  const mainImgAlt = product.productImage?.alt?.trim() || product.name;
                  const mainImgCredit = product.productImage?.credit?.trim();
                  return (
                  <div
                    key={product.id}
                    className="p-3 rounded-xl bg-slate-950/80 border border-slate-800 hover:border-amber-500/40 flex items-center justify-between gap-2.5 transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {mainImgUrl && (
                        <figure className="shrink-0 space-y-0.5">
                          <img
                            src={mainImgUrl}
                            alt={mainImgAlt}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="max-w-12 max-h-12 w-auto h-auto rounded-lg object-contain border border-slate-800 bg-slate-900"
                          />
                        </figure>
                      )}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 truncate">
                          {product.name}
                        </div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {product.affiliatePartner || product.brand} &bull; <span className="text-amber-300 font-mono">{product.price}</span>
                        </div>
                        {mainImgUrl && mainImgCredit && (
                          <div className="text-[9px] text-slate-500 truncate">
                            {mainImgCredit}
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingProduct(product);
                          setIsAddModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 hover:border-amber-400/50 text-slate-300 hover:text-amber-300 transition-colors cursor-pointer"
                        title={hasFullAdmin ? `Edit "${product.name}"` : `Propose staged edit for "${product.name}"`}
                        aria-label={`Edit ${product.name}`}
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      {hasFullAdmin && (
                        <button
                          type="button"
                          onClick={() => affiliateStorage.deleteProduct(product.id)}
                          className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/50 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                          title={`Delete "${product.name}"`}
                          aria-label={`Delete ${product.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                  );
                })}
              </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ========================================================================= */}
      {/* 1. WELCOME SECTION (HERO BANNER) */}
      {/* ========================================================================= */}
      <div className="relative overflow-hidden bg-gradient-to-b from-slate-900 via-slate-900/95 to-slate-950 border border-slate-800 rounded-3xl p-5 sm:p-7 md:p-9 shadow-2xl">
        {/* Glow Spheres */}
        <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />
        <div className="absolute left-1/3 bottom-0 w-80 h-80 rounded-full bg-sky-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-3xl">
          <div className="flex items-center gap-2.5 flex-wrap mb-4">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-500/25 border border-amber-400/60 text-amber-300 text-xs sm:text-sm font-bold shadow-md">
              <Flame className="w-4 h-4 text-amber-400 animate-pulse" />
              <span>Official Aura Shop</span>
            </div>

            {!isShopLive && (
              <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-amber-400 text-slate-950 font-black text-xs sm:text-sm uppercase tracking-wider shadow-lg shadow-amber-500/40 border border-amber-300 animate-pulse">
                <Clock className="w-4 h-4 text-slate-950" />
                <span>Launching Soon</span>
              </div>
            )}
          </div>

          <h2 className="text-2xl sm:text-4xl md:text-5xl font-light text-slate-100 tracking-tight leading-tight">
            Welcome to the <strong className="text-amber-400 font-extrabold">Aura Shop</strong>
            {!isShopLive && (
              <>
                {' '}
                <span className="text-amber-300 font-bold text-xl sm:text-3xl md:text-4xl block sm:inline mt-1 sm:mt-0">
                  — Launching Soon
                </span>
              </>
            )}
          </h2>
          <div className="text-sm sm:text-base text-slate-300 font-medium mt-1">
            Audio Gear, Mindful Atmosphere, Sacred Incense &amp; Sound Meditation Tools
          </div>

          <p className="text-xs sm:text-sm text-slate-400 mt-2 leading-relaxed">
            Curated acoustic tools and mindful gear tested for 432Hz harmonic coherence, deep meditation, and acoustic comfort.
          </p>

          {/* Interactive Live Acoustic Station */}
          <div className="mt-5 pt-5 border-t border-slate-800/80">
            <div className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span>Interactive Acoustic Sound &amp; Atmosphere Check:</span>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3">

              <button
                type="button"
                onClick={() => handleTriggerAcoustic('chime')}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all shadow-md active:scale-95 cursor-pointer ${
                  isTestingSound === 'chime'
                    ? 'bg-emerald-400 text-slate-950 border border-emerald-300 shadow-emerald-400/30'
                    : 'bg-slate-900 border border-slate-750 text-slate-200 hover:border-emerald-400/50 hover:bg-slate-850'
                }`}
                title={isTestingSound === 'chime' ? 'Stop Koshi Chimes' : 'Ring French Koshi elemental bamboo chimes'}
              >
                {isTestingSound === 'chime' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current animate-pulse text-slate-950" />
                    <span>Stop Koshi Chimes</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-emerald-400 fill-current" />
                    <span>Ring Koshi Chimes</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTriggerAcoustic('fork')}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all shadow-md active:scale-95 cursor-pointer ${
                  isTestingSound === 'fork'
                    ? 'bg-indigo-400 text-slate-950 border border-indigo-300 shadow-indigo-400/30'
                    : 'bg-slate-900 border border-slate-750 text-slate-200 hover:border-indigo-400/50 hover:bg-slate-850'
                }`}
                title={isTestingSound === 'fork' ? 'Stop 432Hz tone' : 'Sound 432Hz pure sinusoidal tuning tone'}
              >
                {isTestingSound === 'fork' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current animate-pulse text-slate-950" />
                    <span>Stop 432Hz Tone</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-indigo-400 fill-current" />
                    <span>432Hz Tuning Tone</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTriggerAcoustic('crystal')}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all shadow-md active:scale-95 cursor-pointer ${
                  isTestingSound === 'crystal'
                    ? 'bg-sky-400 text-slate-950 border border-sky-300 shadow-sky-400/30'
                    : 'bg-slate-900 border border-slate-750 text-slate-200 hover:border-sky-400/50 hover:bg-slate-850'
                }`}
                title={isTestingSound === 'crystal' ? 'Stop Crystal Bowl sound' : 'Sound pure 432Hz quartz crystal singing bowl'}
              >
                {isTestingSound === 'crystal' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current animate-pulse text-slate-950" />
                    <span>Stop Crystal Bowl (432Hz)</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-sky-400 fill-current" />
                    <span>Quartz Crystal Bowl (432Hz)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTriggerAcoustic('bundle')}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all shadow-md active:scale-95 cursor-pointer ${
                  isTestingSound === 'bundle'
                    ? 'bg-gradient-to-r from-amber-400 to-rose-400 text-slate-950 border border-amber-300 shadow-amber-400/30'
                    : 'bg-slate-900 border border-slate-750 text-slate-200 hover:border-amber-400/50 hover:bg-slate-850'
                }`}
                title={isTestingSound === 'bundle' ? 'Stop Sacred Bundle Immersion' : 'Listen to multi-layered Sacred Bundle sound immersion'}
              >
                {isTestingSound === 'bundle' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current animate-pulse text-slate-950" />
                    <span>Stop Sacred Bundle</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 text-amber-300 fill-current" />
                    <span>Sacred Bundle Immersion</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleTriggerAcoustic('stage')}
                className={`min-h-[38px] px-3.5 py-2 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all shadow-md active:scale-95 cursor-pointer ${
                  isTestingSound === 'stage'
                    ? 'bg-rose-500 text-white border-rose-400 shadow-rose-500/30'
                    : 'bg-gradient-to-r from-sky-400 to-indigo-500 border-transparent text-slate-950 hover:from-sky-300 hover:to-indigo-400'
                }`}
                title={isTestingSound === 'stage' ? 'Stop Soundstage Test' : 'Test stereo soundstage separation and 432Hz binaural wave'}
              >
                {isTestingSound === 'stage' ? (
                  <>
                    <Pause className="w-3.5 h-3.5 fill-current animate-pulse" />
                    <span>Stop Soundstage (432Hz)</span>
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    <span>Test Stereo Soundstage (432Hz)</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {isShopLive ? (
        /* ========================================================================= */
        /* 2A. LIVE SHOP CATALOG VIEW (WHEN shopLive === true)                      */
        /* ========================================================================= */
        <section className="space-y-6" aria-label="Aura Shop Catalog">
          {activeLiveProducts.length === 0 ? (
            <div className="rounded-3xl bg-slate-900/80 border border-slate-800 p-10 text-center space-y-2 shadow-xl">
              <p className="text-base font-medium text-slate-200">
                Products are coming soon.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {activeLiveProducts.map((product) => {
                const mainImgUrl = sanitizeHttpsImageUrl(
                  product.productImage?.url ||
                    product.imageUrl ||
                    (product.imageUrl === undefined ? product.photos?.[0] : '')
                );
                const mainImgAlt = product.productImage?.alt?.trim() || product.name;
                const mainImgCredit = product.productImage?.credit?.trim();
                const safeOutboundUrl = sanitizeExternalUrl(product.affiliateUrl, '#');
                const hasOutbound = safeOutboundUrl !== '#';

                return (
                  <article
                    key={product.id}
                    className="rounded-2xl bg-slate-900/90 border border-slate-800 hover:border-amber-500/40 overflow-hidden shadow-lg flex flex-col justify-between transition-colors"
                  >
                    <div
                      onClick={() => setSelectedProduct(product)}
                      className="cursor-pointer flex-1 flex flex-col"
                    >
                      {mainImgUrl && (
                        <figure className="bg-slate-950/90 border-b border-slate-800/80 p-4 flex flex-col items-center justify-center">
                          <img
                            src={mainImgUrl}
                            alt={mainImgAlt}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            className="w-auto max-w-full max-h-56 h-auto object-contain rounded-lg"
                          />
                          {mainImgCredit && (
                            <figcaption className="text-[11px] text-slate-400 mt-2 text-center">
                              {mainImgCredit}
                            </figcaption>
                          )}
                        </figure>
                      )}

                      <div className="p-5 space-y-2.5 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-300/90">
                            {product.affiliatePartner || product.brand}
                          </div>
                          {product.price && (
                            <span className="text-sm font-mono font-bold text-amber-300 shrink-0">
                              {product.price}
                            </span>
                          )}
                        </div>

                        <h3 className="text-base font-bold text-slate-100 leading-snug">
                          {product.name}
                        </h3>

                        {(product.shortDescription || product.description) && (
                          <p className="text-xs text-slate-300 leading-relaxed line-clamp-3">
                            {product.shortDescription || product.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-5 pb-5 pt-2 flex items-center gap-2 border-t border-slate-800/60">
                      <button
                        type="button"
                        onClick={() => setSelectedProduct(product)}
                        className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
                      >
                        View Details
                      </button>
                      {hasOutbound && (
                        <a
                          href={safeOutboundUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => affiliateStorage.recordClick(product.id)}
                          className="ml-auto px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 transition-colors shadow-sm"
                        >
                          <span>View at Partner</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Product Page / Detail View Modal */}
          {selectedProduct && (() => {
            const detailImgUrl = sanitizeHttpsImageUrl(
              selectedProduct.productImage?.url ||
                selectedProduct.imageUrl ||
                (selectedProduct.imageUrl === undefined ? selectedProduct.photos?.[0] : '')
            );
            const detailImgAlt = selectedProduct.productImage?.alt?.trim() || selectedProduct.name;
            const detailImgCredit = selectedProduct.productImage?.credit?.trim();
            const safeDetailUrl = sanitizeExternalUrl(selectedProduct.affiliateUrl, '#');
            const hasDetailLink = safeDetailUrl !== '#';

            return (
              <div
                role="dialog"
                aria-modal="true"
                aria-label={selectedProduct.name}
                className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md"
                onClick={(e) => {
                  if (e.target === e.currentTarget) setSelectedProduct(null);
                }}
              >
                <div className="w-full max-w-2xl max-h-[90dvh] overflow-y-auto rounded-3xl bg-slate-900 border border-slate-700/80 shadow-2xl p-6 space-y-5 text-slate-100">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                        {selectedProduct.affiliatePartner || selectedProduct.brand}
                      </div>
                      <h3 className="text-xl sm:text-2xl font-bold text-white">
                        {selectedProduct.name}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(null)}
                      aria-label="Close product view"
                      className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {detailImgUrl && (
                    <figure className="rounded-2xl bg-slate-950 border border-slate-800 p-4 flex flex-col items-center">
                      <img
                        src={detailImgUrl}
                        alt={detailImgAlt}
                        loading="lazy"
                        referrerPolicy="no-referrer"
                        className="w-auto max-w-full max-h-80 h-auto object-contain rounded-xl"
                      />
                      {detailImgCredit && (
                        <figcaption className="text-[11px] text-slate-400 mt-2 text-center">
                          {detailImgCredit}
                        </figcaption>
                      )}
                    </figure>
                  )}

                  <div className="flex items-center gap-4 flex-wrap text-sm">
                    {selectedProduct.price && (
                      <span className="font-mono font-bold text-lg text-amber-300">
                        {selectedProduct.price}
                      </span>
                    )}
                    {selectedProduct.rating > 0 && (
                      <span className="inline-flex items-center gap-1 text-xs text-slate-300">
                        <Star className="w-3.5 h-3.5 text-amber-400 fill-current" />
                        <span>{selectedProduct.rating}</span>
                        {selectedProduct.reviewCount > 0 && (
                          <span className="text-slate-400">({selectedProduct.reviewCount})</span>
                        )}
                      </span>
                    )}
                    {selectedProduct.harmonicSupported && (
                      <span className="text-xs text-emerald-300 font-medium">
                        {selectedProduct.harmonicSupported}
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                    {selectedProduct.longDescription || selectedProduct.description}
                  </p>

                  {selectedProduct.whyForSanctuary && (
                    <div className="p-4 rounded-2xl bg-slate-950/70 border border-slate-800 space-y-1">
                      <div className="text-xs font-semibold text-amber-300">
                        Why We Curated This
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {selectedProduct.whyForSanctuary}
                      </p>
                    </div>
                  )}

                  {Array.isArray(selectedProduct.pros) && selectedProduct.pros.length > 0 && (
                    <ul className="space-y-1.5 text-xs text-slate-300">
                      {selectedProduct.pros.map((pro, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                          <span>{pro}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {hasDetailLink && (
                    <div className="pt-2 flex justify-end">
                      <a
                        href={safeDetailUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => affiliateStorage.recordClick(selectedProduct.id)}
                        className="px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center gap-2 transition-colors shadow-lg"
                      >
                        <span>Visit Partner Store</span>
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </section>
      ) : (
        /* ========================================================================= */
        /* 2B. LAUNCHING SOON PROMISE SECTION (WHEN shopLive === false)             */
        /* ========================================================================= */
        <div className="relative overflow-hidden bg-gradient-to-br from-slate-900 via-slate-900/90 to-amber-950/30 border border-amber-500/30 rounded-3xl p-6 sm:p-8 md:p-10 shadow-2xl space-y-8">
          {/* Ambient background aura glow */}
          <div className="absolute -top-24 -left-24 w-80 h-80 bg-amber-500/10 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-80 h-80 bg-rose-500/10 rounded-full blur-3xl pointer-events-none" />

          {/* Header Statement */}
          <div className="relative z-10 text-center max-w-2xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-400/10 border border-amber-400/40 text-amber-300 text-xs font-bold uppercase tracking-widest shadow-sm">
              <Sparkle className="w-3.5 h-3.5 text-amber-400 animate-spin" style={{ animationDuration: '6s' }} />
              <span>Our Sacred Promise to Visitors</span>
            </div>

            <h3 className="text-2xl sm:text-3xl md:text-4xl font-light text-slate-100 tracking-tight">
              We Are Launching <strong className="font-bold text-amber-400">Very Soon</strong>
            </h3>

            <p className="text-xs sm:text-sm md:text-base text-slate-300 leading-relaxed font-normal">
              We are hand-crafting and meticulously curating our sanctuary storefront. We promise to bring you certified 
              432Hz harmonic acoustic gear, authentic Himalayan singing bowls, pure organic temple incense, and audiophile 
              sound meditation equipment — all tuned to elevate your daily practice.
            </p>
          </div>

          {/* Feature Preview Cards */}
          <div className="relative z-10 grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-amber-400/30 transition-all space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center text-amber-300 text-lg">
                🥣
              </div>
              <h4 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>Hand-Hammered Tibetan &amp; Crystal Singing Bowls</span>
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Crafted by generational Himalayan artisans and tuned specifically to pure Solfeggio 432Hz, 528Hz, and 639Hz 
                heart frequencies with deep harmonic resonance and sustained overtones.
              </p>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-amber-400/30 transition-all space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-300 text-lg">
                🌿
              </div>
              <h4 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>Sacred Temple Incense &amp; Organic Smudge Bundles</span>
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Ethically wildcrafted Palo Santo, pure white sage, and natural aromatic resins free of synthetic binders, 
                preservatives, or artificial fragrances for deep energetic space clearing.
              </p>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-amber-400/30 transition-all space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-400/30 flex items-center justify-center text-sky-300 text-lg">
                🎧
              </div>
              <h4 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>Audiophile Headphones &amp; 432Hz Soundstage DACs</span>
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Acoustically transparent open-back headphones and low-jitter digital-to-analog converters chosen for pristine 
                micro-detail reproduction in binaural beats and subtle frequency medicine.
              </p>
            </div>

            <div className="p-5 sm:p-6 rounded-2xl bg-slate-950/60 border border-slate-800/80 hover:border-amber-400/30 transition-all space-y-2.5">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/15 border border-indigo-400/30 flex items-center justify-center text-indigo-300 text-lg">
                🕯️
              </div>
              <h4 className="text-sm sm:text-base font-semibold text-slate-100 flex items-center gap-2">
                <span>Mindful Sanctuary Altars, Zafu Cushions &amp; Chimes</span>
              </h4>
              <p className="text-xs text-slate-400 leading-relaxed">
                Organic buckwheat meditation cushions, precision tuned elemental Koshi wind chimes, and handcrafted sacred 
                geometry focal pieces to complete your home sanctuary space.
              </p>
            </div>
          </div>

          {/* Our Sanctuary Pledges & Guarantees */}
          <div className="relative z-10 pt-4 border-t border-slate-800/80">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 space-y-1">
                <ShieldCheck className="w-5 h-5 text-amber-400 mx-auto" />
                <div className="text-[11px] font-bold text-slate-200">100% 432Hz Verified</div>
                <div className="text-[10px] text-slate-400">Tested harmonic coherence</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 space-y-1">
                <Heart className="w-5 h-5 text-rose-400 mx-auto" />
                <div className="text-[11px] font-bold text-slate-200">Ethical &amp; Pure</div>
                <div className="text-[10px] text-slate-400">Zero synthetic fillers</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 space-y-1">
                <Award className="w-5 h-5 text-emerald-400 mx-auto" />
                <div className="text-[11px] font-bold text-slate-200">Artisan Fair Trade</div>
                <div className="text-[10px] text-slate-400">Direct creator support</div>
              </div>

              <div className="p-3 rounded-xl bg-slate-950/40 border border-slate-800/60 space-y-1">
                <Sparkles className="w-5 h-5 text-sky-400 mx-auto" />
                <div className="text-[11px] font-bold text-slate-200">Sanctuary Guarantee</div>
                <div className="text-[10px] text-slate-400">Tested for deep peace</div>
              </div>
            </div>
          </div>

          {/* Launch Invitation Circle Card */}
          <div className="relative z-10 max-w-xl mx-auto p-5 sm:p-6 rounded-2xl bg-gradient-to-r from-amber-500/10 via-slate-950 to-amber-500/10 border border-amber-400/40 text-center space-y-3.5 shadow-xl">
            <div className="w-11 h-11 rounded-2xl bg-amber-400/20 border border-amber-400/40 flex items-center justify-center mx-auto text-amber-300">
              <BellRing className="w-5 h-5 text-amber-300 animate-pulse" />
            </div>

            <div className="space-y-1">
              <h4 className="text-base sm:text-lg font-bold text-slate-100">
                Be the First to Step Inside
              </h4>
              <p className="text-xs text-slate-300 leading-relaxed">
                Leave your email to receive an intimate invitation and launch-day gift when the Aura Shop opens its sanctuary doors.
              </p>
            </div>

            {isSubscribed ? (
              <div className="p-3.5 rounded-xl bg-emerald-500/15 border border-emerald-400/40 text-emerald-200 text-xs flex items-center justify-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>{subscribeMessage || 'You are on our priority sanctuary launch circle! We will notify you upon launch.'}</span>
              </div>
            ) : (
              <form onSubmit={handleNotifySubmit} className="flex flex-col sm:flex-row items-center gap-2 max-w-md mx-auto">
                <input
                  type="email"
                  required
                  placeholder="Enter your email for the launch invitation..."
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  className="w-full sm:flex-1 px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700/80 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400 transition-colors"
                />
                <button
                  type="submit"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-md active:scale-95 cursor-pointer shrink-0"
                >
                  <span>Notify Me</span>
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            )}

            <p className="text-[11px] text-slate-400">
              🕊️ Sacred privacy promise: zero spam, only one warm notification when we launch.
            </p>
          </div>
        </div>
      )}

      {/* Shop Add / Fetch Affiliate Product Modal (Lazy-loaded for Admin & Shop Editor Team Staff) */}
      {canEditShop && isAddModalOpen && (
        <React.Suspense fallback={null}>
          <ShopAddProductModal
            isOpen={isAddModalOpen}
            onClose={() => {
              setIsAddModalOpen(false);
              setEditingProduct(null);
            }}
            editingProduct={editingProduct}
            isFullAdmin={hasFullAdmin}
            currentUser={currentUser}
            onProductAdded={() => {
              setCatalogProducts(affiliateStorage.getProducts());
            }}
            onDraftSubmitted={(info) => {
              setDraftSubmittedToast(info);
            }}
          />
        </React.Suspense>
      )}
    </div>
  );
};

export default SpiritualShopSection;
