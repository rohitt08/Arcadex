import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const siteUrl = process.env.PUBLIC_SITE_URL || 'https://arcadex.example.com';

const STATIC_CATEGORY_SLUGS = new Set([
  'puzzle',
  'arcade',
  'racing',
  'adventure',
  'memory',
  'strategy',
  'sports',
  'casual',
]);

/**
 * Dev-only middleware so /games/<slug>, dynamic /category/<slug>, and /admin/*
 * resolve cleanly during `astro dev`, mirroring public/_redirects on Cloudflare Pages.
 */
function spaFallbackPlugin() {
  return {
    name: 'arcadex-spa-fallback',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const rawUrl = req.url ?? '';
        const url = rawUrl.split('?')[0] ?? '';
        const query = rawUrl.includes('?') ? '?' + rawUrl.split('?')[1] : '';

        const isGameDetail =
          url.startsWith('/games/') &&
          url !== '/games/' &&
          !url.startsWith('/games/template') &&
          !url.includes('.');

        if (isGameDetail) {
          req.url = `/games/template/${query}`;
          return next();
        }

        if (
          url.startsWith('/category/') &&
          url !== '/category/' &&
          !url.startsWith('/category/template') &&
          !url.includes('.')
        ) {
          const slug = url.replace(/^\/category\//, '').replace(/\/+$/, '');
          if (slug && !STATIC_CATEGORY_SLUGS.has(slug)) {
            req.url = `/category/template/${query}`;
            return next();
          }
        }

        if ((url === '/admin' || url.startsWith('/admin/')) && !url.includes('.')) {
          req.url = `/admin/${query}`;
          return next();
        }

        next();
      });
    },
  };
}

export default defineConfig({
  site: siteUrl,
  output: 'static',
  integrations: [react()],
  vite: {
    plugins: [tailwindcss(), spaFallbackPlugin()],
    server: {
      fs: {
        allow: ['../..'],
      },
    },
  },
  image: {
    domains: [],
  },
});
