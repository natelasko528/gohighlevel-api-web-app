/**
 * GoHighLevel API proxy utility.
 * - Attaches GHL version header (2021-07-28) and Bearer token.
 * - Exponential backoff with jitter on HTTP 429.
 * - In-memory cache with TTLs: metrics 5 min, pipelines 2 min.
 */

export const GHL_BASE_URL = "https://services.leadconnectorhq.com/";
export const GHL_VERSION_HEADER = "2021-07-28";

/** TTL in seconds */
export const CACHE_TTL = {
  /** Dashboard / metrics-style endpoints */
  METRICS: 5 * 60,   // 5 min
  /** Pipelines, opportunities */
  PIPELINES: 2 * 60, // 2 min
  /** Default: no cache (0 = skip cache) */
  NONE: 0,
} as const;

export type CacheTTLKey = keyof typeof CACHE_TTL;

/** In-memory cache entry */
interface CacheEntry<T = unknown> {
  data: T;
  expiresAt: number;
}

const memoryCache = new Map<string, CacheEntry>();

/** Derive TTL seconds from path (metrics 5 min, pipelines 2 min). */
function getTTLForPath(path: string, method: string): number {
  if (method !== "GET") return CACHE_TTL.NONE;
  const p = path.toLowerCase().replace(/^\/+/, "");
  if (
    p.includes("opportunities") ||
    p.includes("pipelines") ||
    p.includes("workflows") ||
    p.startsWith("opportunities") ||
    p.startsWith("pipelines") ||
    p.startsWith("workflows")
  ) {
    return CACHE_TTL.PIPELINES;
  }
  if (
    p.includes("locations") && (p.includes("summary") || p.includes("stats")) ||
    p.includes("dashboard") ||
    p.includes("metrics")
  ) {
    return CACHE_TTL.METRICS;
  }
  return CACHE_TTL.NONE;
}

/** Build a stable cache key from method, path, and optional searchParams. */
export function buildCacheKey(
  method: string,
  path: string,
  searchParams?: Record<string, string> | string
): string {
  const q = typeof searchParams === "string"
    ? searchParams
    : searchParams
      ? new URLSearchParams(searchParams).toString()
      : "";
  const pathNorm = path.replace(/^\/+/, "");
  return `${method}:${pathNorm}${q ? `?${q}` : ""}`;
}

/** Get from cache if present and not expired. */
function getCached<T>(key: string): T | null {
  const entry = memoryCache.get(key) as CacheEntry<T> | undefined;
  if (!entry || Date.now() >= entry.expiresAt) {
    if (entry) memoryCache.delete(key);
    return null;
  }
  return entry.data;
}

/** Set cache with TTL in seconds. */
function setCache<T>(key: string, data: T, ttlSeconds: number): void {
  if (ttlSeconds <= 0) return;
  memoryCache.set(key, {
    data,
    expiresAt: Date.now() + ttlSeconds * 1000,
  });
}

/** Sleep for ms with optional jitter. */
function sleep(ms: number, jitterFraction = 0.2): Promise<void> {
  const jitter = ms * jitterFraction * (Math.random() * 2 - 1);
  return new Promise((r) => setTimeout(r, Math.max(0, ms + jitter)));
}

export interface GHLProxyRequestInit extends Omit<RequestInit, "headers"> {
  /** Override or add headers (GHL Version and Authorization are always set). */
  headers?: HeadersInit;
  /** Skip cache for this request even if path is cacheable. */
  skipCache?: boolean;
  /** Custom TTL in seconds; overrides path-based TTL when > 0. */
  cacheTTL?: number;
  /** Query params to append (merged with any in path). */
  searchParams?: Record<string, string> | string;
}

const DEFAULT_MAX_RETRIES = 4;
const INITIAL_BACKOFF_MS = 1000;

/**
 * Fetch from GHL API with Version + Bearer, exponential backoff on 429, and optional caching.
 * Path is relative to GHL_BASE_URL (e.g. "contacts/" or "opportunities/pipelines").
 */
export async function ghlFetch<T = unknown>(
  accessToken: string,
  path: string,
  init: GHLProxyRequestInit = {}
): Promise<{ data: T; fromCache: boolean }> {
  const method = (init.method ?? "GET").toUpperCase();
  const pathNorm = path.replace(/^\/+/, "");
  const url = new URL(pathNorm, GHL_BASE_URL);
  if (init.searchParams) {
    const params = typeof init.searchParams === "string"
      ? new URLSearchParams(init.searchParams)
      : new URLSearchParams(init.searchParams);
    params.forEach((v, k) => url.searchParams.set(k, v));
  }
  const searchParams = url.search ? Object.fromEntries(url.searchParams) : undefined;
  const cacheKey = buildCacheKey(method, pathNorm, searchParams);
  const ttlFromPath = getTTLForPath(pathNorm, method);
  const ttl = init.cacheTTL ?? (init.skipCache ? 0 : ttlFromPath);

  if (method === "GET" && ttl > 0 && !init.skipCache) {
    const cached = getCached<T>(cacheKey);
    if (cached !== null) {
      return { data: cached, fromCache: true };
    }
  }

  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${accessToken}`);
  headers.set("Version", GHL_VERSION_HEADER);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let lastResponse: Response | null = null;
  let lastError: Error | null = null;
  let backoffMs = INITIAL_BACKOFF_MS;

  for (let attempt = 0; attempt <= DEFAULT_MAX_RETRIES; attempt++) {
    try {
      const requestUrl = url.toString();
      const res = await fetch(requestUrl, {
        ...init,
        method,
        headers,
      });
      lastResponse = res;

      if (res.status === 429) {
        const retryAfter = res.headers.get("Retry-After");
        const waitMs = retryAfter ? parseInt(retryAfter, 10) * 1000 : backoffMs;
        if (attempt < DEFAULT_MAX_RETRIES) {
          await sleep(waitMs);
          backoffMs = Math.min(backoffMs * 2, 60_000);
          continue;
        }
        throw new Error(`GHL rate limit (429) after ${DEFAULT_MAX_RETRIES + 1} attempts`);
      }

      if (!res.ok) {
        const text = await res.text();
        throw new Error(`GHL API ${res.status}: ${text || res.statusText}`);
      }

      const data = (await res.json().catch(() => ({}))) as T;
      if (method === "GET" && ttl > 0) {
        setCache(cacheKey, data, ttl);
      }
      return { data, fromCache: false };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (attempt < DEFAULT_MAX_RETRIES && lastResponse?.status === 429) {
        await sleep(backoffMs);
        backoffMs = Math.min(backoffMs * 2, 60_000);
        continue;
      }
      throw lastError;
    }
  }

  throw lastError ?? new Error("GHL proxy request failed");
}

/**
 * Invalidate cache for a key or prefix (e.g. "GET:opportunities" to clear pipelines cache).
 */
export function invalidateCache(keyOrPrefix: string): void {
  if (memoryCache.has(keyOrPrefix)) {
    memoryCache.delete(keyOrPrefix);
    return;
  }
  for (const key of memoryCache.keys()) {
    if (key.startsWith(keyOrPrefix)) {
      memoryCache.delete(key);
    }
  }
}
