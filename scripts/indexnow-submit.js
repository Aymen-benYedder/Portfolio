#!/usr/bin/env node

/**
 * IndexNow Submission Script
 * Auto-submits updated URLs to search engines (Bing, Yandex, etc.)
 * 
 * Usage:
 *   node scripts/indexnow-submit.js https://aymen.benyedder.top/blog/post.html
 *   node scripts/indexnow-submit.js < urls.txt (reads from stdin)
 */

import https from 'https';
import fs from 'fs';
import path from 'path';
import readline from 'readline';

const INDEX_NOW_KEY = process.env.INDEX_NOW_KEY || 'a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6';
const DOMAIN = 'aymen.benyedder.top';
const KEY_LOCATION = `https://${DOMAIN}/a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6.txt`;

/**
 * Submit URLs to IndexNow
 * @param {string[]} urlList - Array of URLs to submit
 * @returns {Promise<boolean>}
 */
function submitToIndexNow(urlList) {
  if (!urlList || urlList.length === 0) {
    console.warn('⚠️  No URLs to submit');
    return Promise.resolve(false);
  }

  if (urlList.length > 10000) {
    console.error('❌ Too many URLs (max 10,000 per request)');
    return Promise.reject(new Error('URL limit exceeded'));
  }

  const payload = {
    host: DOMAIN,
    key: INDEX_NOW_KEY,
    keyLocation: KEY_LOCATION,
    urlList: urlList
  };

  return new Promise((resolve, reject) => {
    const options = {
      hostname: 'www.bing.com',
      path: '/indexnow',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'User-Agent': 'IndexNowSubmitter/1.0'
      }
    };

    const req = https.request(options, (res) => {
      let data = '';

      res.on('data', (chunk) => {
        data += chunk;
      });

      res.on('end', () => {
        const success = res.statusCode === 200 || res.statusCode === 202 || res.statusCode === 429;
        const statusText = {
          200: 'OK - Submitted successfully',
          202: 'Accepted - Validation pending',
          400: 'Bad Request - Invalid format',
          403: 'Forbidden - Invalid key',
          422: 'Unprocessable Entity - URLs invalid',
          429: 'Too Many Requests - Rate limited (queued)'
        }[res.statusCode] || `Unknown (${res.statusCode})`;

        console.log(`\n📊 IndexNow Response: ${statusText}`);
        console.log(`   Submitted ${urlList.length} URL${urlList.length !== 1 ? 's' : ''}`);

        if (data) console.log(`   Details: ${data}`);

        resolve(success);
      });
    });

    req.on('error', (err) => {
      console.error('❌ Request failed:', err.message);
      reject(err);
    });

    req.on('timeout', () => {
      req.destroy();
      reject(new Error('Request timeout'));
    });

    const payloadStr = JSON.stringify(payload);
    const payloadBuffer = Buffer.from(payloadStr, 'utf-8');
    
    // Set Content-Length header
    req.setHeader('Content-Length', payloadBuffer.length);
    
    req.write(payloadBuffer);
    req.end();
  });
}

/**
 * Read canonical, indexable URLs from the built sitemap.
 * Default source when no URLs are passed on the command line.
 * Excludes the 404 page and any non-http entry.
 * @returns {string[]}
 */
function readSitemapUrls() {
  const candidates = [
    path.join(process.cwd(), 'dist', 'sitemap-0.xml'),
    path.join(process.cwd(), 'dist', 'sitemap-index.xml'),
  ];
  const file = candidates.find((f) => fs.existsSync(f));

  if (!file) {
    console.warn('⚠️  No built sitemap found in dist/. Run `npm run build` first, or pass URLs explicitly.');
    return [];
  }

  const xml = fs.readFileSync(file, 'utf-8');
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
  return urls.filter((u) => u.startsWith('http') && !/\/404\/?$/.test(u));
}

/**
 * Read newline-separated URLs from stdin (opt-in via --stdin).
 * @returns {Promise<string[]>}
 */
async function readStdinUrls() {
  const urls = [];
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal: false
  });

  for await (const line of rl) {
    const url = line.trim();
    if (url && url.startsWith('http')) {
      urls.push(url);
    }
  }

  return urls;
}

/**
 * Parse command-line arguments, stdin (opt-in), or the built sitemap.
 */
async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes('--dry-run') || args.includes('--dry');
  const useStdin = args.includes('--stdin');

  let urls = args.filter((a) => !a.startsWith('--'));

  if (urls.length === 0 && useStdin) {
    urls = await readStdinUrls();
  }

  // Default: submit every canonical URL present in the built sitemap.
  if (urls.length === 0) {
    urls = readSitemapUrls();
  }

  if (urls.length === 0) {
    console.log(`
📝 IndexNow Submission Tool
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

Usage:
  node scripts/indexnow-submit.js                       # read URLs from dist/sitemap-0.xml
  node scripts/indexnow-submit.js --dry-run             # print the sitemap URL list, no network
  node scripts/indexnow-submit.js --stdin < urls.txt    # read URLs from stdin
  node scripts/indexnow-submit.js <url1> [url2] [...]   # submit explicit URLs

Note: 'npm run indexnow -- --dry-run' does NOT work -- npm consumes
'--dry-run' as its own flag and the script submits for real. Use the
'node' form above for dry runs.

Environment:
  INDEX_NOW_KEY (default: a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6)
  CI            (when set, a network failure is non-fatal)

Examples:
  npm run indexnow
  node scripts/indexnow-submit.js --dry-run
  node scripts/indexnow-submit.js https://aymen.benyedder.top/blog/new-post/
`);
    process.exit(1);
  }

  console.log(`\n📋 URLs to submit (${urls.length}):`);
  urls.forEach((u, i) => console.log(`   ${i + 1}. ${u}`));
  console.log(`\n🚀 Domain: ${DOMAIN}`);
  console.log(`   Key: ${INDEX_NOW_KEY.substring(0, 8)}...`);
  console.log(`   Mode: ${dryRun ? 'dry-run (no network request)' : 'live'}`);

  if (dryRun) {
    console.log('\n✅ Dry run complete — nothing submitted.');
    process.exit(0);
  }

  try {
    const success = await submitToIndexNow(urls);
    process.exit(success ? 0 : 1);
  } catch (error) {
    console.error('❌ Submission failed:', error.message);
    // CI must not fail on missing outbound network access.
    if (process.env.CI) {
      console.warn('⚠️  CI environment: treating network failure as non-fatal.');
      process.exit(0);
    }
    process.exit(1);
  }
}

main();
