import { createHash } from "node:crypto";

const USER_REQUESTS_PER_MINUTE = 12;
const USER_REQUESTS_PER_HOUR = 30;
const GLOBAL_REQUESTS_PER_MINUTE = 36;
const GLOBAL_REQUESTS_PER_HOUR = 120;
const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const MAX_USER_COUNTERS = 10_000;

type Window = { startedAt: number; count: number };
type UserCounters = { minute: Window; hour: Window; touchedAt: number };

const userCounters = new Map<number, UserCounters>();
let globalMinute: Window = { startedAt: Date.now(), count: 0 };
let globalHour: Window = { startedAt: Date.now(), count: 0 };
let checks = 0;

function retrySeconds(window: Window, duration: number, now: number) {
  return Math.max(1, Math.ceil((window.startedAt + duration - now) / 1_000));
}

function refreshWindow(window: Window, duration: number, now: number): Window {
  return now - window.startedAt >= duration
    ? { startedAt: now, count: 0 }
    : window;
}

function rateLimitError(seconds: number, scope: string): Error & { retryAfterSeconds: number } {
  const error = new Error(`AI request limit reached for ${scope}. Retry in ${seconds} seconds.`) as Error & { retryAfterSeconds: number };
  error.name = "AIRateLimitError";
  error.retryAfterSeconds = seconds;
  return error;
}

/** Enforce process-local paid-AI budgets by account identity, never by IP. */
export function enforceSignedInAIRateLimit(userId: number, now = Date.now()): void {
  if (!Number.isInteger(userId) || userId <= 0) {
    throw new Error("A positive authenticated account ID is required for paid AI requests.");
  }

  globalMinute = refreshWindow(globalMinute, MINUTE_MS, now);
  globalHour = refreshWindow(globalHour, HOUR_MS, now);
  let user = userCounters.get(userId);
  if (!user) {
    user = {
      minute: { startedAt: now, count: 0 },
      hour: { startedAt: now, count: 0 },
      touchedAt: now,
    };
  } else {
    user.minute = refreshWindow(user.minute, MINUTE_MS, now);
    user.hour = refreshWindow(user.hour, HOUR_MS, now);
    user.touchedAt = now;
  }

  if (user.minute.count >= USER_REQUESTS_PER_MINUTE) {
    throw rateLimitError(retrySeconds(user.minute, MINUTE_MS, now), "this account (per minute)");
  }
  if (user.hour.count >= USER_REQUESTS_PER_HOUR) {
    throw rateLimitError(retrySeconds(user.hour, HOUR_MS, now), "this account (per hour)");
  }
  if (globalMinute.count >= GLOBAL_REQUESTS_PER_MINUTE) {
    throw rateLimitError(retrySeconds(globalMinute, MINUTE_MS, now), "the service (per minute)");
  }
  if (globalHour.count >= GLOBAL_REQUESTS_PER_HOUR) {
    throw rateLimitError(retrySeconds(globalHour, HOUR_MS, now), "the service (per hour)");
  }

  user.minute.count += 1;
  user.hour.count += 1;
  userCounters.set(userId, user);
  globalMinute.count += 1;
  globalHour.count += 1;

  if (++checks % 64 === 0) {
    for (const [candidate, counters] of userCounters) {
      if (now - counters.touchedAt >= HOUR_MS) userCounters.delete(candidate);
    }
  }
  while (userCounters.size > MAX_USER_COUNTERS) {
    const oldest = userCounters.keys().next();
    if (oldest.done) break;
    userCounters.delete(oldest.value);
  }
}

type CacheResult<T> = { value: T; cacheable: boolean };
type CacheEntry = { expiresAt: number; value: unknown };
const USER_CACHE_TTL_MS = 2 * MINUTE_MS;
const CANONICAL_CACHE_TTL_MS = 24 * HOUR_MS;
const MAX_CACHE_ENTRIES = 400;
const userCache = new Map<string, CacheEntry>();
const canonicalCache = new Map<string, CacheEntry>();
const userInFlight = new Map<string, Promise<CacheResult<unknown>>>();
const canonicalInFlight = new Map<string, Promise<CacheResult<unknown>>>();

