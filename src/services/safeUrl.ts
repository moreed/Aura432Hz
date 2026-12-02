/**
 * Safe External URL Validation Helpers
 * Prevents unsafe URL schemes (javascript:, data:, vbscript:, file:) from reaching DOM anchors.
 */

export function sanitizeExternalUrl(raw: unknown, fallback = '#'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed || trimmed === '#') return fallback;

  // Allow relative fragment anchors explicitly when requested
  if (trimmed.startsWith('#')) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    // Reject malformed or scheme-relative URLs
  }

  return fallback;
}

export function sanitizeMailtoEmail(raw: unknown, fallback = 'admin@aura432hz.com'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (/^[^\s@<>'"]+@[^\s@<>'"]+\.[^\s@<>'"]+$/.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

export function sanitizeArticleImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Allow app-owned uploaded article image paths only
  if (/^\/api\/uploads\/article-image\/[a-zA-Z0-9_-]+\.(?:jpg|png|webp)$/.test(trimmed)) {
    return trimmed;
  }

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return '';
  }

  return '';
}

export function sanitizeHttpsImageUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') {
      return parsed.href;
    }
  } catch {
    return '';
  }

  return '';
}
