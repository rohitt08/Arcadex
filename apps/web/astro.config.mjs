import { defineConfig } from 'astro/config';
import react from '@astrojs/react';
import tailwindcss from '@tailwindcss/vite';

const siteUrl = process.env.PUBLIC_SITE_URL || 'https://arcadex.example.com';

/**
 * Dev-only middleware so dynamically created game slugs (stored locally in /admin)
 * resolve to the reusable /games/template/ page during `astro dev`.
 * On Cloudflare Pages, public/_redirects provides the equivalent rule.
 */
function gameSlugFallbackPlugin() {
  return {
    name: 'arcadex-game-slug-fallback',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const url = req.url?.split('?')[0] ?? '';
        const isGameDetail =
          url.startsWith('/games/') &&
          url !== '/games/' &&
          !url.startsWith('/games/template') &&
          !url.includes('.');
        if (isGameDetail) {
          const query = req.url?.includes('?') ? '?' + req.url.split('?')[1] : '';
          req.url = `/games/template/${query}`;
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
    plugins: [tailwindcss(), gameSlugFallbackPlugin()],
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
