# Task 2: Supabase Auth & Database Setup

This document summarizes what was implemented for **Task 2** and how to run and verify it.

## Implemented

### 1. Supabase OAuth (Google / GitHub)

- **App**: Login page at `/login` with “Continue with Google” and “Continue with GitHub” (Supabase Auth OAuth).
- **Callback**: `GET /auth/callback` exchanges the auth code for a session and redirects to `/dashboard` (or `?next=...`).
- **Middleware**: `middleware.ts` refreshes the session and redirects unauthenticated users to `/login` for protected routes (e.g. `/dashboard`).
- **Clients**: `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server), `lib/supabase/middleware.ts` (session refresh).

**Required**: In [Supabase Dashboard](https://supabase.com/dashboard) → your project → **Authentication** → **Providers**, enable **Google** and/or **GitHub** and set Client ID / Secret. Under **URL Configuration**, set **Site URL** and add **Redirect URLs**:  
`http://localhost:3000/auth/callback` and your production callback URL.

### 2. Database schema (migrations)

Under `supabase/migrations/`:

- **20240312100000_initial_schema.sql**
  - Enables **Vault** extension.
  - **profiles**: `id` (→ auth.users), `full_name`, `avatar_url`, `role` (admin | editor | viewer), timestamps.
  - **preferences**: per-user theme, email_digest, sms_alerts, cache TTL overrides.
  - **api_cache**: user_id, endpoint, params, data, expires_at (caching metadata).
  - **gh_accounts**: user_id, gh_account_id, gh_account_name, **vault_secret_id** (for GHL tokens), connected_at.
  - Trigger: create/update **profiles** on `auth.users` insert (from OAuth or signup).
- **20240312100001_rls_policies.sql**
  - RLS enabled on `profiles`, `preferences`, `api_cache`, `gh_accounts`.
  - Policies: authenticated users can only read/write **their own** rows (by `auth.uid()` = user_id or id).
  - Helper: `public.current_user_role()` for optional app-level role checks.

### 3. Supabase Vault (GHL tokens)

- Vault extension enabled in the first migration.
- **Usage**: Documented in `docs/SUPABASE_VAULT_GHL_TOKENS.md`. Actual **writing** of GHL tokens into Vault is done in **Task 3** (GHL OAuth); Task 2 only prepares the schema and docs.

## Environment variables

Copy `.env.example` to `.env.local` and set:

```bash
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon-or-publishable-key>
SUPABASE_SERVICE_ROLE_KEY=<service-role-key>
```

Optional: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` can be used instead of `NEXT_PUBLIC_SUPABASE_ANON_KEY` if you use the new key format.

## Applying migrations

**Option A – Supabase CLI (recommended)**

```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

**Option B – Dashboard**

Run the SQL in `supabase/migrations/20240312100000_initial_schema.sql` and then `20240312100001_rls_policies.sql` in the Supabase project’s **SQL Editor**.

**Note**: If your project has the Vault extension in a different schema, adjust the first migration (e.g. `create extension if not exists vault;` without `with schema extensions`).

## Verification (manual / integration)

1. **Registration / login**
   - Open `/login`, click “Continue with Google” or “Continue with GitHub”.
   - Complete the provider flow; you should land on `/dashboard`.
2. **Profile and role**
   - On first sign-in, a row in `public.profiles` should be created (trigger). Check in **Table Editor** or with `select * from public.profiles;`.
   - Default role is `viewer`; an admin can change it in the DB or later via Settings (Task 10).
3. **RLS**
   - As user A, read/write only your own `preferences`, `api_cache`, `gh_accounts` and your own `profiles` row. User B cannot see or change A’s data.
4. **Vault**
   - Vault is ready for Task 3: no token write in Task 2; see `docs/SUPABASE_VAULT_GHL_TOKENS.md` for how Task 3 will store and read GHL tokens.

## Out of scope for Task 2

- GHL OAuth flows or API proxy (Task 3 and 4).
- Email/password signup (only OAuth was implemented).
