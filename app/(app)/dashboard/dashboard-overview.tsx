"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  getGhlToken,
  fetchViaProxy,
  DASHBOARD_POLL_INTERVAL_MS,
} from "@/lib/dashboard-api";

/** Mock metrics when GHL is not connected or as fallback. */
const MOCK_METRICS = {
  totalRevenue: { value: "$12,450.00", trend: "+12.5%", trendUp: true },
  engagement: { value: "8.4k", trend: "+4.2%", trendUp: true },
  newLeads: { value: "142", trend: "-2.1%", trendUp: false },
  convRate: { value: "3.2%", trend: "Stable", trendUp: null },
};

/** Mock upcoming posts. */
const MOCK_UPCOMING_POSTS = [
  {
    platform: "Facebook",
    platformShort: "FB",
    content: "New product launch...",
    scheduled: "Today, 4:00 PM",
    status: "Pending",
  },
  {
    platform: "Instagram",
    platformShort: "IG",
    content: "Behind the scenes...",
    scheduled: "Tomorrow, 10:00 AM",
    status: "Pending",
  },
];

/** Mock active automations. */
const MOCK_AUTOMATIONS = [
  { name: "Lead Nurture Flow", activeContacts: 24 },
  { name: "Review Request", activeContacts: 8 },
];

/** Mock open opportunities. */
const MOCK_OPPORTUNITIES = [
  { name: "John Smith", title: "Website Redesign Project", value: "$2,500", stage: "Proposal Sent", stageColor: "amber" },
  { name: "Sarah Connor", title: "SEO Monthly Retainer", value: "$1,200", stage: "Negotiation", stageColor: "green" },
  { name: "Mike Tyson", title: "Full Suite Marketing", value: "$5,000", stage: "New Lead", stageColor: "slate" },
];

interface PipelinesResponse {
  pipelines?: Array<{ id?: string; name?: string }>;
}

interface OpportunitiesResponse {
  opportunities?: Array<{
    name?: string;
    pipelineId?: string;
    stageId?: string;
    monetaryValue?: number;
    status?: string;
  }>;
}

function MetricCardSkeleton() {
  return (
    <Card>
      <CardHeader className="pb-2">
        <Skeleton className="h-3 w-24" />
        <Skeleton className="h-7 w-28 mt-2" />
        <Skeleton className="h-3 w-20 mt-1" />
      </CardHeader>
    </Card>
  );
}

function DashboardError({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <Card className="border-destructive/50">
      <CardHeader>
        <CardTitle className="text-destructive">Something went wrong</CardTitle>
        <CardDescription>{message}</CardDescription>
        {onRetry && (
          <Button variant="outline" size="sm" onClick={onRetry} className="mt-2 w-fit">
            Try again
          </Button>
        )}
      </CardHeader>
    </Card>
  );
}

