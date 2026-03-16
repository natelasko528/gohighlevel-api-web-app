"use client";

import { useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { savePreferences, updateProfile, type PreferencesForm } from "./actions";

type TabId = "profile" | "notifications" | "branding" | "accounts";

type SettingsFormProps = {
  userId: string;
  userEmail: string | null;
  fullName: string | null;
  preferences: PreferencesForm | null;
  accounts: Array< { id: string; gh_account_id: string; gh_account_name: string | null } >;
};

export function SettingsForm({
  userId,
  userEmail,
  fullName,
  preferences,
  accounts,
}: SettingsFormProps) {
  const [tab, setTab] = useState<TabId>("profile");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [theme, setTheme] = useState<PreferencesForm["theme"]>(
    preferences?.theme ?? "auto"
  );
  const [emailDigest, setEmailDigest] = useState(
    preferences?.email_digest ?? true
  );
  const [smsAlerts, setSmsAlerts] = useState(preferences?.sms_alerts ?? false);
  const [logoUrl, setLogoUrl] = useState(preferences?.logo_url ?? "");
  const [accentPrimary, setAccentPrimary] = useState(
    preferences?.accent_primary ?? "#2563eb"
  );
  const [accentSecondary, setAccentSecondary] = useState(
    preferences?.accent_secondary ?? "#64748b"
  );
  const [profileName, setProfileName] = useState(fullName ?? "");

  const { setTheme: setNextTheme } = useTheme();

  async function handleSave() {
    setSaving(true);
    setMessage(null);
    try {
      const prefsResult = await savePreferences(userId, {
        theme,
        email_digest: emailDigest,
        sms_alerts: smsAlerts,
        logo_url: logoUrl || null,
        accent_primary: accentPrimary || null,
        accent_secondary: accentSecondary || null,
      });
      if (!prefsResult.ok) {
        setMessage({ type: "error", text: prefsResult.error ?? "Failed to save preferences" });
        return;
      }
      await updateProfile(userId, { full_name: profileName || undefined });
      setNextTheme(theme === "auto" ? "system" : theme);
      setMessage({ type: "success", text: "Settings saved." });
    } catch (e) {
      setMessage({
        type: "error",
        text: e instanceof Error ? e.message : "Failed to save",
      });
    } finally {
      setSaving(false);
    }
  }

  const tabs: { id: TabId; label: string }[] = [
    { id: "profile", label: "Profile" },
    { id: "notifications", label: "Notifications" },
    { id: "branding", label: "Branding" },
    { id: "accounts", label: "Connected Accounts" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap gap-2 border-b border-border pb-4">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-2 text-sm font-medium rounded-md transition-colors ${
              tab === t.id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:text-foreground hover:bg-muted"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {message && (
        <div
          className={`rounded-md px-4 py-2 text-sm ${
            message.type === "success"
              ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
              : "bg-destructive/10 text-destructive"
          }`}
        >
          {message.text}
        </div>
      )}

      {tab === "profile" && (
        <Card>
          <CardHeader>
            <CardTitle>User Profile</CardTitle>
            <CardDescription>Update your display name. Email is read-only.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                Full Name
              </label>
              <input
                type="text"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                Email Address
              </label>
              <input
                type="email"
                value={userEmail ?? ""}
                readOnly
                disabled
                className="w-full rounded-md border border-input bg-muted px-3 py-2 text-sm text-muted-foreground"
              />
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "notifications" && (
        <Card>
          <CardHeader>
            <CardTitle>Notifications</CardTitle>
            <CardDescription>Email digest and opt-in SMS alerts for urgent events.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm font-medium">Email digest</span>
              <input
                type="checkbox"
                checked={emailDigest}
                onChange={(e) => setEmailDigest(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
            </label>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <span className="text-sm font-medium">SMS alerts (opt-in)</span>
              <input
                type="checkbox"
                checked={smsAlerts}
                onChange={(e) => setSmsAlerts(e.target.checked)}
                className="h-4 w-4 rounded border-input"
              />
            </label>
            <p className="text-xs text-muted-foreground">
              SMS requires Twilio configuration. See .env.example for TWILIO_* variables.
            </p>
          </CardContent>
        </Card>
      )}

      {tab === "branding" && (
        <Card>
          <CardHeader>
            <CardTitle>Branding & Theme</CardTitle>
            <CardDescription>Logo URL and accent colors for your brand.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                Agency Logo URL
              </label>
              <input
                type="url"
                value={logoUrl}
                onChange={(e) => setLogoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-2">
                Theme
              </label>
              <div className="flex gap-2 flex-wrap">
                {(["light", "dark", "auto"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTheme(t)}
                    className={`px-3 py-2 rounded-md text-sm font-medium border ${
                      theme === t
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-input bg-background hover:bg-muted"
                    }`}
                  >
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Primary accent
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={accentPrimary}
                    onChange={(e) => setAccentPrimary(e.target.value)}
                    className="h-10 w-14 rounded border border-input cursor-pointer"
                  />
                  <input
                    type="text"
                    value={accentPrimary}
                    onChange={(e) => setAccentPrimary(e.target.value)}
                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-muted-foreground uppercase tracking-wide mb-1">
                  Secondary accent
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={accentSecondary}
                    onChange={(e) => setAccentSecondary(e.target.value)}
                    className="h-10 w-14 rounded border border-input cursor-pointer"
                  />
                  <input
                    type="text"
                    value={accentSecondary}
                    onChange={(e) => setAccentSecondary(e.target.value)}
                    className="flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {tab === "accounts" && (
        <Card>
          <CardHeader>
            <CardTitle>Connected GoHighLevel Accounts</CardTitle>
            <CardDescription>Manage linked GHL locations. Tokens are stored securely.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {accounts.length === 0 ? (
              <p className="text-sm text-muted-foreground">No accounts connected yet.</p>
            ) : (
              accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex items-center gap-3 p-3 rounded-lg bg-muted/50 border border-border"
                >
                  <div className="w-10 h-10 rounded-md bg-primary/10 text-primary flex items-center justify-center font-bold text-sm">
                    GHL
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium truncate">
                      {acc.gh_account_name || "GoHighLevel Account"}
                    </p>
                    <p className="text-xs text-muted-foreground">ID: {acc.gh_account_id}</p>
                  </div>
                </div>
              ))
            )}
            <Link href="/api/auth/ghl/connect">
              <Button variant="outline" className="w-full border-dashed">
                + Connect New Account
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={saving}>
          {saving ? "Saving…" : "Save Changes"}
        </Button>
      </div>
    </div>
  );
}
