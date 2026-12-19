-- ============================================================================
-- Arcadex Gaming Platform — Row Level Security (RLS) Policies
-- Migration: 0002_rls_policies.sql
-- ============================================================================

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.games enable row level security;
alter table public.favorites enable row level security;
alter table public.game_sessions enable row level security;
alter table public.scores enable row level security;
alter table public.achievements enable row level security;
alter table public.user_achievements enable row level security;

-- profiles
create policy "Public profiles are readable"
  on public.profiles for select
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- categories (managed manually via Supabase SQL / Table Editor or service role)
create policy "Categories are publicly readable"
  on public.categories for select
  using (true);

-- games (guests see only published; managed manually via SQL / Table Editor)
create policy "Published games are publicly readable"
  on public.games for select
  using (status = 'published');

-- favorites
create policy "Users manage own favorites"
  on public.favorites for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- game_sessions
create policy "Users can read own game sessions"
  on public.game_sessions for select
  using (auth.uid() = user_id);

create policy "Anyone can record anonymous or own session"
  on public.game_sessions for insert
  with check (user_id is null or auth.uid() = user_id);

create policy "Users can update own session duration"
  on public.game_sessions for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- scores
create policy "Scores are publicly readable for leaderboards"
  on public.scores for select
  using (true);

create policy "Authenticated users submit own scores"
  on public.scores for insert
  with check (auth.uid() = user_id);

-- achievements
create policy "Achievements are publicly readable"
  on public.achievements for select
  using (true);

-- user_achievements
create policy "Users can read own unlocked achievements"
  on public.user_achievements for select
  using (auth.uid() = user_id);
