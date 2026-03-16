import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { SettingsForm } from "./settings-form";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims as { sub?: string; email?: string } | undefined;
  if (!user?.sub) {
    redirect("/login?next=/settings");
  }

  const [{ data: profile }, { data: prefs }, { data: accounts }] = await Promise.all([
    supabase.from("profiles").select("full_name").eq("id", user.sub).single(),
    supabase.from("preferences").select("*").eq("user_id", user.sub).maybeSingle(),
    supabase.from("gh_accounts").select("id, gh_account_id, gh_account_name").eq("user_id", user.sub),
  ]);

  const preferences = prefs
    ? {
        theme: (prefs.theme as "light" | "dark" | "auto") || "auto",
        email_digest: prefs.email_digest ?? true,
        sms_alerts: prefs.sms_alerts ?? false,
        logo_url: prefs.logo_url ?? null,
        accent_primary: prefs.accent_primary ?? null,
        accent_secondary: prefs.accent_secondary ?? null,
      }
    : null;

  const accountsList = accounts ?? [];

  return (
    <main className="min-h-screen p-4 sm:p-6 lg:p-8">
      <div className="max-w-3xl mx-auto space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground">
              ← Dashboard
            </Link>
            <h1 className="text-2xl font-bold text-foreground">Settings</h1>
          </div>
        </header>

        <SettingsForm
          userId={user.sub}
          userEmail={user.email ?? null}
          fullName={profile?.full_name ?? null}
          preferences={preferences}
          accounts={accountsList}
        />
      </div>
    </main>
  );
}
