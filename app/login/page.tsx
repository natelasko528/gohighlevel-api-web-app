import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { LoginForm } from "./login-form";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (data?.claims) {
    redirect((await searchParams).next ?? "/dashboard");
  }

  const { next, error } = await searchParams;
  return (
    <main className="min-h-screen flex flex-col items-center justify-center p-8 gap-6">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-bold">Sign in</h1>
          <p className="text-muted-foreground text-sm">
            Use Google or GitHub to sign in to GoHighLevel Management.
          </p>
        </div>
        <LoginForm redirectTo={next ?? "/dashboard"} />
        {error && (
          <p className="text-sm text-destructive text-center">
            Sign-in failed. Please try again.
          </p>
        )}
      </div>
    </main>
  );
}
