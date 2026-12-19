# Arcadex — HTML5 Browser Gaming Platform (MVP Foundation)

A modern, playful, responsive browser gaming portal built with **Astro**, **React**, **TypeScript**, **Tailwind CSS v4**, **Framer Motion**, **Lucide Icons**, **Supabase (PostgreSQL + Auth)**, and **Cloudflare Workers / Pages / R2**.

> **Catalogue Status:** Intentionally empty. Zero actual games are bundled — the portal is ready for you to start publishing your own HTML5 games through `/admin`.

## Project Structure

```text
Arcadex/
├── apps/
│   ├── web/              # Astro + React portal & integrated /admin studio
│   ├── admin/            # Standalone admin deployment wrapper notes (subdomain scale)
│   └── api/              # Cloudflare Worker API (health, catalog stub, R2 upload prep)
├── packages/
│   ├── types/            # @arcadex/types — shared domain models
│   ├── ui/               # @arcadex/ui — design tokens & reusable button/card styles
│   ├── game-sdk/         # @arcadex/game-sdk — sandboxed iframe postMessage contract
│   └── utilities/        # @arcadex/utilities — centralized catalogService & helpers
├── supabase/
│   └── migrations/       # PostgreSQL schema + RLS policies
├── public/               # Root static asset placeholders (images, icons, fonts)
├── docs/                 # Architecture, game publishing, and deployment guides
├── .env.example
└── package.json
```

## Quick Start (Local Development)

Requires **Node.js >= 20**.

```bash
npm install
npm run dev
```

Open `http://localhost:4321` in your browser.

- **Homepage:** `/`
- **All Games:** `/games`
- **Categories:** `/categories` and `/category/[slug]` (8 genres)
- **Game Page Template Preview:** `/games/template`
- **New / Popular:** `/new-games`, `/popular-games`
- **Player Profile:** `/profile`
- **Auth Pages:** `/login`, `/signup`, `/forgot-password`
- **Admin Studio:** `/admin`
- **Legal Pages:** `/about`, `/contact`, `/privacy-policy`, `/terms`, `/copyright`
- **SEO:** `/sitemap.xml` and `/robots.txt`

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start Astro dev server for `apps/web` |
| `npm run build` | Build production static bundle (`apps/web/dist`) |
| `npm run preview` | Preview built site locally |
| `npm run typecheck` | Run TypeScript checks across workspaces |
| `npm run dev:api` | Start Cloudflare Worker locally via Wrangler |
| `npm run build:api` | Type-check `apps/api` Worker |
| `npm run test:sdk` | Run `@arcadex/game-sdk` URL validation unit tests |

## Environment Setup (Supabase & Cloudflare)

1. Copy `.env.example` to `apps/web/.env`.
2. Add only **public** variables (`PUBLIC_SITE_URL`, `PUBLIC_SUPABASE_URL`, `PUBLIC_SUPABASE_ANON_KEY`).
3. Never place `SUPABASE_SERVICE_ROLE_KEY` in frontend code. Configure it only in Worker secrets (`wrangler secret put SUPABASE_SERVICE_ROLE_KEY`).

Without Supabase keys configured, the app automatically runs in **Local Preview Mode** backed by browser `localStorage` so you can test adding, editing, publishing, favouriting, and previewing games immediately.

## Documentation

- [Architecture Guide](docs/ARCHITECTURE.md)
- [How to Add & Publish Games Later](docs/ADDING_GAMES.md)
- [Deployment Guide (Cloudflare Pages + Workers + Supabase)](docs/DEPLOYMENT.md)
