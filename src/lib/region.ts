export type Region = 'ca' | 'tn';

const REGION_ENDPOINT = '/api/region';

/**
 * Shared promise so every consumer (index.astro contact card, quick action
 * popup) triggers at most one request per page view. The globalThis slot keeps
 * the cache shared even if Astro emits each page script as its own bundle.
 */
type RegionCache = { __regionPromise?: Promise<Region> };
const cache = globalThis as RegionCache;

/** Priority 1: explicit override for manual testing / shared links. */
function queryOverride(): Region | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('region')?.trim().toLowerCase();
  return value === 'ca' || value === 'tn' ? value : null;
}

async function resolveRegion(): Promise<Region> {
  const override = queryOverride();
  if (override) return override;

  try {
    // Priority 2: edge-detected country. Fail safe to Tunisia.
    const response = await fetch(REGION_ENDPOINT, { cache: 'no-store' });
    if (!response.ok) return 'tn';
    const data: { region?: unknown } = await response.json();
    return data.region === 'ca' ? 'ca' : 'tn';
  } catch {
    return 'tn';
  }
}

export function getRegion(): Promise<Region> {
  cache.__regionPromise ??= resolveRegion();
  return cache.__regionPromise;
}
