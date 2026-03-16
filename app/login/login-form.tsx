"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";

type Provider = "google" | "github";

export function LoginForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState<Provider | null>(null);

  async function signInWith(provider: Provider) {
    setLoading(provider);
    try {
      const supabase = createClient();
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(redirectTo)}`,
        },
      });
      if (error) {
        router.push(`/login?error=${encodeURIComponent(error.message)}`);
        return;
      }
      if (data?.url) {
        window.location.href = data.url;
        return;
      }
      router.push(`/login?error=no_oauth_url`);
    } finally {
      setLoading(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={!!loading}
        onClick={() => signInWith("google")}
      >
        {loading === "google" ? "Redirecting…" : "Continue with Google"}
      </Button>
      <Button
        type="button"
        variant="outline"
        className="w-full"
        disabled={!!loading}
        onClick={() => signInWith("github")}
      >
        {loading === "github" ? "Redirecting…" : "Continue with GitHub"}
      </Button>
    </div>
  );
}
