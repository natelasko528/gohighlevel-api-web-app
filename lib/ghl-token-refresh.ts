/**
 * Background utility to refresh GoHighLevel access tokens before 24h expiration.
 * Call from a cron job, Edge Function, or before making GHL API requests.
 * Access tokens expire in 24 hours; refresh tokens are valid 1 year.
 */

import { refreshGhlTokens } from "./ghl-oauth";
import { getSupabaseServerClient } from "./supabase-server";

/** Refresh if expires_at is within this many ms (default: 1 hour before expiry). */
const REFRESH_BEFORE_MS = 60 * 60 * 1000;

export interface RefreshResult {
  ok: boolean;
  gh_account_id: string;
  access_token?: string;
  expires_at?: string;
  error?: string;
}

/**
 * Refresh the access token for a given gh_account (by Supabase gh_accounts.id).
 * Updates the tokens row in place. Call this for each connected account that is near expiry.
 */
export async function refreshGhlAccessTokenByAccountId(ghAccountId: string): Promise<RefreshResult> {
  const clientId = process.env.GHL_CLIENT_ID;
  const clientSecret = process.env.GHL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return { ok: false, gh_account_id: ghAccountId, error: "GHL OAuth not configured" };
  }

  const supabase = getSupabaseServerClient();
  const { data: tokenRow, error: fetchErr } = await supabase
    .from("tokens")
    .select("id, refresh_token, expires_at")
    .eq("gh_account", ghAccountId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (fetchErr || !tokenRow?.refresh_token) {
    return { ok: false, gh_account_id: ghAccountId, error: fetchErr?.message ?? "No token row found" };
  }

  const expiresAt = tokenRow.expires_at ? new Date(tokenRow.expires_at).getTime() : 0;
  if (expiresAt > 0 && Date.now() + REFRESH_BEFORE_MS < expiresAt) {
    return { ok: true, gh_account_id: ghAccountId };
  }

  let tokens;
  try {
    tokens = await refreshGhlTokens({ refreshToken: tokenRow.refresh_token, clientId, clientSecret });
  } catch (e) {
    return {
      ok: false,
      gh_account_id: ghAccountId,
      error: e instanceof Error ? e.message : "refresh_failed",
    };
  }

  const newExpiresAt = new Date(Date.now() + tokens.expires_in * 1000).toISOString();
  const { error: updateErr } = await supabase
    .from("tokens")
    .update({
      access_token: tokens.access_token,
      refresh_token: tokens.refresh_token,
      expires_at: newExpiresAt,
    })
    .eq("id", tokenRow.id);

  if (updateErr) {
    return { ok: false, gh_account_id: ghAccountId, error: updateErr.message };
  }

  return {
    ok: true,
    gh_account_id: ghAccountId,
    access_token: tokens.access_token,
    expires_at: newExpiresAt,
  };
}

/**
 * Refresh all tokens that are within REFRESH_BEFORE_MS of expiry (or already expired).
 * Use from a cron or scheduled job.
 */
export async function refreshAllGhlTokensNearExpiry(): Promise<RefreshResult[]> {
  const supabase = getSupabaseServerClient();
  const cutoff = new Date(Date.now() + REFRESH_BEFORE_MS).toISOString();

  const { data: rows, error } = await supabase
    .from("tokens")
    .select("gh_account")
    .lt("expires_at", cutoff);

  if (error || !rows?.length) return [];

  const results: RefreshResult[] = [];
  for (const row of rows) {
    const r = await refreshGhlAccessTokenByAccountId(row.gh_account);
    results.push(r);
  }
  return results;
}
