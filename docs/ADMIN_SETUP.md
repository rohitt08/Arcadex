# Arcadex Admin Panel — Setup & Deployment Guide

## 1. Run Database Migrations
Execute all migrations in order in your Supabase SQL Editor (or `supabase db push`):
1. `supabase/migrations/0001_initial_schema.sql`
2. `supabase/migrations/0002_rls_policies.sql`
3. `supabase/migrations/0003_admin_and_platform_schema.sql`
4. `supabase/migrations/0004_admin_rls_and_indexes.sql`

## 2. Bootstrap the First Super Admin
Public administrator registration is disabled by design. After creating your user in **Supabase Auth -> Users**:
```sql
insert into public.admin_users (id, email, display_name, role_id, status)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'display_name', 'Super Admin'),
  r.id,
  'active'
from auth.users u
join public.admin_roles r on r.slug = 'super_admin'
where u.email = 'your-admin@yourdomain.com'
on conflict (id) do nothing;
```

## 3. Configure Cloudflare R2 & Worker Secrets (`apps/api`)
1. Create your R2 bucket:
   ```bash
   npx wrangler r2 bucket create arcadex-games
   ```
2. Uncomment `r2_buckets` in `apps/api/wrangler.jsonc`.
3. Set server-only secrets (never commit or expose in `apps/web`):
   ```bash
   npx wrangler secret put SUPABASE_URL --cwd apps/api
   npx wrangler secret put SUPABASE_SERVICE_ROLE_KEY --cwd apps/api
   ```
4. Configure `ALLOWED_ORIGINS` and optional `PUBLIC_R2_ASSETS_URL` (e.g., `https://play.yourdomain.com`) in `apps/api/wrangler.jsonc` or Cloudflare dashboard.

## 4. Configure Frontend (`apps/web`)
Set in Cloudflare Pages environment variables (and `apps/web/.env` locally):
- `PUBLIC_SITE_URL` (your production domain)
- `PUBLIC_SUPABASE_URL`
- `PUBLIC_SUPABASE_ANON_KEY`
- `PUBLIC_API_URL` (deployed Worker URL; defaults to `http://localhost:8787` during local dev)
- `PUBLIC_R2_ASSETS_URL` (optional R2 custom CDN domain)

## 5. Verify
- Open `/admin` and sign in with your Super Admin credentials.
- Check **Settings -> Integration Status** to verify Supabase and R2 connectivity.
