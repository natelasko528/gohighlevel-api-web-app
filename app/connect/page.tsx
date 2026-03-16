import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";

export default async function ConnectPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims as { sub?: string } | undefined;
  if (!user?.sub) {
    redirect("/login?next=/connect");
  }

  const { error } = await searchParams;

  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-6 bg-background">
      <div className="w-full max-w-md space-y-6 text-center">
        <h1 className="text-2xl font-bold text-foreground">
          Connect your GoHighLevel account
        </h1>
        <p className="text-muted-foreground">
          Link your GoHighLevel account to access social planning, pipelines,
          conversations, and automations in one place.
        </p>
        {error && (
          <div className="rounded-md border border-destructive/50 bg-destructive/10 p-4 text-sm text-destructive">
            {error === "access_denied"
              ? "You declined access. You can try again when you’re ready."
              : `Connection failed: ${error}. Please try again.`}
          </div>
        )}
        <div className="flex flex-col gap-3">
          <Button asChild size="lg" className="w-full">
            <a href="/api/auth/ghl/connect">Connect GoHighLevel account</a>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/dashboard">Skip for now</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}
