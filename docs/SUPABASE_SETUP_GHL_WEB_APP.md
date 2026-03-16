# Supabase setup for GHL Web App

A Supabase project **"GHL Web App"** was created for this app via the Supabase MCP. The project URL and anon key are in `.env.local`.

## OAuth: Enable Google and GitHub (required for login)

Do these steps in order so "Continue with Google" and "Continue with GitHub" work.

### 1. Supabase URL configuration

1. Open [Supabase Dashboard](https://supabase.com/dashboard) → select project **GHL Web App**.
2. Go to **Authentication** → **URL Configuration**.
3. Set **Site URL** to your app origin, e.g. `http://localhost:3000` for local dev.
4. Under **Redirect URLs**, add (one per line):
   - `http://localhost:3000/auth/callback`
   - For production later: `https://your-domain.com/auth/callback`
5. Click **Save**.

### 2. Enable Google

1. In [Google Cloud Console](https://console.cloud.google.com/), create or select a project.
2. Go to **APIs & Services** → **Credentials** → **Create Credentials** → **OAuth client ID**.
3. Application type: **Web application**.
4. **Authorized redirect URIs**: add exactly:
   - `https://twqeqxcnwzjubkvefflz.supabase.co/auth/v1/callback`  
   (Supabase receives the OAuth callback here, then redirects to your app.)
5. Copy the **Client ID** and **Client secret**.
6. In Supabase: **Authentication** → **Providers** → **Google** → Enable.
7. Paste **Client ID** and **Client secret**, then **Save**.

### 3. Enable GitHub

1. In [GitHub Developer Settings](https://github.com/settings/developers), **OAuth Apps** → **New OAuth App**.
2. **Authorization callback URL** set to exactly:
   - `https://twqeqxcnwzjubkvefflz.supabase.co/auth/v1/callback`
3. Copy the **Client ID** and generate a **Client secret**.
4. In Supabase: **Authentication** → **Providers** → **GitHub** → Enable.
5. Paste **Client ID** and **Client secret**, then **Save**.

### 4. Verify

- Site URL and Redirect URLs in Supabase must match where your app runs (e.g. `http://localhost:3000` and `http://localhost:3000/auth/callback`).
- Google and GitHub redirect URIs must be the **Supabase** callback URL above, not your app’s `/auth/callback`.
- After saving, try **Continue with Google** or **Continue with GitHub** on the app login page.

## Database

Initial schema and RLS are applied (profiles, preferences, api_cache, gh_accounts, tokens). No further migrations needed for local run.

## Optional: service role key

For GHL token storage and server-only operations, add `SUPABASE_SERVICE_ROLE_KEY` to `.env.local`. Get it from **Project Settings** → **API** → **service_role** (keep it secret).
