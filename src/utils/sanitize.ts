const SAFE_MEDIA_PATH_RE = /^\/(?:icons|media)\/[a-zA-Z0-9/_-]+\.(?:webp|png|jpe?g)$/i;
const SAFE_SLUG_RE = /^[a-zA-Z0-9_-]{4,80}$/;
const DANGEROUS_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const MAX_IMPORT_JSON_BYTES = 1_500_000;

/**
 * Allows only relative local icon paths (/icons/...) or proxied official media paths (/media/...).
 * Rejects absolute URLs, javascript:/data: schemes, and directory traversal (..).
 */
export function sanitizeMediaPath(raw?: string | null): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.includes('..') || trimmed.includes('\\')) return '';
  return SAFE_MEDIA_PATH_RE.test(trimmed) ? trimmed : '';
}

/**
 * Strips control characters and caps length for untrusted display strings.
 */
export function sanitizeDisplayText(raw: unknown, maxLength = 64): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .trim()
    .slice(0, maxLength);
}

/**
 * Validates a LAMB share slug strictly to prevent SSRF or path traversal.
 */
export function isValidLambSlug(slug: string): boolean {
  return SAFE_SLUG_RE.test(slug);
}

/**
 * Recursively clones plain JSON objects while stripping prototype-pollution keys.
 */
function stripDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > 12 || value === null || typeof value !== 'object') {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => stripDangerousKeys(item, depth + 1));
  }
  const clean: Record<string, unknown> = Object.create(null);
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (DANGEROUS_KEYS.has(k)) continue;
    clean[k] = stripDangerousKeys(v, depth + 1);
  }
  return clean;
}

export function parseSafeJson(rawJson: string): unknown {
  if (typeof rawJson !== 'string') {
    throw new Error('Input must be a JSON string.');
  }
  if (rawJson.length > MAX_IMPORT_JSON_BYTES) {
    throw new Error('JSON file exceeds the 1.5 MB safety limit.');
  }
  const parsed = JSON.parse(rawJson);
  return stripDangerousKeys(parsed);
}
