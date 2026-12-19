# Arcadex Architecture Overview

## Layered Design

1. **Presentation (`apps/web`)**: Astro 5 generates fast semantic HTML shells with targeted React 19 interactive islands (`HomeSections`, `CatalogBrowser`, `GameDetailClient`, `GamePlayer`, `ProfileDashboard`, `AuthForm`).
2. **Design System (`@arcadex/ui`)**: Central CSS custom properties (`tokens.css`) and reusable Tailwind button/surface helpers implementing the Arcadex color palette (`#7856FF`, `#FF914D`, `#FFD65A`, `#F8F7FF`, `#20213A`, `#FFFFFF`).
3. **Domain Contracts (`@arcadex/types`)**: Shared TypeScript interfaces for `Game`, `Category`, `Profile`, `Achievement`, `GameSession`, `ScoreEntry`, and `PlatformCatalogState`.
4. **Data Service (`@arcadex/utilities`)**: Centralized `catalogService` reading games and categories from `defaultGames.ts` (empty initially) and `defaultCategories.ts` (8 genres), ready to swap for Supabase queries later. Player favourites, recently played history, and local play counts persist in browser `localStorage`.
5. **Security Sandbox (`@arcadex/game-sdk`)**: Strict iframe sandbox attributes, URL protocol validation (blocks `javascript:`, `data:`, and protocol-relative `//` URLs), and origin-checked `postMessage` contract.
6. **Backend API (`apps/api`)**: Cloudflare Worker exposing `/api/health`, `/api/games`, and `/api/categories` with structured JSON logging and observability traces enabled.
7. **Database (`supabase/migrations`)**: PostgreSQL schema for `profiles`, `categories`, `games`, `favorites`, `game_sessions`, `scores`, `achievements`, and `user_achievements`, protected by Row Level Security (RLS).

## Security Highlights

- Guests browse freely without registration.
- `SUPABASE_SERVICE_ROLE_KEY` is never exposed to browser bundles.
- HTML5 game builds never execute inside the portal's origin DOM.
- Legal pages are clearly marked as drafts pending counsel review.
