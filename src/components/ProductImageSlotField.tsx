import React, { useEffect, useRef, useState } from 'react';
import {
  Image as ImageIcon,
  Link as LinkIcon,
  Trash2,
  AlertCircle,
  RefreshCw,
  Check,
  Eye,
} from 'lucide-react';
import type { ProductImageSlot } from '../server/metadataFetcher';
import { sanitizeHttpsImageUrl } from '../services/safeUrl';

const IMAGE_PROBE_TIMEOUT_MS = 12_000;

export interface ProductImageChangePayload {
  image: string;
  photos: string[];
  productImage: ProductImageSlot | undefined;
}

export interface ProductImageSlotFieldProps {
  idPrefix: string;
  photos?: string[];
  mainImageUrl?: string;
  value?: ProductImageSlot;
  statusBadge?: React.ReactNode;
  onChange: (next: ProductImageChangePayload) => void;
  onEnlarge?: (url: string) => void;
}

function probeImageUrl(url: string): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const img = new window.Image();
    img.referrerPolicy = 'no-referrer';

    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), IMAGE_PROBE_TIMEOUT_MS);

    img.onload = () => {
      finish(img.naturalWidth > 0 && img.naturalHeight > 0);
    };
    img.onerror = () => {
      finish(false);
    };

    img.src = url;
  });
}

