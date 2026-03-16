import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { ConversationsInbox } from "./conversations-inbox";

export default async function ConversationsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims as { sub?: string } | undefined;
  if (!claims?.sub) {
    redirect("/login?next=/conversations");
  }

  return (
    <main className="flex h-[calc(100vh-2rem)] flex-col overflow-hidden rounded-lg border bg-card shadow-sm">
      <ConversationsInbox />
    </main>
  );
}
