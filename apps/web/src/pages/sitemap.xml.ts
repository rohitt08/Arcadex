import type { APIRoute } from 'astro';
import { DEFAULT_CATEGORIES, catalogService } from '@arcadex/utilities';

const STATIC_ROUTES = [
  '/',
  '/games',
  '/categories',
  '/new-games',
  '/popular-games',
  '/profile',
  '/about',
  '/contact',
  '/privacy-policy',
  '/terms',
  '/copyright',
];

export const GET: APIRoute = ({ site }) => {
  const baseUrl = (site?.toString() || 'https://arcadex.example.com').replace(/\/$/, '');
  const categoryRoutes = DEFAULT_CATEGORIES.map((c) => `/category/${c.slug}`);
  const gameRoutes = catalogService
    .getGames({ status: 'published' })
    .map((g) => `/games/${g.slug}`);

  const allRoutes = [...STATIC_ROUTES, ...categoryRoutes, ...gameRoutes];
  const lastmod = new Date().toISOString().split('T')[0];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${allRoutes
  .map(
    (route) => `  <url>
    <loc>${baseUrl}${route}</loc>
    <lastmod>${lastmod}</lastmod>
    <changefreq>${route === '/' ? 'daily' : 'weekly'}</changefreq>
    <priority>${route === '/' ? '1.0' : route.startsWith('/games/') ? '0.9' : '0.7'}</priority>
  </url>`,
  )
  .join('\n')}
</urlset>`;

  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
    },
  });
};
