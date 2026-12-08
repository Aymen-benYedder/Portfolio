/**
 * GET /api/region
 *
 * Resolves the visitor's region from Cloudflare's edge geo data.
 * No external lookups, no secrets, same-origin only.
 *
 * Response: { country: string, region: 'ca' | 'tn' }
 *   - region 'ca' => Canadian phone number + Canadian CV
 *   - region 'tn' => Tunisian profile (fail-safe default)
 */

// Single edit point: countries that should get the North-American profile.
const NORTH_AMERICA_COUNTRIES = new Set(['CA', 'US']);

export function onRequestGet({ request }) {
  const rawCountry = request.cf?.country || request.headers.get('cf-ipcountry') || '';
  const country = String(rawCountry).toUpperCase();
  const region = NORTH_AMERICA_COUNTRIES.has(country) ? 'ca' : 'tn';

  return new Response(JSON.stringify({ country, region }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      vary: 'cf-ipcountry',
    },
  });
}
