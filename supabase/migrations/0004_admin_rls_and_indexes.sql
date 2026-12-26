-- ============================================================================
-- Arcadex Gaming Platform — Admin RLS Policies & Performance Indexes
-- Migration: 0004_admin_rls_and_indexes.sql
-- ============================================================================

-- Helper functions for RLS (service_role bypasses RLS automatically; these guard anon/authenticated callers)
create or replace function public.is_active_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    where au.id = auth.uid()
      and au.status = 'active'
  );
$$;

create or replace function public.has_admin_permission(perm_code text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_users au
    join public.admin_role_permissions arp on arp.role_id = au.role_id
    join public.admin_permissions ap on ap.id = arp.permission_id
    where au.id = auth.uid()
      and au.status = 'active'
      and ap.code = perm_code
  );
$$;

-- Enable RLS on all new tables
alter table public.admin_roles enable row level security;
alter table public.admin_permissions enable row level security;
alter table public.admin_role_permissions enable row level security;
alter table public.admin_users enable row level security;
alter table public.game_versions enable row level security;
alter table public.game_assets enable row level security;
alter table public.game_events enable row level security;
alter table public.game_ratings enable row level security;
alter table public.site_events enable row level security;
alter table public.daily_challenges enable row level security;
alter table public.challenge_participations enable row level security;
alter table public.ad_configurations enable row level security;
alter table public.ad_events enable row level security;
alter table public.homepage_sections enable row level security;
alter table public.site_pages enable row level security;
alter table public.site_settings enable row level security;
alter table public.admin_audit_logs enable row level security;
alter table public.rate_limit_buckets enable row level security;

-- Admin RBAC tables: readable only by active admins; writable via service role / super_admin
create policy "Admins can read roles"
  on public.admin_roles for select
  using (public.is_active_admin());

create policy "Admins can read permissions"
  on public.admin_permissions for select
  using (public.is_active_admin());

create policy "Admins can read role permissions"
  on public.admin_role_permissions for select
  using (public.is_active_admin());

create policy "Admins can read own admin record"
  on public.admin_users for select
  using (auth.uid() = id or public.has_admin_permission('admins:manage'));

-- Game versions & assets
create policy "Admins can read game versions"
  on public.game_versions for select
  using (public.has_admin_permission('games:read'));

create policy "Public assets are readable"
  on public.game_assets for select
  using (asset_type <> 'build_file' or public.has_admin_permission('games:read'));

-- Events & analytics
create policy "Anyone can insert game events"
  on public.game_events for insert
  with check (user_id is null or auth.uid() = user_id);

create policy "Admins can read game events"
  on public.game_events for select
  using (public.has_admin_permission('analytics:read'));

create policy "Anyone can insert site events"
  on public.site_events for insert
  with check (user_id is null or auth.uid() = user_id);

create policy "Admins can read site events"
  on public.site_events for select
  using (public.has_admin_permission('analytics:read'));

-- Ratings
create policy "Game ratings are publicly readable"
  on public.game_ratings for select
  using (true);

create policy "Users can submit ratings"
  on public.game_ratings for insert
  with check (user_id is null or auth.uid() = user_id);

-- Daily challenges
create policy "Published daily challenges are publicly readable"
  on public.daily_challenges for select
  using (status = 'published' or public.has_admin_permission('challenges:manage'));

create policy "Anyone can record challenge participation"
  on public.challenge_participations for insert
  with check (user_id is null or auth.uid() = user_id);

create policy "Users can read own or admin challenge participations"
  on public.challenge_participations for select
  using (auth.uid() = user_id or public.has_admin_permission('challenges:manage'));

-- Ad configurations & events
create policy "Public can read active ad configs"
  on public.ad_configurations for select
  using (true);

create policy "Anyone can log ad events"
  on public.ad_events for insert
  with check (true);

create policy "Admins can read ad events"
  on public.ad_events for select
  using (public.has_admin_permission('ads:read') or public.has_admin_permission('analytics:read'));

-- CMS & Settings
create policy "Enabled homepage sections are publicly readable"
  on public.homepage_sections for select
  using (is_enabled = true or public.has_admin_permission('cms:manage'));

create policy "Published site pages are publicly readable"
  on public.site_pages for select
  using (status = 'published' or public.has_admin_permission('cms:manage'));

create policy "Site settings are publicly readable"
  on public.site_settings for select
  using (true);

-- Audit logs: append-only for admins; never updatable or deletable via RLS
create policy "Admins with audit permission can read audit logs"
  on public.admin_audit_logs for select
  using (public.has_admin_permission('audit:read'));

create policy "Active admins can append audit logs"
  on public.admin_audit_logs for insert
  with check (public.is_active_admin());

-- rate_limit_buckets: no public/authenticated access (Worker service_role only)

-- ----------------------------------------------------------------------------
-- Performance Indexes
-- ----------------------------------------------------------------------------
create index if not exists idx_games_deleted_status on public.games (deleted_at, status, updated_at desc);
create index if not exists idx_games_is_new on public.games (is_new) where status = 'published';
create index if not exists idx_game_versions_game_active on public.game_versions (game_id, is_active, created_at desc);
create index if not exists idx_game_assets_game on public.game_assets (game_id, asset_type);
create index if not exists idx_game_sessions_started_at on public.game_sessions (started_at desc);
create index if not exists idx_game_events_game_created on public.game_events (game_id, created_at desc);
create index if not exists idx_game_events_type_created on public.game_events (event_type, created_at desc);
create index if not exists idx_site_events_created on public.site_events (created_at desc);
create index if not exists idx_site_events_visitor on public.site_events (visitor_id, created_at desc);
create index if not exists idx_ad_events_created on public.ad_events (created_at desc);
create index if not exists idx_ad_events_game_format on public.ad_events (game_id, ad_format, created_at desc);
create index if not exists idx_challenges_status_dates on public.daily_challenges (status, starts_at, ends_at);
create index if not exists idx_challenge_part_challenge on public.challenge_participations (challenge_id, created_at desc);
create index if not exists idx_scores_flagged_created on public.scores (game_id, is_flagged, created_at desc);
create index if not exists idx_audit_logs_created on public.admin_audit_logs (created_at desc);
create index if not exists idx_audit_logs_admin on public.admin_audit_logs (admin_id, created_at desc);
create index if not exists idx_profiles_status on public.profiles (status, created_at desc);
