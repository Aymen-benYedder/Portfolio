// @ts-check
import { defineConfig } from 'astro/config';
import sanity from '@sanity/astro';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';
import react from '@astrojs/react';
import { staticPosts } from './src/data/posts.ts';

// Real content dates for the sitemap — Google distrusts lastmod values that
// are stamped with build time on every deploy. Use the post's actual
// publishedAt (or updatedAt when present) instead.
const postLastmod = new Map(
  staticPosts.map((p) => [p.slug, p.updatedAt ?? p.publishedAt]),
);

// Posts that only exist in Sanity (no entry in src/data/posts.ts) cannot have
// their dates read at build time from the repo, so their real dateModified
// values are pinned here. Static posts always win (see the lookup below).
const SANITY_POST_LASTMOD = {
  'web-dev-beliefs-that-are-quietly-costing-you-debunked': '2026-06-13',
};

// Accurate lastmod for non-post pages. Hard-coded (not a build-time filesystem
// or git read) so CI with a shallow clone cannot stamp the build date on every
// deploy — Google distrusts lastmod values that change on each build.
// Base dates come from `git log -1 --format=%cs -- <file>`; pages edited in this
// change set (services, eatorder, hire) use the real edit date 2026-11-30.
const PAGE_LASTMOD = {
  'https://aymen.benyedder.top/': '2026-09-06', // src/pages/index.astro
  'https://aymen.benyedder.top/blog/': '2026-09-23', // most recent post date
  'https://aymen.benyedder.top/services/': '2026-11-30',
  'https://aymen.benyedder.top/services/mern-development/': '2026-11-30',
  'https://aymen.benyedder.top/services/wordpress-development/': '2026-11-30',
  'https://aymen.benyedder.top/services/ci-cd-infrastructure/': '2026-11-30',
  'https://aymen.benyedder.top/projects/eatorder/': '2026-11-30',
  'https://aymen.benyedder.top/hire/': '2026-11-30',
  'https://aymen.benyedder.top/author/aymen-ben-yedder/': '2026-09-06', // src/pages/author/[slug].astro
};

export default defineConfig({
  site: 'https://aymen.benyedder.top',
  output: 'static',
  integrations: [
    react(),
    sanity({
      projectId: 'kv8mx0wv',
      dataset: 'production',
      apiVersion: '2026-03-01',
      useCdn: false,
    }),
    sitemap({
      filter: (page) => !page.includes('/sample-post') && !page.includes('/template') && !page.includes('/admin'),
      changefreq: 'weekly',
      serialize: (page) => {
        const url = page.url;
        const lastmod = PAGE_LASTMOD[url];
        // Homepage: highest priority
        if (url === 'https://aymen.benyedder.top/') {
          return { ...page, changefreq: 'daily', priority: 1.0, ...(lastmod ? { lastmod } : {}) };
        }
        // Individual blog posts: check BEFORE /blog/ to avoid wildcard catch
        if (url.startsWith('https://aymen.benyedder.top/blog/') && url !== 'https://aymen.benyedder.top/blog/') {
          const slug = url.replace('https://aymen.benyedder.top/blog/', '').replace(/\/$/, '');
          const postDate = postLastmod.get(slug) ?? SANITY_POST_LASTMOD[slug];
          return { ...page, changefreq: 'monthly', priority: 0.6, ...(postDate ? { lastmod: postDate } : {}) };
        }
        // Blog index
        if (url === 'https://aymen.benyedder.top/blog/') {
          return { ...page, changefreq: 'weekly', priority: 0.7, ...(lastmod ? { lastmod } : {}) };
        }
        // Core service pages
        if (url.includes('/services/')) {
          return { ...page, changefreq: 'monthly', priority: 0.8, ...(lastmod ? { lastmod } : {}) };
        }
        // Default (contact, about, etc.)
        return { ...page, changefreq: 'monthly', priority: 0.5, ...(lastmod ? { lastmod } : {}) };
      },
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
    optimizeDeps: {
      // Pre-bundle animejs at server start so Vite never discovers it as a
      // "new dependency" mid-session (which caused 504 Outdated Optimize Dep
      // errors and broke the hero letter animation in dev).
      include: ['animejs'],
    },
  },
});