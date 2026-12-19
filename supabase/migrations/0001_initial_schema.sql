-- ============================================================================
-- Arcadex Gaming Platform — Initial PostgreSQL / Supabase Schema
-- Migration: 0001_initial_schema.sql
-- ============================================================================

create extension if not exists "pgcrypto";

-- Helper: auto-update updated_at columns
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. profiles (linked 1:1 with auth.users)
-- ----------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null check (char_length(username) between 3 and 32),
  display_name text not null check (char_length(display_name) between 1 and 60),
  avatar_url text,
  bio text not null default '' check (char_length(bio) <= 300),
  total_plays integer not null default 0 check (total_plays >= 0),
  total_playtime_seconds integer not null default 0 check (total_playtime_seconds >= 0),
  streak_days integer not null default 0 check (streak_days >= 0),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_profiles_username on public.profiles (username);

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Auto-create profile row when a new user signs up via Supabase Auth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  base_username text;
begin
  base_username := coalesce(
    nullif(regexp_replace(lower(coalesce(new.raw_user_meta_data->>'username', split_part(new.email, '@', 1))), '[^a-z0-9_]', '', 'g'), ''),
    'player'
  );
  insert into public.profiles (id, username, display_name)
  values (
    new.id,
    left(base_username, 22) || '_' || substr(replace(new.id::text, '-', ''), 1, 6),
    coalesce(nullif(new.raw_user_meta_data->>'display_name', ''), left(base_username, 24))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ----------------------------------------------------------------------------
-- 2. admin_roles (RBAC for /admin dashboard and Worker API)
-- ----------------------------------------------------------------------------
create table if not exists public.admin_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  role text not null check (role in ('owner', 'admin', 'editor')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_admin_roles_user_id on public.admin_roles (user_id);

create trigger trg_admin_roles_updated_at
  before update on public.admin_roles
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 3. categories
-- ----------------------------------------------------------------------------
create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 50),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text not null default '',
  icon text not null default 'Gamepad2',
  color text not null default '#7856FF',
  accent_bg text not null default '#EFEAFF',
  sort_order integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_categories_sort on public.categories (sort_order asc, name asc);

create trigger trg_categories_updated_at
  before update on public.categories
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. games (starts empty; populated later via /admin)
-- ----------------------------------------------------------------------------
create table if not exists public.games (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 80),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  description text not null default '',
  short_description text not null default '' check (char_length(short_description) <= 220),
  thumbnail_url text not null default '',
  category_id uuid not null references public.categories(id) on delete restrict,
  game_url text not null default '',
  game_version text not null default '1.0.0',
  orientation text not null default 'landscape' check (orientation in ('landscape', 'portrait', 'responsive')),
  supported_devices text[] not null default array['desktop', 'mobile', 'tablet']::text[],
  instructions text not null default '',
  controls text not null default '',
  tags text[] not null default array[]::text[],
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  is_featured boolean not null default false,
  is_trending boolean not null default false,
  play_count bigint not null default 0 check (play_count >= 0),
  favorite_count integer not null default 0 check (favorite_count >= 0),
  published_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_games_status_published on public.games (status, published_at desc);
create index if not exists idx_games_category_status on public.games (category_id, status);
create index if not exists idx_games_featured on public.games (is_featured) where status = 'published';
create index if not exists idx_games_trending on public.games (is_trending) where status = 'published';
create index if not exists idx_games_play_count on public.games (play_count desc) where status = 'published';

create trigger trg_games_updated_at
  before update on public.games
  for each row execute function public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 5. favorites
-- ----------------------------------------------------------------------------
create table if not exists public.favorites (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  game_id uuid not null references public.games(id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, game_id)
);

create index if not exists idx_favorites_user on public.favorites (user_id, created_at desc);
create index if not exists idx_favorites_game on public.favorites (game_id);

-- ----------------------------------------------------------------------------
-- 6. game_sessions (recently played & analytics)
-- ----------------------------------------------------------------------------
create table if not exists public.game_sessions (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  device_type text not null default 'desktop' check (device_type in ('desktop', 'mobile', 'tablet')),
  started_at timestamptz not null default timezone('utc', now()),
  ended_at timestamptz,
  duration_seconds integer not null default 0 check (duration_seconds >= 0)
);

create index if not exists idx_game_sessions_game on public.game_sessions (game_id, started_at desc);
create index if not exists idx_game_sessions_user on public.game_sessions (user_id, started_at desc);

-- ----------------------------------------------------------------------------
-- 7. scores
-- ----------------------------------------------------------------------------
create table if not exists public.scores (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  score bigint not null check (score >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_scores_leaderboard on public.scores (game_id, score desc, created_at asc);
create index if not exists idx_scores_user on public.scores (user_id, created_at desc);

-- ----------------------------------------------------------------------------
-- 8. achievements & user_achievements
-- ----------------------------------------------------------------------------
create table if not exists public.achievements (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  title text not null,
  description text not null,
  icon text not null default 'Award',
  xp_reward integer not null default 50 check (xp_reward >= 0),
  requirement_type text not null check (requirement_type in ('plays', 'favorites', 'categories', 'streak', 'scores')),
  requirement_value integer not null check (requirement_value > 0),
  created_at timestamptz not null default timezone('utc', now())
);

create table if not exists public.user_achievements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id uuid not null references public.achievements(id) on delete cascade,
  unlocked_at timestamptz not null default timezone('utc', now()),
  unique (user_id, achievement_id)
);

create index if not exists idx_user_achievements_user on public.user_achievements (user_id, unlocked_at desc);

-- ----------------------------------------------------------------------------
-- 9. Seed default categories (NO games seeded — catalogue starts empty)
-- ----------------------------------------------------------------------------
insert into public.categories (name, slug, description, icon, color, accent_bg, sort_order)
values
  ('Puzzle', 'puzzle', 'Clever logic teasers, pattern challenges, and relaxing brain workouts.', 'Puzzle', '#7856FF', '#EFEAFF', 1),
  ('Arcade', 'arcade', 'Fast reflex classics, high-score chases, and instant pick-up-and-play fun.', 'Gamepad2', '#FF914D', '#FFF0E5', 2),
  ('Racing', 'racing', 'Drift tight corners, dodge traffic, and beat the stopwatch on every track.', 'Gauge', '#EF4D6B', '#FEECEF', 3),
  ('Adventure', 'adventure', 'Explore playful worlds, uncover secrets, and journey through bite-sized quests.', 'Compass', '#18B47E', '#E5F9F2', 4),
  ('Memory', 'memory', 'Sharpen recall with card flips, sequences, and colorful matching games.', 'Brain', '#2F9BFF', '#E8F4FF', 5),
  ('Strategy', 'strategy', 'Plan ahead, manage resources, and outsmart every wave or opponent.', 'Crown', '#E5A61C', '#FFF8DF', 6),
  ('Sports', 'sports', 'Quick matches, trick shots, and tournament thrillers right in your tab.', 'Trophy', '#0EA5A4', '#E6FAFA', 7),
  ('Casual', 'casual', 'Cozy one-tap sessions designed for a five-minute coffee break.', 'Sparkles', '#E85D9C', '#FDECF4', 8)
on conflict (slug) do nothing;

insert into public.achievements (code, title, description, icon, xp_reward, requirement_type, requirement_value)
values
  ('FIRST_SPARK', 'First Spark', 'Launch your very first published Arcadex game.', 'Zap', 50, 'plays', 1),
  ('COLLECTOR', 'Shelf Curator', 'Save 3 games to your favourites collection.', 'Heart', 100, 'favorites', 3),
  ('GENRE_HOPPER', 'Genre Hopper', 'Play games across 4 different categories.', 'Compass', 150, 'categories', 4),
  ('DAILY_PLAYER', 'Daily Streak', 'Return and play 3 days in a row.', 'Flame', 200, 'streak', 3)
on conflict (code) do nothing;
