"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";

export type PreferencesForm = {
  theme: "light" | "dark" | "auto";
  email_digest: boolean;
  sms_alerts: boolean;
  logo_url: string | null;
  accent_primary: string | null;
  accent_secondary: string | null;
};

export async function savePreferences(userId: string, form: PreferencesForm) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("preferences")
    .upsert(
      {
        user_id: userId,
        theme: form.theme,
        email_digest: form.email_digest,
        sms_alerts: form.sms_alerts,
        logo_url: form.logo_url || null,
        accent_primary: form.accent_primary || null,
        accent_secondary: form.accent_secondary || null,
      },
      { onConflict: "user_id" }
    );

  if (error) {
    return { ok: false, error: error.message };
  }
  revalidatePath("/settings");
  return { ok: true };
}

export async function updateProfile(
  userId: string,
  data: { full_name?: string }
) {
  const supabase = await createClient();
  const { error } = await supabase
    .from("profiles")
    .update({ full_name: data.full_name ?? null })
    .eq("id", userId);

  if (error) {
    return { ok: false, error: error.message };
  }
  revalidatePath("/settings");
  return { ok: true };
}