function normalizePhotosList(photos?: string[]): string[] {
  if (!Array.isArray(photos)) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of photos) {
    const clean = sanitizeHttpsImageUrl(item);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

export const ProductImageSlotField: React.FC<ProductImageSlotFieldProps> = ({
  idPrefix,
  photos,
  mainImageUrl,
  value,
  statusBadge,
  onChange,
  onEnlarge,
}) => {
  const safePhotos = normalizePhotosList(photos);
  const resolvedMainUrl = sanitizeHttpsImageUrl(
    value?.url || mainImageUrl || ''
  );

  const [urlInput, setUrlInput] = useState<string>('');
  const [altInput, setAltInput] = useState<string>(value?.alt || '');
  const [creditInput, setCreditInput] = useState<string>(value?.credit || '');
  const [error, setError] = useState<string | null>(null);
  const [isValidatingUrl, setIsValidatingUrl] = useState<boolean>(false);
  const probeSeqRef = useRef<number>(0);

  // Keep alt/credit synced when switching drafts or loading a fresh fetch
  useEffect(() => {
    setAltInput(value?.alt || '');
    setCreditInput(value?.credit || '');
    if (!resolvedMainUrl && !value) {
      setError(null);
    }
  }, [value?.url, value?.alt, value?.credit, resolvedMainUrl]);

  const buildSlot = (
    url: string,
    alt: string,
    credit: string
  ): ProductImageSlot | undefined => {
    const clean = sanitizeHttpsImageUrl(url);
    if (!clean) return undefined;
    const trimmedCredit = credit.trim();
    return {
      url: clean,
      alt,
      ...(trimmedCredit ? { credit: trimmedCredit } : {}),
    };
  };

  const handleSelectPhoto = (photoUrl: string) => {
    const clean = sanitizeHttpsImageUrl(photoUrl);
    if (!clean) return;
    setError(null);
    const nextPhotos = safePhotos.includes(clean)
      ? safePhotos
      : [clean, ...safePhotos];
    onChange({
      image: clean,
      photos: nextPhotos,
      productImage: buildSlot(clean, altInput, creditInput),
    });
  };

  const handleRemoveThumbnail = (photoUrl: string) => {
    const updatedPhotos = safePhotos.filter((p) => p !== photoUrl);
    const wasMain = resolvedMainUrl === photoUrl;
    if (wasMain) {
      const nextMain = updatedPhotos[0] || '';
      onChange({
        image: nextMain,
        photos: updatedPhotos,
        productImage: nextMain ? buildSlot(nextMain, altInput, creditInput) : undefined,
      });
    } else {
      onChange({
        image: resolvedMainUrl,
        photos: updatedPhotos,
        productImage: resolvedMainUrl
          ? buildSlot(resolvedMainUrl, altInput, creditInput)
          : undefined,
      });
    }
  };

  const handleRemoveMainImage = () => {
    probeSeqRef.current += 1;
    setIsValidatingUrl(false);
    setUrlInput('');
    setAltInput('');
    setCreditInput('');
    setError(null);
    const updatedPhotos = resolvedMainUrl
      ? safePhotos.filter((p) => p !== resolvedMainUrl)
      : safePhotos;
    onChange({
      image: '',
      photos: updatedPhotos,
      productImage: undefined,
    });
  };

  const handleAddPhotoUrl = async () => {
    const candidate = urlInput.trim();
    setError(null);

    if (!candidate) {
      setError('Please paste an https:// image URL first.');
      return;
    }

    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      setError('Please enter a valid https:// image URL. This URL was not saved.');
      return;
    }

    if (parsed.protocol !== 'https:') {
      setError('Only https:// image URLs are allowed. This URL was not saved.');
      return;
    }

    const normalizedUrl = parsed.href;
    const seq = ++probeSeqRef.current;
    setIsValidatingUrl(true);

    try {
      const ok = await probeImageUrl(normalizedUrl);
      if (seq !== probeSeqRef.current) return;
      if (!ok) {
        setError(
          'Could not load an image from this URL. Check the link and try again. This URL was not saved.'
        );
        return;
      }

      const nextPhotos = [
        normalizedUrl,
        ...safePhotos.filter((p) => p !== normalizedUrl),
      ];
      setUrlInput('');
      onChange({
        image: normalizedUrl,
        photos: nextPhotos,
        productImage: buildSlot(normalizedUrl, altInput, creditInput),
      });
    } finally {
      if (seq === probeSeqRef.current) {
        setIsValidatingUrl(false);
      }
    }
  };

  const handleAltChange = (nextAlt: string) => {
    setAltInput(nextAlt);
    if (resolvedMainUrl) {
      onChange({
        image: resolvedMainUrl,
        photos: safePhotos.length > 0 ? safePhotos : [resolvedMainUrl],
        productImage: buildSlot(resolvedMainUrl, nextAlt, creditInput),
      });
    }
  };

  const handleCreditChange = (nextCredit: string) => {
    setCreditInput(nextCredit);
    if (resolvedMainUrl) {
      onChange({
        image: resolvedMainUrl,
        photos: safePhotos.length > 0 ? safePhotos : [resolvedMainUrl],
        productImage: buildSlot(resolvedMainUrl, altInput, nextCredit),
      });
    }
  };

  const hasRemovableContent = Boolean(
    resolvedMainUrl || altInput.trim() || creditInput.trim() || urlInput.trim() || error
  );

  return (
    <div className="p-3.5 rounded-xl bg-slate-950/75 border border-slate-800 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
            <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
            <span>
              Product image
              {safePhotos.length > 0 ? ` (${safePhotos.length} found)` : ''}
            </span>
          </span>
          {statusBadge}
        </div>

        {hasRemovableContent && (
          <button
            type="button"
            onClick={handleRemoveMainImage}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/50 text-[11px] font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* Main Image Small Preview (only when a valid main image is set — never shows stock/placeholder pictures) */}
      {resolvedMainUrl ? (
        <div className="p-2.5 rounded-xl bg-slate-900/85 border border-slate-800 flex items-center gap-3">
          <div className="relative shrink-0 rounded-lg overflow-hidden border border-slate-700 bg-slate-950/80 flex items-center justify-center">
            <img
              src={resolvedMainUrl}
              alt={altInput || 'Product image preview'}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => {
                setError(
                  'This image could not be loaded. Pick another image, remove it, or paste a working https:// image URL.'
                );
              }}
              className="max-h-28 max-w-[140px] w-auto h-auto object-contain"
            />
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-300">
              <Check className="w-3 h-3 text-emerald-400 shrink-0" />
              <span>Main product image</span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono truncate">
              {resolvedMainUrl}
            </div>
            {onEnlarge && (
              <button
                type="button"
                onClick={() => onEnlarge(resolvedMainUrl)}
                className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 font-medium cursor-pointer"
              >
                <Eye className="w-3 h-3" />
                <span>Inspect full size</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-slate-400">
          {safePhotos.length > 0
            ? 'No main image selected. Click one of the fetched photos below or paste an https:// image URL.'
            : 'No product images found. Paste an https:// image URL below to attach a main image.'}
        </p>
      )}

      {/* Fetched / Saved Photo Picker Thumbnails */}
      {safePhotos.length > 0 && (
        <div className="space-y-1.5">
          <div className="text-[10px] text-slate-400">
            Click a photo to set it as the main product image:
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-5 gap-2 max-h-40 overflow-y-auto p-1.5 bg-slate-950/70 rounded-xl border border-slate-800/80">
            {safePhotos.map((ph, idx) => {
              const isMain = resolvedMainUrl === ph;
              return (
                <div
                  key={`${ph}-${idx}`}
                  className={`relative group aspect-square rounded-lg overflow-hidden border cursor-pointer transition-all bg-slate-900 ${
                    isMain
                      ? 'border-emerald-400 ring-2 ring-emerald-400/50 shadow-sm'
                      : 'border-slate-800 hover:border-sky-400 opacity-85 hover:opacity-100'
                  }`}
                  onClick={() => handleSelectPhoto(ph)}
                  title={isMain ? 'Current main product image' : 'Click to use as main image'}
                >
                  <img
                    src={ph}
                    alt={`Product photo ${idx + 1}`}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain p-0.5"
                  />
                  {isMain && (
                    <div className="absolute top-1 left-1 w-4 h-4 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center font-bold text-[9px] shadow">
                      ✓
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleRemoveThumbnail(ph);
                    }}
                    className="absolute top-1 right-1 p-1 rounded-md bg-slate-950/90 text-rose-400 hover:text-white hover:bg-rose-600 opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer shadow-sm"
                    title="Remove photo from list"
                    aria-label="Remove photo"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Manual HTTPS Image URL Input + "Add Real Photo URL" button (works even when 0 images were fetched) */}
      <div className="space-y-1.5">
        <label
          htmlFor={`${idPrefix}-url`}
          className="text-[11px] font-semibold text-slate-300 block"
        >
          Image URL (https only)
        </label>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <LinkIcon className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id={`${idPrefix}-url`}
              type="url"
              value={urlInput}
              onChange={(e) => {
                setUrlInput(e.target.value);
                if (error) setError(null);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void handleAddPhotoUrl();
                }
              }}
              placeholder="https://... (paste a direct image URL)"
              className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-100 bg-slate-900 border border-slate-700 rounded-xl placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            disabled={isValidatingUrl}
            onClick={() => void handleAddPhotoUrl()}
            className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:opacity-50 text-slate-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors whitespace-nowrap"
          >
            {isValidatingUrl ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Checking...</span>
              </>
            ) : (
              <span>Add Real Photo URL</span>
            )}
          </button>
        </div>
      </div>

      {/* Inline Validation Error */}
      {error && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Alt Text & Optional Credit / License */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label
            htmlFor={`${idPrefix}-alt`}
            className="text-[11px] font-semibold text-slate-400 block mb-1"
          >
            Alt text
          </label>
          <input
            id={`${idPrefix}-alt`}
            type="text"
            value={altInput}
            onChange={(e) => handleAltChange(e.target.value)}
            placeholder="Describe what the product image shows"
            className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor={`${idPrefix}-credit`}
            className="text-[11px] font-semibold text-slate-400 block mb-1"
          >
            Credit / license <span className="text-slate-500 font-normal">(optional)</span>
          </label>
          <input
            id={`${idPrefix}-credit`}
            type="text"
            value={creditInput}
            onChange={(e) => handleCreditChange(e.target.value)}
            placeholder="e.g. Manufacturer press photo / CC BY 4.0"
            className="w-full text-xs text-slate-200 bg-slate-900 border border-slate-700 rounded-xl px-3 py-1.5 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
