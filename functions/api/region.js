/**
 * GET /api/region
 *
 * Resolves the visitor's region from Cloudflare's edge geo data.
 * No external lookups, no secrets, same-origin only.
 *
 * Response: { country: string, region: 'intl' | 'tn' }
 *   - region 'intl' => international phone number + international CV
 *   - region 'tn'   => Tunisian profile (phone number + Tunisian CV)
 *
 * Only Tunisia gets the Tunisian profile. Every other country — Europe, North
 * America, Africa, Asia, and unknown/empty geo — gets the international profile.
 */

export function onRequestGet({ request }) {
  const rawCountry = request.cf?.country || request.headers.get('cf-ipcountry') || '';
  const country = String(rawCountry).toUpperCase();
  const region = country === 'TN' ? 'tn' : 'intl';

  return new Response(JSON.stringify({ country, region }), {
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'private, no-store',
      vary: 'cf-ipcountry',
    },
  });
}
