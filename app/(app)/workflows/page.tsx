"use client";

import * as React from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Search, Sparkles } from "lucide-react";
const API_BASE = "/api/gh";

/** GHL workflow list item (GET /workflows/?locationId=...) */
export interface GHLWorkflow {
  id: string;
  name: string;
  status?: string;
  version?: number;
  createdAt?: string;
  updatedAt?: string;
  locationId?: string;
}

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

function formatRelativeTime(iso: string | undefined): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    const now = Date.now();
    const diff = now - d.getTime();
    if (diff < 60_000) return "Just now";
    if (diff < 3600_000) return `${Math.floor(diff / 60_000)} mins ago`;
    if (diff < 86400_000) return `${Math.floor(diff / 3600_000)} hours ago`;
    if (diff < 604800_000) return `${Math.floor(diff / 86400_000)} days ago`;
    return d.toLocaleDateString();
  } catch {
    return "—";
  }
}

export default function WorkflowsPage() {
  const router = useRouter();
  const [session, setSession] = React.useState<{
    accessToken: string;
    locationId: string;
  } | null>(null);
  const [sessionError, setSessionError] = React.useState<string | null>(null);
  const [workflows, setWorkflows] = React.useState<GHLWorkflow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "draft">("all");
  const [togglingId, setTogglingId] = React.useState<string | null>(null);
  const [optimizeOpen, setOptimizeOpen] = React.useState(false);
  const [optimizeLoading, setOptimizeLoading] = React.useState(false);
  const [suggestions, setSuggestions] = React.useState<string[]>([]);
  const [optimizeError, setOptimizeError] = React.useState<string | null>(null);

  // Auth and session
  React.useEffect(() => {
    (async () => {
      const supabase = createClient();
      const {
        data: { session: authSession },
      } = await supabase.auth.getSession();
      if (!authSession?.user) {
        router.replace("/login?next=/workflows");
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

  // Fetch workflows
  React.useEffect(() => {
    if (!session) return;

    (async () => {
      try {
        const params = new URLSearchParams({ locationId: session.locationId });
        const { data } = await fetchWithAuth(
          `${API_BASE}/workflows/?${params}`,
          session.accessToken
        );
        const raw = data as { workflows?: GHLWorkflow[] } | GHLWorkflow[];
        const list = Array.isArray(raw)
          ? raw
          : (raw?.workflows ?? []);
        setWorkflows(Array.isArray(list) ? list : []);
      } catch (e) {
        setSessionError(e instanceof Error ? e.message : "Failed to load workflows");
        setWorkflows([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [session?.accessToken, session?.locationId]);

  // Client-side search and filter
  const filteredWorkflows = React.useMemo(() => {
    let list = workflows;
    if (statusFilter === "active") {
      list = list.filter((w) => (w.status ?? "").toLowerCase() === "published");
    } else if (statusFilter === "draft") {
      list = list.filter((w) => (w.status ?? "").toLowerCase() === "draft");
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (w) =>
          w.name?.toLowerCase().includes(q) ||
          (w.id ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [workflows, searchQuery, statusFilter]);

  const handleToggle = async (workflow: GHLWorkflow) => {
    if (!session) return;
    const currentStatus = (workflow.status ?? "").toLowerCase();
    const isActive = currentStatus === "published";
    const newStatus = isActive ? "draft" : "published";
    setTogglingId(workflow.id);

    const prevWorkflows = [...workflows];
    setWorkflows((prev) =>
      prev.map((w) =>
        w.id === workflow.id ? { ...w, status: newStatus } : w
      )
    );

    try {
      const res = await fetch(`${API_BASE}/workflows/${workflow.id}`, {
        method: "PATCH",
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ status: newStatus }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        const msg = (err as { error?: string }).error ?? "Update failed";
        setWorkflows(prevWorkflows);
        setSessionError(msg);
        return;
      }
      setSessionError(null);
      try {
        const params = new URLSearchParams({ locationId: session.locationId });
        const { data } = await fetchWithAuth(
          `${API_BASE}/workflows/?${params}`,
          session.accessToken
        );
        const raw = data as { workflows?: GHLWorkflow[] } | GHLWorkflow[];
        const list = Array.isArray(raw) ? raw : (raw?.workflows ?? []);
        setWorkflows(Array.isArray(list) ? list : []);
      } catch {
        // Keep optimistic state if refetch fails
      }
    } catch (e) {
      setWorkflows(prevWorkflows);
      setSessionError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setTogglingId(null);
    }
  };

  const handleRecommendOptimizations = async () => {
    setOptimizeLoading(true);
    setOptimizeError(null);
    setSuggestions([]);
    setOptimizeOpen(true);

    try {
      const steps = workflows.slice(0, 10).map((w) => ({
        type: "workflow",
        name: w.name,
      }));
      const res = await fetch("/api/ai/workflow-optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          workflowName: "All workflows",
          steps,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        suggestions?: string[];
        error?: string;
        stub?: boolean;
      };
      if (!res.ok) {
        setOptimizeError(data?.error ?? "Request failed");
        setSuggestions(data?.suggestions ?? []);
        return;
      }
      setSuggestions(data?.suggestions ?? []);
    } catch (e) {
      setOptimizeError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setOptimizeLoading(false);
    }
  };

  if (sessionError && !session) {
    return (
      <main className="min-h-screen p-6">
        <div className="mx-auto max-w-4xl rounded-lg border border-dashed p-8 text-center">
          <p className="text-muted-foreground">{sessionError}</p>
          <p className="mt-2 text-sm text-muted-foreground">
            Connect GoHighLevel from the dashboard to manage workflows.
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen flex flex-col bg-background">
      <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center justify-between border-b bg-background px-6">
        <h1 className="text-xl font-bold">Workflows & Automations</h1>
        <div className="flex items-center gap-4">
          <Button
            variant="secondary"
            size="sm"
            className="gap-1.5 bg-gradient-to-r from-violet-600 to-purple-600 text-white hover:from-violet-700 hover:to-purple-700"
            onClick={handleRecommendOptimizations}
            disabled={optimizeLoading}
          >
            <Sparkles className="h-4 w-4" />
            Recommend Optimizations
          </Button>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              placeholder="Search workflows..."
              className="h-9 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <span>Filter:</span>
            <select
              className="h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as "all" | "active" | "draft")
              }
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="draft">Drafts</option>
            </select>
          </div>
        </div>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Workflows</CardTitle>
            <CardDescription>
              {filteredWorkflows.length} workflow{filteredWorkflows.length !== 1 ? "s" : ""} shown
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {loading && workflows.length === 0 ? (
              <div className="space-y-3 p-6">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : filteredWorkflows.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted-foreground">
                No workflows match your search or filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b bg-muted/50 text-xs font-medium uppercase text-muted-foreground">
                    <tr>
                      <th className="p-4 pl-6">Workflow Name</th>
                      <th className="p-4">Status</th>
                      <th className="p-4">Last Updated</th>
                      <th className="p-4">Enable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {filteredWorkflows.map((wf) => {
                      const isActive =
                        (wf.status ?? "").toLowerCase() === "published";
                      const busy = togglingId === wf.id;
                      return (
                        <tr
                          key={wf.id}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <td className="p-4 pl-6 font-medium">
                            {wf.name || "Unnamed workflow"}
                          </td>
                          <td className="p-4 text-muted-foreground">
                            {wf.status ?? "—"}
                          </td>
                          <td className="p-4 text-muted-foreground">
                            {formatRelativeTime(wf.updatedAt ?? wf.createdAt)}
                          </td>
                          <td className="p-4">
                            <label className="relative inline-flex cursor-pointer items-center">
                              <input
                                type="checkbox"
                                role="switch"
                                checked={isActive}
                                disabled={busy}
                                className="peer sr-only"
                                onChange={() => handleToggle(wf)}
                              />
                              <div className="h-6 w-11 rounded-full bg-muted after:absolute after:left-0.5 after:top-0.5 after:h-5 after:w-5 after:rounded-full after:border after:border-muted-foreground/20 after:bg-background after:transition-all after:content-[''] peer-checked:bg-emerald-600 peer-checked:after:translate-x-5 peer-focus:ring-2 peer-focus:ring-ring peer-focus:ring-offset-2 peer-disabled:cursor-not-allowed peer-disabled:opacity-50" />
                            </label>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>

        {sessionError && session && (
          <p className="mt-4 text-sm text-destructive">{sessionError}</p>
        )}
      </div>

      <Dialog open={optimizeOpen} onOpenChange={setOptimizeOpen}>
        <DialogContent showClose>
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-violet-500" />
              AI Optimization Suggestions
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            {optimizeLoading && (
              <div className="flex gap-2">
                <Skeleton className="h-4 w-4 rounded" />
                <Skeleton className="h-4 flex-1" />
              </div>
            )}
            {optimizeError && (
              <p className="text-sm text-destructive">{optimizeError}</p>
            )}
            {!optimizeLoading && suggestions.length > 0 && (
              <ul className="list-inside list-disc space-y-2 text-sm text-muted-foreground">
                {suggestions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            )}
            {!optimizeLoading && suggestions.length === 0 && !optimizeError && (
              <p className="text-sm text-muted-foreground">
                No suggestions yet. Run &quot;Recommend Optimizations&quot; to analyze your workflows.
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </main>
  );
}
