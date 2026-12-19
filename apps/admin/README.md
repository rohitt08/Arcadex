# Standalone Admin App (`apps/admin`)

The active `/admin` dashboard is currently mounted inside `apps/web/src/pages/admin/index.astro` so you can run the full portal with a single `npm run dev` command.

When you scale to a dedicated subdomain (e.g., `admin.arcadex.example.com`):

1. Deploy this folder as a separate Cloudflare Pages project with Cloudflare Access Zero Trust enabled in front of it.
2. Reuse the modular components from `apps/web/src/components/admin/` and data contracts from `@arcadex/types`, `@arcadex/ui`, and `@arcadex/utilities`.
3. Enforce Supabase Auth + `public.admin_roles` RLS policies on every read/write operation.
