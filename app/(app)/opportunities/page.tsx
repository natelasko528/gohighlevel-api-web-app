"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { PipelineKanban } from "./pipeline-kanban";
import { DealDetailDrawer } from "./deal-detail-drawer";
import type {
  GHLPipeline,
  GHLOpportunity,
  GHLContact,
} from "./types";
import { Button } from "@/components/ui/button";
import { Search } from "lucide-react";

const API_BASE = "/api/gh";

async function fetchWithAuth(
  path: string,
  token: string,
  options?: RequestInit
): Promise<{ data: unknown; fromCache?: boolean }> {
  const res = await fetch(path, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as { error?: string }).error ?? "Request failed");
  }
  return res.json();
}

export default function OpportunitiesPage() {
  const router = useRouter();
  const [session, setSession] = React.useState<{
    accessToken: string;
    locationId: string;
  } | null>(null);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  const [pipelines, setPipelines] = React.useState<GHLPipeline[]>([]);
  const [pipeline, setPipeline] = React.useState<GHLPipeline | null>(null);
  const [opportunities, setOpportunities] = React.useState<GHLOpportunity[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [selectedDeal, setSelectedDeal] = React.useState<GHLOpportunity | null>(
    null
  );
  const [contact, setContact] = React.useState<GHLContact | null>(null);
  const [searchQuery, setSearchQuery] = React.useState("");

  // Ensure user is signed in and get GHL session
  React.useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { session: authSession },
      } = await supabase.auth.getSession();
      if (!authSession?.user) {
        router.replace("/login?next=/opportunities");
        return;
      }

      const res = await fetch("/api/auth/ghl/session");
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setSessionError(
          (body as { message?: string }).message ?? "Failed to load GHL session"
        );
        setLoading(false);
        return;
      }
      const body = (await res.json()) as {
        accessToken: string;
        locationId: string;
      };
      setSession({ accessToken: body.accessToken, locationId: body.locationId });
    })();
  }, [router]);

  // Fetch pipelines when session is ready
  React.useEffect(() => {
    if (!session) return;

    (async () => {
      try {
        const params = new URLSearchParams({ locationId: session.locationId });
        const { data } = await fetchWithAuth(
          `${API_BASE}/opportunities/pipelines?${params}`,
          session.accessToken
        );
        const raw = data as { pipelines?: GHLPipeline[] } | GHLPipeline[];
        const list = Array.isArray(raw)
          ? raw
          : (raw.pipelines ?? []);
        const normalized = list.map((p) => ({
          ...p,
          stages: p.stages ?? (p as { pipelineStages?: GHLPipeline["stages"] }).pipelineStages ?? [],
        }));
        setPipelines(normalized);
        setPipeline((prev) => (prev ?? normalized[0] ?? null));
      } catch (e) {
        setSessionError(e instanceof Error ? e.message : "Failed to load pipelines");
      } finally {
        setLoading(false);
      }
    })();
  }, [session?.accessToken, session?.locationId]);

  // Fetch opportunities when pipeline is selected
  React.useEffect(() => {
    if (!session || !pipeline?.id) return;

    (async () => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          locationId: session.locationId,
          pipelineId: pipeline.id,
          limit: "100",
        });
        const { data } = await fetchWithAuth(
          `${API_BASE}/opportunities/search?${params}`,
          session.accessToken
        );
        const raw = data as { opportunities?: GHLOpportunity[] } | GHLOpportunity[];
        const list = Array.isArray(raw)
          ? raw
          : (raw.opportunities ?? []);
        setOpportunities(list);
      } catch {
        setOpportunities([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [session, pipeline?.id]);

  // Fetch contact when a deal is selected for the drawer
  React.useEffect(() => {
    if (!session || !selectedDeal?.contactId) {
      setContact(null);
      return;
    }

    (async () => {
      try {
        const { data } = await fetchWithAuth(
          `${API_BASE}/contacts/${selectedDeal.contactId}`,
          session.accessToken
        );
        setContact((data as { contact?: GHLContact })?.contact ?? (data as GHLContact) ?? null);
      } catch {
        setContact(null);
      }
    })();
  }, [session, selectedDeal?.contactId]);

  const handleDealClick = (deal: GHLOpportunity) => {
    setSelectedDeal(deal);
    setDrawerOpen(true);
  };

  const handleStageChange = async (opportunityId: string, newStageId: string) => {
    if (!session) return;

    const res = await fetch(
      `${API_BASE}/opportunities/${opportunityId}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ stageId: newStageId }),
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error ?? "Update failed");
    }
  };

  const handleSaveNotes = async (opportunityId: string, note: string) => {
    if (!session) return;

    const res = await fetch(
      `${API_BASE}/opportunities/${opportunityId}`,
      {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ note }),
      }
    );
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error ?? "Save failed");
    }
  };

  const filteredOpportunities = React.useMemo(() => {
    if (!searchQuery.trim()) return opportunities;
    const q = searchQuery.toLowerCase();
    return opportunities.filter(
      (d) =>
        d.name?.toLowerCase().includes(q) ||
        (d as { contactName?: string }).contactName?.toLowerCase().includes(q)
    );
  }, [opportunities, searchQuery]);

  if (sessionError) {
    return (
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-4xl rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">{sessionError}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Connect GoHighLevel from the dashboard to use the pipeline.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b bg-background px-6">
        <div>
          <h1 className="text-xl font-bold">Opportunities</h1>
          <p className="text-xs text-muted-foreground">
            {pipeline?.name ?? "Pipeline"}
          </p>
        </div>
        <div className="flex items-center gap-4">
          {pipelines.length > 1 && (
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              value={pipeline?.id ?? ""}
              onChange={(e) => {
                const p = pipelines.find((x) => x.id === e.target.value);
                if (p) setPipeline(p);
              }}
            >
              {pipelines.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          )}
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search deals..."
              className="h-9 w-48 rounded-md border border-input bg-background pl-8 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <Button size="sm">+ New Deal</Button>
        </div>
      </header>
      <div className="flex-1 overflow-auto p-6">
        <PipelineKanban
          pipeline={pipeline}
          opportunities={filteredOpportunities}
          loading={loading && opportunities.length === 0}
          accessToken={session?.accessToken ?? null}
          onDealClick={handleDealClick}
          onStageChange={session ? handleStageChange : undefined}
        />
      </div>
      <DealDetailDrawer
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        deal={selectedDeal}
        contact={contact}
        onViewConversation={(contactId) => {
          router.push(`/conversations?contactId=${contactId}`);
        }}
        onSaveNotes={session ? handleSaveNotes : undefined}
      />
    </main>
  );
}
