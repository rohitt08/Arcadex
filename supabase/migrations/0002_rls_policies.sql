-- ============================================================================
-- Arcadex Gaming Platform — Row Level Security (RLS) Policies
-- Migration: 0002_rls_policies.sql
-- ============================================================================

-- Helper: check if the current authenticated user holds an admin role
create or replace function public.is_admin(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles
    where user_id = check_user_id
      and role in ('owner', 'admin', 'editor')
  );
$$;

create or replace function public.is_admin_owner(check_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.admin_roles
    where user_id = check_user_id
      and role = 'owner'
  );
$$;

-- Enable RLS on all tables
alter table public.profiles enable row level security;
alter table public.admin_roles enable row level security;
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

-- admin_roles (users may read only their own role; only owners manage roles)
create policy "Users can view own admin role"
  on public.admin_roles for select
  using (auth.uid() = user_id or public.is_admin_owner());

create policy "Owners can manage admin roles"
  on public.admin_roles for all
  using (public.is_admin_owner())
  with check (public.is_admin_owner());

-- categories
create policy "Categories are publicly readable"
  on public.categories for select
  using (true);

create policy "Admins can manage categories"
  on public.categories for all
  using (public.is_admin())
  with check (public.is_admin());

-- games (guests see only published; admins see and manage all)
create policy "Published games are publicly readable"
  on public.games for select
  using (status = 'published' or public.is_admin());

create policy "Admins can insert games"
  on public.games for insert
  with check (public.is_admin());

create policy "Admins can update games"
  on public.games for update
  using (public.is_admin())
  with check (public.is_admin());

create policy "Admins can delete games"
  on public.games for delete
  using (public.is_admin());

-- favorites
create policy "Users manage own favorites"
  on public.favorites for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- game_sessions (players read/create own; admins read all for analytics)
create policy "Users can read own game sessions"
  on public.game_sessions for select
  using (auth.uid() = user_id or public.is_admin());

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

create policy "Admins manage achievement definitions"
  on public.achievements for all
  using (public.is_admin())
  with check (public.is_admin());

-- user_achievements
create policy "Users can read own unlocked achievements"
  on public.user_achievements for select
  using (auth.uid() = user_id or public.is_admin());