export function DashboardOverview() {
  const [token, setToken] = useState<string | null>(null);
  const [locationId, setLocationId] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pipelines, setPipelines] = useState<PipelinesResponse | null>(null);
  const [opportunities, setOpportunities] = useState<OpportunitiesResponse | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadDashboardData = useCallback(
    async (authToken: string, locId?: string) => {
      setError(null);
      try {
        const [pipelinesRes, opportunitiesRes] = await Promise.allSettled([
          fetchViaProxy<PipelinesResponse>("opportunities/pipelines", authToken).then(
            (r) => r.data
          ),
          locId
            ? fetchViaProxy<OpportunitiesResponse>(
                `opportunities/search?locationId=${encodeURIComponent(locId)}`,
                authToken
              ).then((r) => r.data)
            : Promise.resolve(null),
        ]);

        if (pipelinesRes.status === "fulfilled" && pipelinesRes.value)
          setPipelines(pipelinesRes.value as PipelinesResponse);
        if (opportunitiesRes.status === "fulfilled" && opportunitiesRes.value)
          setOpportunities(opportunitiesRes.value as OpportunitiesResponse);

        setLastUpdated(new Date());
      } catch (e) {
        setError(e instanceof Error ? e.message : "Failed to load dashboard data");
      } finally {
        setLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    let mounted = true;
    let pollTimer: ReturnType<typeof setTimeout>;

    (async () => {
      const res = await getGhlToken();
      if (!mounted) return;
      if (!res?.token) {
        setLoading(false);
        setError(null);
        return;
      }
      setToken(res.token);
      setLocationId(res.locationId);
      await loadDashboardData(res.token, res.locationId);
      if (!mounted) return;
      pollTimer = setInterval(async () => {
        const next = await getGhlToken();
        if (next?.token && mounted)
          loadDashboardData(next.token, next.locationId);
      }, DASHBOARD_POLL_INTERVAL_MS);
    })();

    return () => {
      mounted = false;
      if (pollTimer) clearInterval(pollTimer);
    };
  }, [loadDashboardData]);

  const handleRetry = () => {
    setLoading(true);
    setError(null);
    getGhlToken().then((res) => {
      if (res?.token) {
        setToken(res.token);
        setLocationId(res.locationId);
        loadDashboardData(res.token, res.locationId);
      } else setLoading(false);
    });
  };

  const metrics = MOCK_METRICS;
  const hasGhl = !!token;

  return (
    <div className="space-y-6">
      {lastUpdated && (
        <p className="text-xs text-muted-foreground">
          Last updated: {lastUpdated.toLocaleTimeString()}
          {hasGhl && " · Data cached for 5 min"}
        </p>
      )}

      {error && (
        <DashboardError message={error} onRetry={handleRetry} />
      )}

      {/* Summary metrics grid — responsive: 1 col mobile, 2 tablet, 4 desktop */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {loading && !hasGhl ? (
          Array.from({ length: 4 }).map((_, i) => <MetricCardSkeleton key={i} />)
        ) : (
          <>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="uppercase text-xs font-medium">
                  Total Revenue
                </CardDescription>
                <CardTitle className="text-xl">{metrics.totalRevenue.value}</CardTitle>
                <p
                  className={`text-xs font-medium mt-1 ${
                    metrics.totalRevenue.trendUp === true
                      ? "text-green-600 dark:text-green-400"
                      : metrics.totalRevenue.trendUp === false
                        ? "text-red-600 dark:text-red-400"
                        : "text-muted-foreground"
                  }`}
                >
                  {metrics.totalRevenue.trend}
                  {metrics.totalRevenue.trendUp !== null && " vs last month"}
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="uppercase text-xs font-medium">
                  Engagement
                </CardDescription>
                <CardTitle className="text-xl">{metrics.engagement.value}</CardTitle>
                <p className="text-xs text-green-600 dark:text-green-400 font-medium mt-1">
                  {metrics.engagement.trend} vs last month
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="uppercase text-xs font-medium">
                  New Leads
                </CardDescription>
                <CardTitle className="text-xl">{metrics.newLeads.value}</CardTitle>
                <p className="text-xs text-red-600 dark:text-red-400 font-medium mt-1">
                  {metrics.newLeads.trend} vs last month
                </p>
              </CardHeader>
            </Card>
            <Card>
              <CardHeader className="pb-2">
                <CardDescription className="uppercase text-xs font-medium">
                  Conv. Rate
                </CardDescription>
                <CardTitle className="text-xl">{metrics.convRate.value}</CardTitle>
                <p className="text-xs text-muted-foreground font-medium mt-1">
                  {metrics.convRate.trend}
                </p>
              </CardHeader>
            </Card>
          </>
        )}
      </div>

      {/* Two-column layout: left (posts + automations), right (opportunities) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Upcoming Social Posts */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold text-foreground">Upcoming Social Posts</h2>
              <Button variant="link" className="text-xs p-0 h-auto" asChild>
                <Link href="/social">View Details</Link>
              </Button>
            </div>
            <Card>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-muted/50 border-b">
                      <tr className="text-muted-foreground">
                        <th className="p-3 font-medium">Platform</th>
                        <th className="p-3 font-medium">Content</th>
                        <th className="p-3 font-medium hidden sm:table-cell">Scheduled</th>
                        <th className="p-3 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {loading ? (
                        Array.from({ length: 2 }).map((_, i) => (
                          <tr key={i}>
                            <td className="p-3"><Skeleton className="h-4 w-20" /></td>
                            <td className="p-3"><Skeleton className="h-4 w-32" /></td>
                            <td className="p-3 hidden sm:table-cell"><Skeleton className="h-4 w-24" /></td>
                            <td className="p-3"><Skeleton className="h-4 w-16" /></td>
                          </tr>
                        ))
                      ) : (
                        MOCK_UPCOMING_POSTS.map((post, i) => (
                          <tr key={i} className="hover:bg-muted/30">
                            <td className="p-3 flex items-center gap-2">
                              <span
                                className={`w-5 h-5 rounded flex items-center justify-center text-[10px] font-bold ${
                                  post.platformShort === "FB"
                                    ? "bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-300"
                                    : "bg-pink-100 text-pink-600 dark:bg-pink-900/50 dark:text-pink-300"
                                }`}
                              >
                                {post.platformShort}
                              </span>
                              {post.platform}
                            </td>
                            <td className="p-3 truncate max-w-[150px]">{post.content}</td>
                            <td className="p-3 hidden sm:table-cell">{post.scheduled}</td>
                            <td className="p-3">
                              <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-primary/10 text-primary">
                                {post.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Active Automations */}
          <div>
            <div className="flex justify-between items-center mb-3">
              <h2 className="font-semibold text-foreground">Active Automations</h2>
              <Button variant="link" className="text-xs p-0 h-auto" asChild>
                <Link href="/workflows">View Details</Link>
              </Button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {loading ? (
                Array.from({ length: 2 }).map((_, i) => (
                  <Card key={i}>
                    <CardContent className="py-4">
                      <Skeleton className="h-4 w-32 mb-2" />
                      <Skeleton className="h-3 w-24" />
                    </CardContent>
                  </Card>
                ))
              ) : (
                MOCK_AUTOMATIONS.map((a, i) => (
                  <Card key={i}>
                    <CardContent className="py-4 flex justify-between items-center">
                      <div>
                        <p className="text-sm font-medium">{a.name}</p>
                        <p className="text-[10px] text-muted-foreground">
                          {a.activeContacts} active contacts
                        </p>
                      </div>
                      <div className="w-8 h-4 bg-primary rounded-full relative">
                        <span className="absolute right-1 top-1 w-2 h-2 bg-background rounded-full" />
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}
            </div>
            <div className="flex justify-between items-center mb-3 mt-6">
              <h2 className="font-semibold text-foreground">Conversations</h2>
              <Button variant="link" className="text-xs p-0 h-auto" asChild>
                <Link href="/conversations">View Details</Link>
              </Button>
            </div>
            <Card>
              <CardContent className="py-4">
                <p className="text-sm text-muted-foreground">
                  Unified inbox for SMS, email, and chat. Open a thread to reply or summarize.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Open Opportunities */}
        <div>
          <div className="flex justify-between items-center mb-3">
            <h2 className="font-semibold text-foreground">Open Opportunities</h2>
            <Button variant="link" className="text-xs p-0 h-auto" asChild>
              <Link href="/opportunities">View Details</Link>
            </Button>
          </div>
          <div className="space-y-3">
            {loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Card key={i}>
                  <CardContent className="p-4">
                    <Skeleton className="h-3 w-24 mb-2" />
                    <Skeleton className="h-3 w-32 mb-2" />
                    <Skeleton className="h-4 w-20" />
                  </CardContent>
                </Card>
              ))
            ) : (
              (opportunities?.opportunities?.length
                ? opportunities.opportunities.slice(0, 5).map((opp, i) => (
                    <Card key={i} className="border-l-4 border-l-primary">
                      <CardContent className="p-4">
                        <div className="flex justify-between mb-1">
                          <span className="text-xs font-bold">{opp.name ?? "—"}</span>
                          <span className="text-xs font-semibold">
                            {opp.monetaryValue != null ? `$${opp.monetaryValue}` : "—"}
                          </span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mb-2">{opp.status ?? "—"}</p>
                        <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-muted">
                          {opp.status ?? "Open"}
                        </span>
                      </CardContent>
                    </Card>
                  ))
                : MOCK_OPPORTUNITIES.map((opp, i) => (
                    <Card
                      key={i}
                      className={`border-l-4 ${
                        opp.stageColor === "amber"
                          ? "border-l-amber-500"
                          : opp.stageColor === "green"
                            ? "border-l-green-500"
                            : "border-l-muted-foreground/50"
                      }`}
                    >
                      <CardContent className="p-4">
                        <div className="flex justify-between mb-1">
                          <span className="text-xs font-bold">{opp.name}</span>
                          <span className="text-xs font-semibold">{opp.value}</span>
                        </div>
                        <p className="text-[10px] text-muted-foreground mb-2">{opp.title}</p>
                        <div className="flex justify-between items-center">
                          <span
                            className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                              opp.stageColor === "amber"
                                ? "bg-amber-100 text-amber-700 dark:bg-amber-900/50 dark:text-amber-300"
                                : opp.stageColor === "green"
                                  ? "bg-green-100 text-green-700 dark:bg-green-900/50 dark:text-green-300"
                                  : "bg-muted text-muted-foreground"
                            }`}
                          >
                            {opp.stage}
                          </span>
                        </div>
                      </CardContent>
                    </Card>
                  ))
              )
            )}
          </div>
        </div>
      </div>

      {!hasGhl && !loading && (
        <Card className="bg-muted/30">
          <CardHeader>
            <CardTitle className="text-base">Connect GoHighLevel</CardTitle>
            <CardDescription>
              Connect your GoHighLevel account to see live pipeline and location data here.
              Metrics above are placeholders until you connect.
            </CardDescription>
            <Button asChild className="w-fit mt-2">
              <Link href="/connect">Connect account</Link>
            </Button>
          </CardHeader>
        </Card>
      )}
    </div>
  );
}
