# Deployment Guide

## 1. Supabase Database & Auth

1. Create a new Supabase project.
2. Run both migrations in order via the Supabase CLI or SQL Editor:
   - `supabase/migrations/0001_initial_schema.sql`
   - `supabase/migrations/0002_rls_policies.sql`
3. Add game entries manually using the Supabase Table Editor or SQL `INSERT` into `public.games` (and mirror locally in `packages/utilities/src/defaultGames.ts` if using static builds).
4. Configure Auth redirect URLs to include your production domain (e.g. `https://arcadex.example.com/login`).

## 2. Cloudflare Pages (`apps/web`)

1. Connect the repository to Cloudflare Pages.
2. Build settings:
   - **Root directory:** `/` (monorepo root)
   - **Build command:** `npm run build`
   - **Build output directory:** `apps/web/dist`
3. Environment variables (Pages project settings):
   - `PUBLIC_SITE_URL`
   - `PUBLIC_SUPABASE_URL`
   - `PUBLIC_SUPABASE_ANON_KEY`
   - `PUBLIC_API_URL` (optional)
   - `PUBLIC_R2_ASSETS_URL` (optional)

`apps/web/public/_redirects` handles SPA fallback for dynamic `/games/<slug>` routes automatically on Cloudflare Pages.

## 3. Cloudflare Worker API (`apps/api`)

1. Create an R2 bucket for game builds and thumbnails:
   ```bash
   npx wrangler r2 bucket create arcadex-games
   ```
2. Uncomment the `r2_buckets` block in `apps/api/wrangler.jsonc`.
3. Store secrets securely (never in `wrangler.jsonc`):
   ```bash
   npx wrangler secret put SUPABASE_URL --cwd apps/api
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --cwd apps/api
   ```
4. Deploy:
   ```bash
   npm run deploy --workspace=@arcadex/api
   ```
5. Verify `/api/health` responds with `status: "ok"`.

## 4. Pre-Launch Checklist

- [ ] Replace `arcadex.example.com` in `robots.txt`, `.env.example`, and `wrangler.jsonc` with your real domain.
- [ ] Replace draft legal notices (`/privacy-policy`, `/terms`, `/copyright`) after legal review.
- [ ] Connect real contact inbox on `/contact`.
- [ ] Add games manually in `packages/utilities/src/defaultGames.ts` and rebuild.
