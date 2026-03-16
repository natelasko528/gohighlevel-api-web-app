# Task 3 — GoHighLevel OAuth Integration

## Implemented Routes

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/api/auth/ghl/connect` | Start OAuth: redirects to GHL authorization URL with PKCE (state + code_challenge). Sets signed cookie with state and code_verifier. |
| GET | `/api/auth/ghl/callback` | OAuth callback: validates state, exchanges `code` for access/refresh tokens, stores tokens in Supabase `tokens` table (and creates/links `gh_accounts`), clears cookie, redirects to `/dashboard`. |
| POST | `/api/auth/ghl/refresh` | Refreshes GHL access tokens near or past expiry. Optional `?account_id=uuid` to refresh one account. Protected by `GHL_REFRESH_SECRET` when set. |

## Environment Variables

| Variable | Required | Description |
|----------|----------|-------------|
| `GHL_CLIENT_ID` | Yes | GoHighLevel Marketplace app client ID |
| `GHL_CLIENT_SECRET` | Yes | GoHighLevel Marketplace app client secret |
| `GHL_OAUTH_REDIRECT_URI` | Yes | Exact callback URL (e.g. `https://yourdomain.com/api/auth/ghl/callback`) |
| `GHL_OAUTH_COOKIE_SECRET` | Yes | Min 16 characters; used to sign the OAuth state/code_verifier cookie |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes (for callback/refresh) | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes (for callback/refresh) | Supabase service role key (server-only) |
| `GHL_OAUTH_TEST_USER_ID` | No | UUID of a test user in `users` table; used when Supabase Auth (Task 2) is not set. Omit and pass `?user_id=...` on callback for testing. |
| `GHL_REFRESH_SECRET` | No | If set, `POST /api/auth/ghl/refresh` requires `Authorization: Bearer <secret>` or `?secret=<secret>`. |

## Token Storage (Vault)

Tokens are stored in the **`tokens`** table (assumed from Task 2 schema):

- One row per `gh_account` (per connected GHL location).
- Columns: `gh_account` (FK to `gh_accounts.id`), `access_token`, `refresh_token`, `expires_at`, `created_at`.
- Callback creates/updates `gh_accounts` by `user_id` + `gh_account_id` (GHL `locationId`), then replaces the corresponding `tokens` row.

Supabase encrypts data at rest; the `tokens` table acts as the app’s token vault. If Task 2 introduces Supabase Vault (e.g. `vault.secrets`) for tokens, this layer can be switched to use it.

## PKCE and Refresh Utility

- **PKCE**: `lib/ghl-oauth.ts` generates `code_verifier` and `code_challenge` (S256), sends `code_challenge` on the auth URL, and sends `code_verifier` when exchanging the code. State is stored in a signed cookie.
- **Refresh**: `lib/ghl-token-refresh.ts` exposes:
  - `refreshGhlAccessTokenByAccountId(ghAccountId)` — refresh one account’s token and update the `tokens` row (skips if expiry is more than 1 hour away).
  - `refreshAllGhlTokensNearExpiry()` — finds tokens expiring within 1 hour and refreshes them (for cron/scheduler).

## How to Test the Flow

1. **Configure env**  
   Set `GHL_CLIENT_ID`, `GHL_CLIENT_SECRET`, `GHL_OAUTH_REDIRECT_URI`, `GHL_OAUTH_COOKIE_SECRET`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`. Ensure the redirect URI is whitelisted in the GHL Marketplace app.

2. **User for testing**  
   With Task 2 not implemented, either:
   - Set `GHL_OAUTH_TEST_USER_ID` to a valid `users.id` UUID, or
   - Call the callback with a query param:  
     `https://yourdomain.com/api/auth/ghl/callback?code=...&state=...&user_id=<valid-users.id>`  
   Ensure the `users` row exists (e.g. insert one in Supabase).

3. **Run migrations**  
   Ensure `gh_accounts` and `tokens` tables exist (Task 2 schema).

4. **Start OAuth**  
   Visit `GET /api/auth/ghl/connect`. You should be redirected to GHL’s authorization page.

5. **Complete consent**  
   Sign in to GHL, choose location, approve. You should be redirected to `/api/auth/ghl/callback?code=...&state=...` and then to `/dashboard`.

6. **Verify tokens in Vault**  
   In Supabase, check `tokens` and `gh_accounts`: new/updated row(s) with the expected `user_id` and `gh_account_id` (locationId).

7. **Test refresh**  
   - Call `POST /api/auth/ghl/refresh` with `Authorization: Bearer <GHL_REFRESH_SECRET>` (if set), or with no secret if `GHL_REFRESH_SECRET` is unset.  
   - Or run `refreshGhlAccessTokenByAccountId(ghAccountId)` or `refreshAllGhlTokensNearExpiry()` from a cron or server script.  
   Confirm the `tokens` row’s `access_token` and `expires_at` are updated.

## Notes

- **PKCE**: If the GHL token endpoint does not accept `code_verifier`, the initial exchange may fail; in that case the exchange can be updated to omit PKCE for that provider.
- **User in callback**: Once Task 2 (Supabase Auth) is in place, replace `getUserId(request)` with the authenticated user’s id from the session and remove the test `user_id` query param / env.
