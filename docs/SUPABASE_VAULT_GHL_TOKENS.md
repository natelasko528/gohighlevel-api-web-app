# Supabase Vault: GoHighLevel API Token Storage

This document describes how the app uses **Supabase Vault** to store GoHighLevel OAuth tokens securely. Actual token **write** is implemented in **Task 3** (GHL OAuth integration); this doc defines the pattern and readiness.

## Overview

- **Vault** is a Postgres extension in Supabase that encrypts secrets at rest and exposes them via a view.
- GHL **access** and **refresh** tokens must never live in plaintext in application tables.
- The schema already includes `public.gh_accounts.vault_secret_id` to reference the Vault secret that holds tokens for each linked GHL account.

## Schema (Task 2)

- **Extension**: `create extension if not exists vault with schema extensions;` (in `supabase/migrations/20240312100000_initial_schema.sql`).
- **Table**: `public.gh_accounts` has:
  - `user_id`, `gh_account_id`, `gh_account_name`, `connected_at`
  - `vault_secret_id` (UUID, nullable): references the Vault secret that stores this account’s tokens.

## Intended Usage (Task 3)

1. **Creating a secret (after GHL OAuth callback)**  
   In a **secure server context** (e.g. Next.js API route or Supabase Edge Function using the service role), call:
   - `vault.create_secret(secret_value, name?, description?)`  
   Store the returned secret **id** in `gh_accounts.vault_secret_id` for the new row (and associate with the correct `user_id` and `gh_account_id`).
   - The `secret_value` should be a single encrypted payload, e.g. JSON:  
     `{ "access_token": "...", "refresh_token": "...", "expires_at": "..." }`.

2. **Reading tokens (for API proxy / refresh)**  
   Only server-side code with access to the Vault (e.g. service role or a `security definer` function that checks ownership) should:
   - Query `vault.decrypted_secrets` (or use the Vault API) by `vault_secret_id`.
   - Use the decrypted value to call GHL and/or refresh the access token.

3. **Updating a secret (refresh)**  
   When refreshing the access token, use `vault.update_secret(vault_secret_id, new_secret_value, ...)` and keep `gh_accounts.vault_secret_id` unchanged.

## Security

- Restrict access to `vault.secrets` and `vault.decrypted_secrets` so only trusted server-side roles (e.g. `service_role` or a definer function) can read/write.
- Never expose Vault contents or raw tokens to the client or to RLS-bound anon/authenticated roles for direct table access.
- RLS on `gh_accounts` ensures users only see their own rows; token material is only accessed via server-side Vault APIs.

## Env / Config

- No extra env vars are required for Vault itself; it uses the Supabase project’s key management.
- For **Task 3**, ensure `SUPABASE_SERVICE_ROLE_KEY` is available in the environment where you create/update secrets and read decrypted tokens (e.g. API routes or Edge Functions).

## Summary

- **Task 2**: Vault extension enabled; `gh_accounts.vault_secret_id` added; this doc written. **No token write yet.**
- **Task 3**: Implement GHL OAuth callback and token persistence by creating/updating Vault secrets and setting `vault_secret_id` on `gh_accounts`.
