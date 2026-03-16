/**
 * GET /api/auth/ghl-token
 * Returns the current user's GHL access token for the first linked account.
 * Used by the dashboard and other client code to call /api/gh/* with Bearer token.
 * Cache and refresh are handled by the proxy and ghl-token-refresh.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSupabaseServerClient } from "@/lib/supabase-server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const server = getSupabaseServerClient();
  const { data: account } = await server
    .from("gh_accounts")
    .select("id, gh_account_id")
    .eq("user_id", user.id)
    .order("connected_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  // If no linked GHL account in Supabase, optionally fall back to a
  // single-tenant Private Integration Token (PIT) from env for dev / internal use.
  if (!account?.id) {
    const pit = process.env.GHL_PIT_TOKEN;
    if (pit) {
      return NextResponse.json({
        token: pit,
        locationId: process.env.GHL_LOCATION_ID || undefined,
      });
    }
    return NextResponse.json(
      { error: "No GoHighLevel account linked" },
      { status: 404 }
    );
  }

  const { data: tokenRow } = await server
    .from("tokens")
    .select("access_token")
    .eq("gh_account", account.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (!tokenRow?.access_token) {
    const pit = process.env.GHL_PIT_TOKEN;
    if (pit) {
      const fallbackLocationId = account.gh_account_id
        ? account.gh_account_id
        : process.env.GHL_LOCATION_ID || undefined;
      return NextResponse.json({
        token: pit,
        locationId: fallbackLocationId,
      });
    }
    return NextResponse.json(
      { error: "No token found for linked account" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    token: tokenRow.access_token,
    locationId: account.gh_account_id ?? undefined,
  });
}
