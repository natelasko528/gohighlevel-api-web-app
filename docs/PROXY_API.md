# GHL Proxy API — Summary

## Overview

The **core API proxy** lives in `lib/proxy.ts` and is exposed to the frontend via **Next.js API route** `app/api/gh/[...path]/route.ts`. It forwards requests to `https://services.leadconnectorhq.com/` with the correct GHL headers, handles rate limits with exponential backoff, and caches GET responses in memory with path-based TTLs.

---

## Proxy behavior

| Feature | Implementation |
|--------|----------------|
| **Base URL** | `https://services.leadconnectorhq.com/` |
| **Headers** | `Authorization: Bearer <token>`, `Version: 2021-07-28`, `Content-Type: application/json` |
| **429 handling** | Exponential backoff with jitter; up to 4 retries; respects `Retry-After` when present |
| **Caching** | In-memory; GET only. **Metrics-style** paths (e.g. dashboard, locations summary): **5 min**. **Pipelines/opportunities**: **2 min**. Other paths: no cache. |

---

## API surface for the frontend

**Base path:** `/api/gh/<path>`

- **GET** `/api/gh/<path>?<query>` — e.g. `GET /api/gh/opportunities/pipelines`, `GET /api/gh/contacts/?locationId=xxx`
- **POST** `/api/gh/<path>` — body forwarded as JSON
- **PATCH** `/api/gh/<path>` — body forwarded as JSON
- **DELETE** `/api/gh/<path>`

`<path>` is the GHL path relative to the base URL (e.g. `contacts/`, `opportunities/pipelines`, `social-media-posting/:locationId/posts`).

**Authentication:** Send the GHL access token in one of two ways:

1. **`Authorization: Bearer <token>`** (preferred)
2. **`x-ghl-token: <token>`**

**Response shape:**

- Success: `{ data: <GHL response body>, fromCache?: boolean }`
- Error: `{ error: string }` with status `401` (missing/invalid token), `429` (rate limit after retries), or `502` (proxy/upstream error).

---

## How the frontend should call it

1. **Obtain a GHL access token**  
   Until OAuth (Task 3) is implemented, the token can come from env, a backend session, or a temporary input. Never expose long-lived tokens in client-side code in production.

2. **Use the proxy for all GHL requests**  
   Do not call `services.leadconnectorhq.com` from the browser. Call the app’s proxy instead.

3. **Example: fetch pipelines**

```ts
const token = "…"; // from session / env / OAuth when Task 3 is done
const res = await fetch("/api/gh/opportunities/pipelines", {
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
});
const { data, fromCache } = await res.json();
// data = GHL response; fromCache = true if served from cache
```

4. **Example: POST (e.g. create contact)**

```ts
const res = await fetch("/api/gh/contacts/", {
  method: "POST",
  headers: {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ firstName: "Jane", lastName: "Doe", email: "jane@example.com" }),
});
const { data } = await res.json();
```

5. **Query params**  
   Add them to the URL: `/api/gh/contacts/?locationId=abc&limit=10`.

6. **Errors**  
   Check `res.ok`. On 4xx/5xx, parse `await res.json()` for `{ error: string }` and map 429 to “rate limited”, 401 to “re-auth”, 502 to “proxy/upstream error”.

---

## Caching (automatic)

- **Pipelines / opportunities:** path contains `opportunities` or `pipelines` → cache **2 min**.
- **Metrics / dashboard:** path contains `locations` + `summary`/`stats`, or `dashboard`, or `metrics` → cache **5 min**.
- **Other GET:** not cached.
- **POST / PATCH / DELETE:** never cached.

The response includes `fromCache: true` when the body was served from cache. The frontend can use this for “Last updated” or debug info.

---

## Testing

- **Unit tests:** `lib/proxy.test.ts` mocks `fetch` to assert:
  - 429 → retries with backoff and correct headers (Bearer, Version).
  - GET to a cacheable path twice → second response has `fromCache: true` and no extra network call.
  - Valid GET → returns data and `fromCache: false`.

Run: `npm run test` (uses Node `--test` with `--experimental-strip-types`; requires Node 20+). The test file imports `./proxy.ts` so it works when run via `node --test`.

---

## Files

| File | Purpose |
|------|--------|
| `lib/proxy.ts` | `ghlFetch()`, cache, backoff, TTLs, `invalidateCache()` |
| `app/api/gh/[...path]/route.ts` | GET/POST/PATCH/DELETE handler; reads token from headers and forwards to `ghlFetch()` |
| `lib/proxy.test.ts` | Tests for 429 retry, cache TTL, and successful forward |
