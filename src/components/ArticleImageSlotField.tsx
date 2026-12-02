import React, { useEffect, useRef, useState } from 'react';
import { Upload, Trash2, Link as LinkIcon, AlertCircle, RefreshCw } from 'lucide-react';
import type { ArticleImageSlot } from '../server/metadataFetcher';
import { sanitizeArticleImageUrl } from '../services/safeUrl';
import { getAdminAuthHeaders } from '../services/adminAuth';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const ALLOWED_EXTENSIONS = /\.(?:jpe?g|png|webp)$/i;
const IMAGE_PROBE_TIMEOUT_MS = 12_000;

export interface ArticleImageSlotFieldProps {
  idPrefix: string;
  label: string;
  description?: string;
  helperText?: string;
  variant: 'article' | 'author';
  value?: ArticleImageSlot;
  onChange: (next: ArticleImageSlot | undefined) => void;
}

function validateImageFileClient(file: File): string | null {
  const mime = (file.type || '').toLowerCase().trim();
  const hasAllowedExt = ALLOWED_EXTENSIONS.test(file.name || '');
  const hasAllowedMime = mime ? ALLOWED_MIME_TYPES.has(mime) : hasAllowedExt;

  if (!hasAllowedExt || !hasAllowedMime) {
    return 'Unsupported file type. Only JPG, PNG, or WebP images (max 5 MB) are allowed.';
  }

  if (file.size <= 0) {
    return 'Selected file is empty. Please choose a valid JPG, PNG, or WebP image.';
  }

  if (file.size > MAX_IMAGE_BYTES) {
    const sizeMb = (file.size / (1024 * 1024)).toFixed(1);
    return `File is too large (${sizeMb} MB). Maximum allowed size is 5 MB.`;
  }

  return null;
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

export const ArticleImageSlotField: React.FC<ArticleImageSlotFieldProps> = ({
  idPrefix,
  label,
  description,
  helperText,
  variant,
  value,
  onChange,
}) => {
  const safeSavedUrl = sanitizeArticleImageUrl(value?.url);
  const [urlInput, setUrlInput] = useState<string>(safeSavedUrl);
  const [altInput, setAltInput] = useState<string>(value?.alt || '');
  const [creditInput, setCreditInput] = useState<string>(value?.credit || '');
  const [error, setError] = useState<string | null>(null);
  const [isValidatingUrl, setIsValidatingUrl] = useState<boolean>(false);
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const probeSeqRef = useRef<number>(0);

  // Sync local inputs when the controlled value changes externally (e.g., reopening a draft or new fetch)
  useEffect(() => {
    const nextUrl = sanitizeArticleImageUrl(value?.url);
    setUrlInput(nextUrl);
    setAltInput(value?.alt || '');
    setCreditInput(value?.credit || '');
    if (!nextUrl && !value) {
      setError(null);
    }
  }, [value?.url, value?.alt, value?.credit]);

  const commitSlot = (url: string, alt: string, credit: string) => {
    const cleanUrl = sanitizeArticleImageUrl(url);
    if (!cleanUrl) return;
    const trimmedCredit = credit.trim();
    onChange({
      url: cleanUrl,
      alt,
      ...(trimmedCredit ? { credit: trimmedCredit } : {}),
    });
  };

  const handleApplyUrl = async (rawCandidate?: string) => {
    const candidate = (rawCandidate ?? urlInput).trim();
    setError(null);

    if (!candidate) {
      if (safeSavedUrl) {
        onChange(undefined);
      }
      return;
    }

    // Already saved and unchanged
    if (candidate === safeSavedUrl) {
      return;
    }

    // Enforce https:// only for pasted URLs (app-owned upload path is already accepted when unchanged)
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
          'Could not load an image from this URL. Check the link or upload a JPG, PNG, or WebP file. This URL was not saved.'
        );
        return;
      }
      setUrlInput(normalizedUrl);
      commitSlot(normalizedUrl, altInput, creditInput);
    } finally {
      if (seq === probeSeqRef.current) {
        setIsValidatingUrl(false);
      }
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset file input so selecting the same file again re-triggers onChange
    e.target.value = '';
    if (!file) return;

    setError(null);
    const validationErr = validateImageFileClient(file);
    if (validationErr) {
      setError(validationErr);
      return;
    }

    setIsUploading(true);
    try {
      let authHeaders: Record<string, string> = getAdminAuthHeaders();
      if (!authHeaders.Authorization) {
        try {
          const { getStaffOrAdminAuthHeaders } = await import('../services/firebase');
          authHeaders = await getStaffOrAdminAuthHeaders();
        } catch {
          // Proceed with cookie auth if available
        }
      }

      const res = await fetch('/api/uploads/article-image', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': file.type || 'application/octet-stream',
          ...authHeaders,
        },
        body: file,
      });

      let data: any = null;
      try {
        data = await res.json();
      } catch {
        data = null;
      }

      if (!res.ok || !data?.success || typeof data?.url !== 'string') {
        setError(
          data?.error ||
            'Could not upload image. Only JPG, PNG, or WebP images up to 5 MB are allowed.'
        );
        return;
      }

      const safeUploadedUrl = sanitizeArticleImageUrl(data.url);
      if (!safeUploadedUrl) {
        setError('Uploaded image returned an invalid path and was not saved.');
        return;
      }

      setUrlInput(safeUploadedUrl);
      commitSlot(safeUploadedUrl, altInput, creditInput);
    } catch {
      setError('Upload failed due to a network error. Please try again.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = () => {
    probeSeqRef.current += 1;
    setIsValidatingUrl(false);
    setUrlInput('');
    setAltInput('');
    setCreditInput('');
    setError(null);
    onChange(undefined);
  };

  const handleAltChange = (nextAlt: string) => {
    setAltInput(nextAlt);
    if (safeSavedUrl) {
      commitSlot(safeSavedUrl, nextAlt, creditInput);
    }
  };

  const handleCreditChange = (nextCredit: string) => {
    setCreditInput(nextCredit);
    if (safeSavedUrl) {
      commitSlot(safeSavedUrl, altInput, nextCredit);
    }
  };

  const hasAnyValue = Boolean(safeSavedUrl || urlInput.trim() || altInput.trim() || creditInput.trim() || error);

  return (
    <div className="p-3.5 rounded-xl bg-slate-950/70 border border-slate-800 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <label
            htmlFor={`${idPrefix}-url`}
            className="text-[11px] font-semibold text-slate-300 uppercase tracking-wider block"
          >
            {label} <span className="text-slate-500 font-normal normal-case">(optional)</span>
          </label>
          {description && (
            <p className="text-[11px] text-slate-400 mt-0.5">{description}</p>
          )}
          {helperText && (
            <p className="text-[11px] text-amber-300/90 mt-0.5">{helperText}</p>
          )}
        </div>

        {hasAnyValue && (
          <button
            type="button"
            onClick={handleRemove}
            className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 hover:border-rose-500/50 text-[11px] font-semibold text-slate-300 hover:text-rose-300 inline-flex items-center gap-1 transition-colors cursor-pointer shrink-0"
          >
            <Trash2 className="w-3 h-3" />
            <span>Remove</span>
          </button>
        )}
      </div>

      {/* URL input + Apply URL + Upload button */}
      <div className="flex flex-col sm:flex-row gap-2">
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
            onBlur={() => {
              const trimmed = urlInput.trim();
              if (trimmed && trimmed !== safeSavedUrl) {
                void handleApplyUrl(trimmed);
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void handleApplyUrl();
              }
            }}
            placeholder="Paste https:// image URL..."
            disabled={isUploading}
            className="w-full pl-8 pr-3 py-1.5 text-xs text-slate-200 bg-slate-900/90 border border-slate-700/80 rounded-xl placeholder:text-slate-500 focus:border-sky-400 focus:outline-none disabled:opacity-60"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={isValidatingUrl || isUploading || !urlInput.trim() || urlInput.trim() === safeSavedUrl}
            onClick={() => void handleApplyUrl()}
            className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-200 border border-slate-700 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isValidatingUrl ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-sky-400" />
                <span>Checking...</span>
              </>
            ) : (
              <span>Use URL</span>
            )}
          </button>

          <input
            ref={fileInputRef}
            id={`${idPrefix}-file`}
            type="file"
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={handleFileSelected}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading || isValidatingUrl}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 disabled:opacity-50 text-indigo-200 border border-indigo-400/40 text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          >
            {isUploading ? (
              <>
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>Uploading...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>Upload</span>
              </>
            )}
          </button>
        </div>
      </div>

      <p className="text-[10px] text-slate-500">
        Paste an https:// link or upload a JPG, PNG, or WebP file (max 5 MB).
      </p>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="p-2.5 rounded-xl bg-rose-950/50 border border-rose-500/40 text-xs text-rose-300 flex items-start gap-2"
        >
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Small Preview (only when a valid image is attached; never shows stock/placeholder pictures) */}
      {safeSavedUrl && (
        <div className="flex items-center gap-3 p-2.5 rounded-xl bg-slate-900/80 border border-slate-800">
          <img
            src={safeSavedUrl}
            alt={altInput || label}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => {
              setError('Saved image could not be loaded. Please remove it or choose another image.');
            }}
            className={
              variant === 'author'
                ? 'w-14 h-14 rounded-full object-cover border border-slate-700 shrink-0'
                : 'max-h-24 max-w-[160px] w-auto h-auto object-contain rounded-lg border border-slate-700 bg-slate-950/60 shrink-0'
            }
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <div className="text-[11px] font-semibold text-emerald-300">
              {safeSavedUrl.startsWith('/api/uploads/') ? 'Uploaded to app storage' : 'Image URL verified'}
            </div>
            <div className="text-[10px] text-slate-400 font-mono truncate">{safeSavedUrl}</div>
          </div>
        </div>
      )}

      {/* Alt text & Credit / license */}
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
            placeholder={
              variant === 'author'
                ? 'e.g. Portrait of Dr. Jane Smith'
                : 'Describe what the image shows'
            }
            className="w-full text-xs text-slate-200 bg-slate-900/90 border border-slate-700/80 rounded-xl px-3 py-1.5 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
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
            placeholder="e.g. Photo by Jane Doe, CC BY 4.0"
            className="w-full text-xs text-slate-200 bg-slate-900/90 border border-slate-700/80 rounded-xl px-3 py-1.5 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
      </div>
    </div>
  );
};
