import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/app-shell";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims as { sub?: string; email?: string } | undefined;
  if (!user?.sub) {
    redirect("/login?next=/dashboard");
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", user.sub)
    .single();

  return (
    <AppShell
      user={{ email: user.email, sub: user.sub }}
      profile={profile ? { full_name: profile.full_name, role: profile.role } : null}
    >
      {children}
    </AppShell>
  );
}
