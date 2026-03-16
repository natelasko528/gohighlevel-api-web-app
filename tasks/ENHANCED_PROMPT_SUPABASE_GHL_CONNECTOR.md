# Enhanced Prompt: Supabase MCP + GHL Connector with User Token

## 1. Original Intent (Preserved)

- **Use** the built-in **Supabase MCP** tool and connector for this project.
- **Connect** the user's **GoHighLevel (GHL) account** to the app using a **user-provided GHL token** (Private Integration Token, `pit-...`).
- The user has supplied their GHL token in chat; it must be stored **securely** and used so the app can call the GHL API on their behalf.

---

## 2. Project Context (Summary)

| Item | Detail |
|------|--------|
| **Workspace** | `GHL Web Gui App` → app lives in `gohighlevel-api-web-app-for-streamlined-management` |
| **Stack** | Next.js 15, React 19, Supabase (Auth + Postgres), GoHighLevel API v2 |
| **Supabase project** | **"GHL Web App"** (ref: `twqeqxcnwzjubkvefflz`), region us-east-1, **ACTIVE_HEALTHY** |
| **Key tables** | `profiles`, `preferences`, `api_cache`, `gh_accounts`, `tokens` (OAuth access/refresh linked to `gh_accounts`) |
| **GHL integration** | OAuth callback stores tokens in `tokens`; `getGhlToken()` and `/api/auth/ghl-token` return token for first linked account; `/api/gh/[...path]` proxies requests to GHL with Bearer token |
| **Token type** | User provided a **PIT** (Private Integration Token). App currently expects **OAuth** tokens in DB; PIT can be used as fallback or primary when no OAuth account is linked. |

---

## 3. Expanded Requirements

### 3.1 Supabase MCP Usage

- **Use Supabase MCP** for all Supabase-related operations in this project:
  - **Project**: Use project id `twqeqxcnwzjubkvefflz` (GHL Web App).
  - **Operations**: List/query tables, run SQL, apply migrations, manage Edge Functions, fetch project URL/keys as needed for docs or config.
- **Connector**: The “connector” is the **existing GHL integration** in the app (Supabase as auth/DB + GHL API proxy). The enhancement is to **support the user’s PIT** so the app can call GHL even without completing the OAuth flow.

### 3.2 Secure Token Storage

- **Do not** hardcode the user’s GHL token in source code or in this task file.
- **Store the token** in one of:
  - **Preferred**: `.env.local` (e.g. `GHL_PIT_TOKEN=pit-...`) for local/dev, and ensure it is in `.gitignore`.
  - **Alternative**: Supabase Vault (if the app is updated to read from Vault via service role). Document how to add the secret.
- **If** the app is updated to accept a PIT from env, document in `docs/SUPABASE_SETUP_GHL_WEB_APP.md` or `.env.example`: `GHL_PIT_TOKEN` (optional, for single-tenant / dev use).

### 3.3 Making the Token Usable (App Behavior)

- **Goal**: When the user’s PIT is configured, the app can authenticate to GHL and the dashboard (or other features) can load data.
- **Acceptable approaches** (choose one or combine):
  - **A. Env fallback**: If `GHL_PIT_TOKEN` is set and the user has no OAuth-linked GHL account, use the PIT for `/api/auth/ghl-token` (and optionally a fixed or configured `locationId` for scoping).
  - **B. “Connect with token” flow**: Add a simple UI or API (e.g. settings) where an authenticated user can paste a PIT and optional location ID; store in Supabase (e.g. in `tokens` with a flag, or in Vault) and use it for that user.
  - **C. Server-only use**: Use PIT only in server-side code (e.g. API routes, Edge Functions) from env, without writing it to the client; dashboard still gets token via existing `/api/auth/ghl-token` that reads from env when no OAuth account exists.
- **Requirements**:
  - All GHL API requests must send: `Authorization: Bearer <token>`, `Version: 2021-07-28`, `Content-Type: application/json`.
  - Token must not be exposed to the client unnecessarily (e.g. if using env, only the backend should read `GHL_PIT_TOKEN`; the client receives a session or short-lived token if needed).

### 3.4 Success Criteria (Verifiable)

- [ ] **Supabase MCP** is used for the “GHL Web App” project (e.g. list tables, run a simple query or document project URL/keys).
- [ ] **Token storage**: User’s GHL token is stored in `.env.local` (or Vault) and **not** committed to the repo; `.env.example` documents `GHL_PIT_TOKEN` if the app uses it.
- [ ] **App can call GHL**: With the token configured, at least one of the following works:  
  - Dashboard loads pipeline/metrics data, or  
  - A test request to GHL (e.g. `GET /locations` or contacts) succeeds via the app’s proxy or server.
