-- Task 2: Initial schema for GHL Management Web App
-- Tables: profiles (user profiles linked to auth.users), preferences, api_cache, gh_accounts
-- Vault is enabled for secure GHL token storage (actual token write in Task 3).

-- Enable Vault extension for secure storage of GoHighLevel API tokens
create extension if not exists vault with schema extensions;

-- User profiles: extends Supabase auth.users with app-specific fields and role
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  avatar_url text,
  role text not null default 'viewer' check (role in ('admin', 'editor', 'viewer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- User preferences: theme, notifications, cache TTL overrides, etc.
create table public.preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  theme text check (theme in ('light', 'dark', 'auto')) default 'auto',
  email_digest boolean default true,
  sms_alerts boolean default false,
  cache_metrics_ttl_sec int default 300,
  cache_pipelines_ttl_sec int default 120,
  cache_conversations_ttl_sec int default 30,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id)
);

-- Caching metadata: store cached GHL API responses with TTL
create table public.api_cache (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  endpoint text not null,
  params jsonb,
  data jsonb not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

-- GoHighLevel linked accounts (tokens stored in Vault; vault_secret_id set in Task 3)
create table public.gh_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  gh_account_id text not null,
  gh_account_name text,
  vault_secret_id uuid,
  connected_at timestamptz not null default now(),
  unique(user_id, gh_account_id)
);

-- Indexes for RLS and common queries
create index idx_profiles_role on public.profiles(role);
create index idx_preferences_user_id on public.preferences(user_id);
create index idx_api_cache_user_expires on public.api_cache(user_id, expires_at);
create index idx_gh_accounts_user_id on public.gh_accounts(user_id);

-- Trigger to keep profiles.updated_at in sync
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger preferences_updated_at
  before update on public.preferences
  for each row execute function public.set_updated_at();

-- Create profile on first sign-up (auth.users insert)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, full_name, avatar_url, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
    new.raw_user_meta_data->>'avatar_url',
    coalesce((new.raw_app_meta_data->>'role')::text, 'viewer')
  )
  on conflict (id) do update set
    full_name = coalesce(excluded.full_name, profiles.full_name),
    avatar_url = coalesce(excluded.avatar_url, profiles.avatar_url);
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