function stableStringify(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record).sort().map(key => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(",")}}`;
  }
  return JSON.stringify(value) ?? "null";
}

function keyFor(namespace: string, input: unknown): string {
  const digest = createHash("sha256").update(stableStringify(input)).digest("hex");
  return `${namespace}:${digest}`;
}

function getCache<T>(cache: Map<string, CacheEntry>, key: string, now: number): T | undefined {
  const entry = cache.get(key);
  if (!entry) return undefined;
  if (entry.expiresAt <= now) {
    cache.delete(key);
    return undefined;
  }
  // Map insertion order doubles as a small LRU list.
  cache.delete(key);
  cache.set(key, entry);
  return entry.value as T;
}

function storeCache<T>(cache: Map<string, CacheEntry>, key: string, value: T, ttlMs: number) {
  cache.delete(key);
  cache.set(key, { expiresAt: Date.now() + ttlMs, value });
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next();
    if (oldest.done) break;
    cache.delete(oldest.value);
  }
}

async function runCache<T>(options: {
  cache: Map<string, CacheEntry>;
  inFlight: Map<string, Promise<CacheResult<unknown>>>;
  key: string;
  ttlMs: number;
  produce: () => Promise<T>;
  shouldCache: (value: T) => boolean;
}): Promise<{ value: T; cached: boolean }> {
  const now = Date.now();
  const cachedValue = getCache<T>(options.cache, options.key, now);
  if (cachedValue !== undefined) return { value: cachedValue, cached: true };

  const pending = options.inFlight.get(options.key);
  if (pending) {
    const result = await pending as CacheResult<T>;
    return { value: result.value, cached: result.cacheable };
  }

  const operation: Promise<CacheResult<unknown>> = (async () => {
    const value = await options.produce();
    const cacheable = options.shouldCache(value);
    if (cacheable) storeCache(options.cache, options.key, value, options.ttlMs);
    return { value, cacheable };
  })();
  options.inFlight.set(options.key, operation);
  try {
    const result = await operation as CacheResult<T>;
    return { value: result.value, cached: false };
  } finally {
    if (options.inFlight.get(options.key) === operation) options.inFlight.delete(options.key);
  }
}

export async function runUserScopedAICache<T>(options: {
  userId: number;
  namespace: string;
  input: unknown;
  produce: () => Promise<T>;
  shouldCache: (value: T) => boolean;
}): Promise<{ value: T; cached: boolean }> {
  const scope = `user:${options.userId}:${keyFor(options.namespace, options.input)}`;
  return runCache({
    cache: userCache,
    inFlight: userInFlight,
    key: scope,
    ttlMs: USER_CACHE_TTL_MS,
    produce: options.produce,
    shouldCache: options.shouldCache,
  });
}

/** The caller must only enable this shared cache after authenticating the request. */
export async function runAuthenticatedCanonicalAICache<T>(options: {
  authenticated: boolean;
  namespace: string;
  input: unknown;
  produce: () => Promise<T>;
  shouldCache: (value: T) => boolean;
}): Promise<{ value: T; cached: boolean }> {
  if (!options.authenticated) return { value: await options.produce(), cached: false };
  return runCache({
    cache: canonicalCache,
    inFlight: canonicalInFlight,
    key: `canonical:${keyFor(options.namespace, options.input)}`,
    ttlMs: CANONICAL_CACHE_TTL_MS,
    produce: options.produce,
    shouldCache: options.shouldCache,
  });
}

/** Test-only state cleanup; deliberately not exposed through any application route. */
export function resetAIControlsForTests(): void {
  userCounters.clear();
  globalMinute = { startedAt: Date.now(), count: 0 };
  globalHour = { startedAt: Date.now(), count: 0 };
  checks = 0;
  userCache.clear();
  canonicalCache.clear();
  userInFlight.clear();
  canonicalInFlight.clear();
}
