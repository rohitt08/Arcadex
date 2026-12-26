-- ============================================================================
-- Arcadex Gaming Platform — Admin Panel, RBAC, CMS, Ads & Analytics Schema
-- Migration: 0003_admin_and_platform_schema.sql
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 1. Extend existing tables (profiles, categories, games, game_sessions, scores)
-- ----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists status text not null default 'active'
    check (status in ('active', 'suspended', 'deleted')),
  add column if not exists suspended_reason text not null default '',
  add column if not exists suspended_at timestamptz,
  add column if not exists last_active_at timestamptz,
  add column if not exists deleted_at timestamptz;

alter table public.categories
  add column if not exists icon_url text not null default '',
  add column if not exists banner_url text not null default '',
  add column if not exists is_enabled boolean not null default true,
  add column if not exists seo_title text not null default '',
  add column if not exists seo_description text not null default '',
  add column if not exists canonical_url text not null default '';

alter table public.games
  drop constraint if exists games_status_check;

alter table public.games
  add constraint games_status_check
    check (status in ('draft', 'uploading', 'processing', 'testing', 'published', 'unpublished', 'archived', 'failed')),
  add column if not exists developer_name text not null default '',
  add column if not exists cover_image_url text not null default '',
  add column if not exists screenshots text[] not null default array[]::text[],
  add column if not exists preview_video_url text not null default '',
  add column if not exists entry_file text not null default 'index.html',
  add column if not exists asset_directory text not null default '',
  add column if not exists min_screen_width integer not null default 320 check (min_screen_width >= 0),
  add column if not exists min_screen_height integer not null default 240 check (min_screen_height >= 0),
  add column if not exists is_new boolean not null default false,
  add column if not exists ratings_enabled boolean not null default true,
  add column if not exists leaderboard_enabled boolean not null default true,
  add column if not exists ads_enabled boolean not null default true,
  add column if not exists allow_fullscreen boolean not null default true,
  add column if not exists guest_play_enabled boolean not null default true,
  add column if not exists seo_title text not null default '',
  add column if not exists meta_description text not null default '',
  add column if not exists canonical_url text not null default '',
  add column if not exists og_image_url text not null default '',
  add column if not exists structured_data jsonb not null default '{}'::jsonb,
  add column if not exists deleted_at timestamptz;

alter table public.game_sessions
  add column if not exists visitor_id text not null default '',
  add column if not exists country_code text not null default '',
  add column if not exists browser text not null default '',
  add column if not exists levels_completed integer not null default 0 check (levels_completed >= 0),
  add column if not exists is_returning boolean not null default false;

alter table public.scores
  add column if not exists session_id uuid references public.game_sessions(id) on delete set null,
  add column if not exists is_flagged boolean not null default false,
  add column if not exists flag_reason text not null default '';

-- ----------------------------------------------------------------------------
-- 2. Admin RBAC & Accounts
-- ----------------------------------------------------------------------------
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9_]+$'),
  name text not null,
  description text not null default '',
  is_system boolean not null default false,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_admin_roles_updated_at on public.admin_roles;
create trigger trg_admin_roles_updated_at
  before update on public.admin_roles
  for each row execute function public.set_updated_at();

create table if not exists public.admin_permissions (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  module text not null,
  description text not null default ''
);

create table if not exists public.admin_role_permissions (
  role_id uuid not null references public.admin_roles(id) on delete cascade,
  permission_id uuid not null references public.admin_permissions(id) on delete cascade,
  primary key (role_id, permission_id)
);

create table if not exists public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role_id uuid not null references public.admin_roles(id) on delete restrict,
  status text not null default 'active' check (status in ('active', 'suspended', 'revoked')),
  token_valid_after timestamptz not null default timezone('utc', now()),
  last_login_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_admin_users_updated_at on public.admin_users;
create trigger trg_admin_users_updated_at
  before update on public.admin_users
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. Game Versions & Media Assets
-- ----------------------------------------------------------------------------
create table if not exists public.game_versions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  version text not null,
  r2_prefix text not null,
  entry_file text not null default 'index.html',
  file_count integer not null default 0 check (file_count >= 0),
  total_bytes bigint not null default 0 check (total_bytes >= 0),
  checksum_sha256 text not null default '',
  validation_status text not null default 'passed'
    check (validation_status in ('uploading', 'processing', 'testing', 'passed', 'failed')),
  validation_notes text not null default '',
  is_active boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  unique (game_id, version)
);

