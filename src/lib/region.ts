export type Region = 'intl' | 'tn';

const REGION_ENDPOINT = '/api/region';
const STORAGE_KEY = 'region';

/**
 * UI-facing aliases for the international profile. `ca` is kept as an input
 * alias so a sessionStorage/URL value written by the previous build still
 * normalizes to 'intl'.
 */
const INTERNATIONAL_ALIASES = new Set(['ca', 'intl', 'international']);
/** UI-facing aliases for the Tunisian profile. */
const TUNISIA_ALIASES = new Set(['tn', 'tunisia']);

/**
 * Shared promise so every consumer (index.astro contact card, quick action
 * popup, command palette) triggers at most one resolution per page view. The
 * globalThis slot keeps the cache shared even if Astro emits each page script
 * as its own bundle.
 */
type RegionCache = { __regionPromise?: Promise<Region> };
const cache = globalThis as RegionCache;

/** Accepts `ca`/`intl`/`international` => 'intl', `tn`/`tunisia` => 'tn'. */
function normalizeRegion(value: string | null | undefined): Region | null {
  if (!value) return null;
  const normalized = value.trim().toLowerCase();
  if (INTERNATIONAL_ALIASES.has(normalized)) return 'intl';
  if (TUNISIA_ALIASES.has(normalized)) return 'tn';
  return null;
}

/** Only an explicit choice (URL or stored) is persisted; IP detection is not. */
function persistRegion(region: Region): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(STORAGE_KEY, region);
  } catch {
    // Storage unavailable (private mode / disabled); the choice still applies
    // to the current page view.
  }
}

function readStoredRegion(): Region | null {
  if (typeof window === 'undefined') return null;
  try {
    return normalizeRegion(window.sessionStorage.getItem(STORAGE_KEY));
  } catch {
    return null;
  }
}

/**
 * Priority 1: explicit override for manual testing / shared links. A valid
 * param is persisted so the choice survives subsequent in-site navigation
 * (nav links drop the query string).
 */
function queryOverride(): Region | null {
  if (typeof window === 'undefined') return null;
  const value = new URLSearchParams(window.location.search).get('region');
  const region = normalizeRegion(value);
  if (region) persistRegion(region);
  return region;
}

async function resolveRegion(): Promise<Region> {
  const override = queryOverride();
  if (override) return override;

  // Priority 2: choice persisted earlier in this session (explicit only).
  const stored = readStoredRegion();
  if (stored) return stored;

  try {
    // Priority 3: edge-detected country. Fail safe to the international
    // profile (the broader audience). Deliberately not persisted — IP
    // detection re-runs on a fresh session.
    const response = await fetch(REGION_ENDPOINT, { cache: 'no-store' });
    if (!response.ok) return 'intl';
    const data: { region?: unknown } = await response.json();
    return data.region === 'tn' ? 'tn' : 'intl';
  } catch {
    return 'intl';
  }
}

export function getRegion(): Promise<Region> {
  cache.__regionPromise ??= resolveRegion();
  return cache.__regionPromise;
}
