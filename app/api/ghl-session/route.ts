/**
 * GET /api/ghl-session
 * Returns the current user's GHL access token and locationId for use with /api/gh/* proxy.
 * Requires Supabase auth session. Returns 401 if not logged in or no GHL account linked.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";
import { refreshGhlAccessTokenByAccountId } from "@/lib/ghl-token-refresh";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    const claims = data?.claims as { sub?: string } | undefined;
    const userId = claims?.sub;
    if (!userId) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    const admin = getSupabaseServerClient();
    const { data: account, error: accountErr } = await admin
      .from("gh_accounts")
      .select("id, gh_account_id")
      .eq("user_id", userId)
      .limit(1)
      .maybeSingle();

    if (accountErr || !account) {
      return NextResponse.json(
        { error: "No GoHighLevel account linked. Connect GHL from Settings or dashboard." },
        { status: 404 }
      );
    }

    const { data: tokenRow, error: tokenErr } = await admin
      .from("tokens")
      .select("access_token, expires_at")
      .eq("gh_account", account.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (tokenErr || !tokenRow?.access_token) {
      return NextResponse.json(
        { error: "No GHL token found for this account." },
        { status: 404 }
      );
    }

    const expiresAt = tokenRow.expires_at ? new Date(tokenRow.expires_at).getTime() : 0;
    const oneHour = 60 * 60 * 1000;
    let accessToken = tokenRow.access_token;
    if (expiresAt > 0 && Date.now() + oneHour >= expiresAt) {
      const refreshed = await refreshGhlAccessTokenByAccountId(account.id);
      if (refreshed.ok && refreshed.access_token) {
        accessToken = refreshed.access_token;
      }
    }

    return NextResponse.json({
      accessToken,
      locationId: account.gh_account_id,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Session failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
