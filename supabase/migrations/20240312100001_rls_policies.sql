-- Task 2: Row Level Security (RLS) for Admin, Editor, Viewer roles
-- Policies enforce per-user data access; role (admin/editor/viewer) is used in app layer for feature gating.

-- Helper: current user's role from profiles (for optional role-based policies)
create or replace function public.current_user_role()
returns text language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = auth.uid();
$$;

-- ========== PROFILES ==========
alter table public.profiles enable row level security;

-- Users can read their own profile
create policy "Users can read own profile"
  on public.profiles for select to authenticated
  using ( (select auth.uid()) = id );

-- Users can update their own profile (including role only if already admin, enforced in app)
create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using ( (select auth.uid()) = id )
  with check ( (select auth.uid()) = id );

-- No insert from client; handled by trigger on auth.users
-- Admins could be granted insert/update for other users via service role or future policies

-- ========== PREFERENCES ==========
alter table public.preferences enable row level security;

create policy "Users can read own preferences"
  on public.preferences for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users can insert own preferences"
  on public.preferences for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users can update own preferences"
  on public.preferences for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users can delete own preferences"
  on public.preferences for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- ========== API_CACHE ==========
alter table public.api_cache enable row level security;

create policy "Users can read own api_cache"
  on public.api_cache for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users can insert own api_cache"
  on public.api_cache for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users can update own api_cache"
  on public.api_cache for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users can delete own api_cache"
  on public.api_cache for delete to authenticated
  using ( (select auth.uid()) = user_id );

-- ========== GH_ACCOUNTS ==========
alter table public.gh_accounts enable row level security;

create policy "Users can read own gh_accounts"
  on public.gh_accounts for select to authenticated
  using ( (select auth.uid()) = user_id );

create policy "Users can insert own gh_accounts"
  on public.gh_accounts for insert to authenticated
  with check ( (select auth.uid()) = user_id );

create policy "Users can update own gh_accounts"
  on public.gh_accounts for update to authenticated
  using ( (select auth.uid()) = user_id )
  with check ( (select auth.uid()) = user_id );

create policy "Users can delete own gh_accounts"
  on public.gh_accounts for delete to authenticated
  using ( (select auth.uid()) = user_id );