- [ ] **Lint**: `npm run lint` passes (or existing lint baseline is unchanged).
- [ ] **Typecheck**: No new TypeScript errors.

---

## 4. Step-by-Step Execution Plan

### Phase 1: Confirm Supabase and Token Storage

1. **Use Supabase MCP**  
   - List tables for project `twqeqxcnwzjubkvefflz` (already confirmed: `profiles`, `preferences`, `api_cache`, `gh_accounts`, `tokens`).  
   - Optionally: get project URL and anon key to verify `.env.local` or docs.

2. **Store the user’s GHL token securely**  
   - Add `GHL_PIT_TOKEN` to `.env.local` with the user-provided value (use the token from chat only in this session; do not write the raw token into this markdown file).  
   - Add `GHL_PIT_TOKEN` to `.env.example` with a placeholder and a one-line comment (e.g. optional PIT for single-tenant/dev).  
   - Ensure `.env.local` is in `.gitignore`.

### Phase 2: Implement PIT Support in the App

3. **Decide integration point**  
   - Prefer **env fallback**: in the API route that returns the GHL token (e.g. `/api/auth/ghl-token` or the server helper used by it), if the user has no row in `gh_accounts`/`tokens`, check for `process.env.GHL_PIT_TOKEN` and return it (and optional `GHL_LOCATION_ID` if needed).  
   - If a location ID is required for the dashboard, add `GHL_LOCATION_ID` to `.env.example` and use it when using PIT.

4. **Implement the fallback**  
   - In the handler that serves the “current GHL token” to the client (e.g. `getGhlToken()` → `/api/auth/ghl-token`):  
     - If user is authenticated and has a linked OAuth account with a token, return it as today.  
     - Else if `GHL_PIT_TOKEN` is set, return `{ token: process.env.GHL_PIT_TOKEN, locationId: process.env.GHL_LOCATION_ID }` (or equivalent).  
   - Ensure no other code logs or sends the raw PIT to the client except as the Bearer token for authorized API calls.

5. **Optional: document**  
   - In `docs/SUPABASE_SETUP_GHL_WEB_APP.md` (or similar), add a short section: “Using a GHL Private Integration Token (PIT)” with env vars and that the app will use PIT when no OAuth account is linked.

### Phase 3: Verification

6. **Verify**  
   - Run `npm run lint` in `gohighlevel-api-web-app-for-streamlined-management`.  
   - Run TypeScript check (`npx tsc --noEmit` or `npm run build`).  
   - If the app runs locally, open the dashboard and confirm that pipeline or metrics load when the PIT (and optional location ID) is set.

7. **Security check**  
   - Confirm the token does not appear in any committed file or in this enhanced prompt file; only in `.env.local` (or Vault) and in chat history.

---

## 5. Concrete Examples

### Example: Env fallback in token API

```typescript
// In /api/auth/ghl-token/route.ts (conceptual)
// 1. Try Supabase: user + gh_accounts + tokens (existing logic)
// 2. If no token from DB and process.env.GHL_PIT_TOKEN exists:
if (!tokenRow?.access_token && process.env.GHL_PIT_TOKEN) {
  return NextResponse.json({
    token: process.env.GHL_PIT_TOKEN,
    locationId: process.env.GHL_LOCATION_ID ?? undefined,
  });
}
// 3. Otherwise 404 as today
```

### Example: .env.example addition

```bash
# Optional: GHL Private Integration Token (single-tenant / dev). When set, used when no OAuth account is linked.
# GHL_PIT_TOKEN=pit-...
# GHL_LOCATION_ID=  # Optional location ID for dashboard scoping
```

---

## 6. Success Verification Checklist

- [ ] Supabase MCP used for project `twqeqxcnwzjubkvefflz` (tables/config).
- [ ] User’s GHL token stored only in `.env.local` (or Vault); not in repo or this file.
- [ ] `.env.example` documents `GHL_PIT_TOKEN` (and optional `GHL_LOCATION_ID`).
- [ ] App returns the PIT from the token API when no OAuth account is linked and env is set.
- [ ] Dashboard or a GHL API call succeeds with the configured token.
- [ ] `npm run lint` and typecheck pass.
- [ ] No secret in committed code or in this enhanced prompt.

---

## 7. Notes

- **Token in chat**: The user provided their GHL PIT in the conversation. Use it only to populate `.env.local` (or Vault) during setup; do not echo it in full in deliverables or docs.
- **PIT vs OAuth**: PIT does not refresh; the app’s existing refresh logic applies only to OAuth tokens in `tokens`. Document that PIT users must rotate the token manually (e.g. every 90 days) in GHL.
- **RLS**: If you add a table or column for PIT storage in Supabase, apply RLS so only the owning user (or service role) can read/write it.
