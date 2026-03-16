/**
 * GET /api/auth/ghl/session
 * Returns the current user's GHL access token and locationId for use with /api/gh/*.
 * Requires an authenticated Supabase session.
 */

import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { session },
    error: sessionError,
  } = await supabase.auth.getSession();

  if (sessionError || !session?.user?.id) {
    return NextResponse.json(
      { error: "Unauthorized", message: "Not signed in" },
      { status: 401 }
    );
  }

  const userId = session.user.id;

  const { data: account, error: accountError } = await supabase
    .from("gh_accounts")
    .select("id, gh_account_id")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (accountError || !account) {
    return NextResponse.json(
      { error: "No GHL account", message: "Connect GoHighLevel first" },
      { status: 404 }
    );
  }

  const { data: tokenRow, error: tokenError } = await supabase
    .from("tokens")
    .select("access_token")
    .eq("gh_account", account.id)
    .limit(1)
    .maybeSingle();

  if (tokenError || !tokenRow?.access_token) {
    return NextResponse.json(
      { error: "No GHL token", message: "Reconnect GoHighLevel" },
      { status: 404 }
    );
  }

  return NextResponse.json({
    accessToken: tokenRow.access_token,
    locationId: account.gh_account_id,
  });
}