create table if not exists public.game_assets (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references public.games(id) on delete cascade,
  asset_type text not null
    check (asset_type in ('thumbnail', 'cover', 'screenshot', 'video', 'build_file', 'category_icon', 'category_banner', 'site_asset')),
  r2_key text not null,
  public_url text not null,
  mime_type text not null default 'application/octet-stream',
  size_bytes bigint not null default 0 check (size_bytes >= 0),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 4. Game Events, Ratings & Site Analytics Events
-- ----------------------------------------------------------------------------
create table if not exists public.game_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  session_id uuid references public.game_sessions(id) on delete set null,
  user_id uuid references auth.users(id) on delete set null,
  visitor_id text not null default '',
  event_type text not null,
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet')),
  browser text not null default '',
  country_code text not null default '',
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.game_ratings (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  visitor_id text not null default '',
  rating integer not null check (rating between 1 and 5),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_game_ratings_updated_at on public.game_ratings;
create trigger trg_game_ratings_updated_at
  before update on public.game_ratings
  for each row execute function public.set_updated_at();

create table if not exists public.site_events (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null default 'page_view',
  path text not null default '/',
  is_returning boolean not null default false,
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet')),
  browser text not null default '',
  country_code text not null default '',
  referrer text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 5. Daily Challenges & Participations
-- ----------------------------------------------------------------------------
create table if not exists public.daily_challenges (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  game_id uuid not null references public.games(id) on delete cascade,
  slot_key text not null default 'daily',
  instructions text not null default '',
  difficulty text not null default 'medium' check (difficulty in ('easy', 'medium', 'hard', 'expert')),
  reward_type text not null default 'xp',
  reward_value integer not null default 100 check (reward_value >= 0),
  reward_label text not null default '100 XP',
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'ended')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  check (ends_at > starts_at)
);

drop trigger if exists trg_daily_challenges_updated_at on public.daily_challenges;
create trigger trg_daily_challenges_updated_at
  before update on public.daily_challenges
  for each row execute function public.set_updated_at();

create table if not exists public.challenge_participations (
  id uuid primary key default gen_random_uuid(),
  challenge_id uuid not null references public.daily_challenges(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  visitor_id text not null default '',
  status text not null default 'started' check (status in ('started', 'completed')),
  score bigint not null default 0 check (score >= 0),
  completed_at timestamptz,
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 6. Advertisements & Monetization
-- ----------------------------------------------------------------------------
create table if not exists public.ad_configurations (
  id uuid primary key default gen_random_uuid(),
  scope text not null default 'global' check (scope in ('global', 'game')),
  game_id uuid references public.games(id) on delete cascade,
  monetization_enabled boolean not null default false,
  provider_name text not null default 'none',
  provider_status text not null default 'not_connected'
    check (provider_status in ('not_connected', 'pending', 'active', 'disabled')),
  interstitial_enabled boolean not null default true,
  rewarded_enabled boolean not null default true,
  display_enabled boolean not null default false,
  interstitial_frequency integer not null default 3 check (interstitial_frequency >= 1),
  cooldown_seconds integer not null default 120 check (cooldown_seconds >= 0),
  rewarded_placements text[] not null default array['extra_life', 'bonus_coins']::text[],
  eligible_reward_types text[] not null default array['extra_life', 'bonus_coins', 'double_score']::text[],
  fallback_behavior text not null default 'skip' check (fallback_behavior in ('skip', 'house_promo', 'disabled')),
  excluded boolean not null default false,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

create unique index if not exists uq_ad_config_global
  on public.ad_configurations (scope) where scope = 'global';
create unique index if not exists uq_ad_config_game
  on public.ad_configurations (game_id) where scope = 'game' and game_id is not null;

drop trigger if exists trg_ad_configurations_updated_at on public.ad_configurations;
create trigger trg_ad_configurations_updated_at
  before update on public.ad_configurations
  for each row execute function public.set_updated_at();

create table if not exists public.ad_events (
  id uuid primary key default gen_random_uuid(),
  game_id uuid references public.games(id) on delete set null,
  session_id uuid references public.game_sessions(id) on delete set null,
  ad_format text not null check (ad_format in ('rewarded', 'interstitial', 'display')),
  event_type text not null check (event_type in ('request', 'impression', 'completed', 'error', 'reward_granted')),
  provider_name text not null default 'none',
  reported_revenue_usd numeric(12, 6),
  estimated_revenue_usd numeric(12, 6),
  error_code text not null default '',
  country_code text not null default '',
  device_type text not null default 'desktop',
  created_at timestamptz not null default timezone('utc', now())
);

-- ----------------------------------------------------------------------------
-- 7. CMS (Homepage Sections & Static Pages) + Settings + Audit Logs
-- ----------------------------------------------------------------------------
create table if not exists public.homepage_sections (
  id uuid primary key default gen_random_uuid(),
  section_key text not null unique,
  title text not null,
  subtitle text not null default '',
  section_type text not null
    check (section_type in ('hero', 'featured', 'trending', 'new_releases', 'categories', 'promo_banner', 'custom_games')),
  sort_order integer not null default 0,
  is_enabled boolean not null default true,
  config jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_homepage_sections_updated_at on public.homepage_sections;
create trigger trg_homepage_sections_updated_at
  before update on public.homepage_sections
  for each row execute function public.set_updated_at();

create table if not exists public.site_pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  title text not null,
  content_html text not null default '',
  draft_html text not null default '',
  seo_title text not null default '',
  meta_description text not null default '',
  status text not null default 'published' check (status in ('draft', 'published')),
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_site_pages_updated_at on public.site_pages;
create trigger trg_site_pages_updated_at
  before update on public.site_pages
  for each row execute function public.set_updated_at();

create table if not exists public.site_settings (
  id text primary key default 'default',
  general jsonb not null default '{}'::jsonb,
  platform jsonb not null default '{}'::jsonb,
  seo jsonb not null default '{}'::jsonb,
  appearance jsonb not null default '{}'::jsonb,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_site_settings_updated_at on public.site_settings;
create trigger trg_site_settings_updated_at
  before update on public.site_settings
  for each row execute function public.set_updated_at();

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  admin_id uuid references auth.users(id) on delete set null,
  admin_email text not null default '',
  action text not null,
  resource_type text not null,
  resource_id text not null default '',
  before_data jsonb,
  after_data jsonb,
  ip_hash text not null default '',
  user_agent text not null default '',
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.rate_limit_buckets (
  bucket_key text primary key,
  count integer not null default 0,
  reset_at timestamptz not null
);

-- ----------------------------------------------------------------------------
-- 8. Seed Default Roles, Permissions, Global Ad Config, CMS & Settings
-- ----------------------------------------------------------------------------
insert into public.admin_roles (slug, name, description, is_system)
values
  ('super_admin', 'Super Admin', 'Full access to platform, admins, roles, security, and settings.', true),
  ('game_manager', 'Game Manager', 'Manage games, builds, categories, challenges, and homepage content.', true),
  ('analytics_viewer', 'Analytics Viewer', 'Read-only access to dashboards, game analytics, and ad reports.', true)
on conflict (slug) do nothing;

insert into public.admin_permissions (code, name, module, description)
values
  ('dashboard:read', 'View Dashboard', 'dashboard', 'View overview metrics and recent activity'),
  ('games:read', 'View Games', 'games', 'List and inspect games and versions'),
  ('games:write', 'Manage Games', 'games', 'Create, edit, upload ZIPs, and rollback games'),
  ('games:publish', 'Publish Games', 'games', 'Publish, unpublish, archive, and delete games'),
  ('categories:manage', 'Manage Categories', 'categories', 'Create, edit, reorder, and delete categories'),
  ('users:read', 'View Users', 'users', 'Inspect player profiles, sessions, and scores'),
  ('users:manage', 'Manage Users', 'users', 'Suspend, reactivate, and delete player accounts'),
  ('ads:read', 'View Ad Reports', 'ads', 'View ad configuration and monetization reports'),
  ('ads:manage', 'Manage Ads', 'ads', 'Update global and per-game ad configuration'),
  ('analytics:read', 'View Analytics', 'analytics', 'View analytics dashboards and export CSV reports'),
  ('leaderboards:manage', 'Manage Leaderboards', 'leaderboards', 'Moderate scores and reset leaderboards'),
  ('challenges:manage', 'Manage Daily Challenges', 'challenges', 'Create, schedule, and publish challenges'),
  ('cms:manage', 'Manage Content', 'cms', 'Edit homepage sections and static pages'),
  ('seo:manage', 'Manage SEO', 'seo', 'Manage SEO metadata, indexing, and sitemap rules'),
  ('settings:manage', 'Manage Settings', 'settings', 'Update website-wide settings and appearance'),
  ('admins:manage', 'Manage Admins & Roles', 'admins', 'Manage administrator accounts, roles, and permissions'),
  ('audit:read', 'View Audit Logs', 'audit', 'Inspect immutable administrative audit logs')
on conflict (code) do nothing;

-- Super Admin gets all permissions
insert into public.admin_role_permissions (role_id, permission_id)
select r.id, p.id
from public.admin_roles r
cross join public.admin_permissions p
where r.slug = 'super_admin'
on conflict do nothing;

-- Game Manager permissions
insert into public.admin_role_permissions (role_id, permission_id)
select r.id, p.id
from public.admin_roles r
join public.admin_permissions p on p.code in (
  'dashboard:read', 'games:read', 'games:write', 'games:publish',
  'categories:manage', 'leaderboards:manage', 'challenges:manage', 'cms:manage', 'seo:manage', 'analytics:read'
)
where r.slug = 'game_manager'
on conflict do nothing;

-- Analytics Viewer permissions
insert into public.admin_role_permissions (role_id, permission_id)
select r.id, p.id
from public.admin_roles r
join public.admin_permissions p on p.code in (
  'dashboard:read', 'games:read', 'users:read', 'ads:read', 'analytics:read'
)
where r.slug = 'analytics_viewer'
on conflict do nothing;

insert into public.ad_configurations (scope, monetization_enabled, provider_name, provider_status)
values ('global', false, 'none', 'not_connected')
on conflict do nothing;

insert into public.homepage_sections (section_key, title, subtitle, section_type, sort_order, is_enabled, config)
values
  ('hero', 'Welcome to Arcadex', 'Tap in, play free, no downloads. New favorites waiting around every corner.', 'hero', 1, true, '{"ctaLabel":"All Games","ctaHref":"/games","artworkUrl":""}'::jsonb),
  ('featured', 'Featured Games', 'Hand-picked spotlight titles', 'featured', 2, true, '{"limit":5}'::jsonb),
  ('new_releases', 'New Games', 'Fresh browser releases', 'new_releases', 3, true, '{"limit":5}'::jsonb),
  ('trending', 'Trending Now', 'Most played right now', 'trending', 4, true, '{"limit":5}'::jsonb),
  ('categories', 'Browse Categories', 'Explore by genre', 'categories', 5, true, '{"limit":8}'::jsonb)
on conflict (section_key) do nothing;

insert into public.site_pages (slug, title, content_html, draft_html, seo_title, meta_description, status)
values
  ('about', 'About Arcadex', '<p>Arcadex is a modern online gaming portal engineered for instant, zero-download HTML5 games.</p>', '<p>Arcadex is a modern online gaming portal engineered for instant, zero-download HTML5 games.</p>', 'About Arcadex', 'Learn about Arcadex - a fast, playful browser gaming platform.', 'published'),
  ('contact', 'Contact Us', '<p>Reach the Arcadex team for support, game submissions, or partnerships.</p>', '<p>Reach the Arcadex team for support, game submissions, or partnerships.</p>', 'Contact Arcadex', 'Get in touch with the Arcadex team.', 'published'),
  ('faq', 'Frequently Asked Questions', '<p>Answers to common questions about playing HTML5 games on Arcadex.</p>', '<p>Answers to common questions about playing HTML5 games on Arcadex.</p>', 'FAQ - Arcadex', 'Frequently asked questions about Arcadex.', 'published'),
  ('privacy-policy', 'Privacy Policy', '<p>Arcadex respects player privacy and collects minimal telemetry needed to run games and leaderboards.</p>', '<p>Arcadex respects player privacy and collects minimal telemetry needed to run games and leaderboards.</p>', 'Privacy Policy - Arcadex', 'Read the Arcadex privacy policy.', 'published'),
  ('terms', 'Terms and Conditions', '<p>By playing on Arcadex, you agree to abide by fair-play and community rules.</p>', '<p>By playing on Arcadex, you agree to abide by fair-play and community rules.</p>', 'Terms and Conditions - Arcadex', 'Arcadex terms and conditions.', 'published'),
  ('copyright', 'Copyright Policy', '<p>Respect creators and submit DMCA or attribution notices via our contact channel.</p>', '<p>Respect creators and submit DMCA or attribution notices via our contact channel.</p>', 'Copyright Policy - Arcadex', 'Arcadex copyright and DMCA policy.', 'published')
on conflict (slug) do nothing;

insert into public.site_settings (id, general, platform, seo, appearance)
values (
  'default',
  '{"siteName":"Arcadex","logoUrl":"/favicon.svg","faviconUrl":"/favicon.svg","description":"Play original browser games, zero downloads.","contactEmail":"","defaultLanguage":"en","defaultTimezone":"UTC"}'::jsonb,
  '{"maintenanceMode":false,"guestPlayEnabled":true,"registrationEnabled":true,"ratingsEnabled":true,"leaderboardsEnabled":true,"fullscreenEnabled":true}'::jsonb,
  '{"defaultTitle":"Arcadex - Play Original HTML5 Browser Games","defaultDescription":"Discover and play fast, colorful, zero-download HTML5 browser games.","defaultOgImage":"/favicon.svg","allowIndexing":true,"robotsAllow":true}'::jsonb,
  '{"defaultTheme":"dark","primaryColor":"#7856FF","accentColor":"#FFD65A","displayFont":"Fredoka","bodyFont":"Plus Jakarta Sans"}'::jsonb
)
on conflict (id) do nothing;
