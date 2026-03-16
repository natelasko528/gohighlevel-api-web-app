"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const CHANNELS = [
  { id: "facebook", label: "Facebook", short: "f", color: "bg-blue-100 text-blue-700 border-blue-200 dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800" },
  { id: "instagram", label: "Instagram", short: "i", color: "bg-pink-100 text-pink-700 border-pink-200 dark:bg-pink-900/30 dark:text-pink-300 dark:border-pink-800" },
  { id: "twitter", label: "Twitter", short: "t", color: "bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-900/30 dark:text-sky-300 dark:border-sky-800" },
  { id: "linkedin", label: "LinkedIn", short: "in", color: "bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-900/30 dark:text-blue-400 dark:border-blue-800" },
] as const;

type ViewMode = "month" | "week" | "day";
type ChannelId = (typeof CHANNELS)[number]["id"];

interface MockPost {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  channel: ChannelId;
}

// Mock data for calendar; replace with GHL proxy when token/locationId available
const MOCK_POSTS: MockPost[] = [
  { id: "1", date: "", title: "New Product Launch", channel: "facebook" as ChannelId },
  { id: "2", date: "", title: "Story: Behind Scenes", channel: "instagram" as ChannelId },
  { id: "3", date: "", title: "Weekly Tip #42", channel: "twitter" as ChannelId },
  { id: "4", date: "", title: "Industry Insight", channel: "linkedin" as ChannelId },
].map((p, i) => {
  const d = new Date();
  d.setDate(d.getDate() + 2 + i);
  return { ...p, date: d.toISOString().slice(0, 10) };
});

function getPostsForDate(posts: MockPost[], date: Date): MockPost[] {
  const key = date.toISOString().slice(0, 10);
  return posts.filter((p) => p.date === key);
}

function getChannelStyle(channel: ChannelId): string {
  return CHANNELS.find((c) => c.id === channel)?.color ?? "";
}

export default function SocialPlannerPage() {
  const [viewMode, setViewMode] = useState<ViewMode>("month");
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [channelFilters, setChannelFilters] = useState<Set<ChannelId>>(new Set(CHANNELS.map((c) => c.id)));
  const [postModalOpen, setPostModalOpen] = useState(false);
  const [postContent, setPostContent] = useState("");
  const [scheduleDate, setScheduleDate] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d.toISOString().slice(0, 10);
  });
  const [selectedChannels, setSelectedChannels] = useState<Set<ChannelId>>(new Set(["facebook", "instagram"]));
  const [captionLoading, setCaptionLoading] = useState(false);
  const [captionError, setCaptionError] = useState<string | null>(null);

  const toggleChannelFilter = (id: ChannelId) => {
    setChannelFilters((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const togglePostChannel = (id: ChannelId) => {
    setSelectedChannels((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const suggestCaption = async () => {
    setCaptionLoading(true);
    setCaptionError(null);
    try {
      const res = await fetch("/api/ai/caption", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: postContent || "Engaging social media post for a professional brand",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCaptionError(data?.error ?? "Failed to get suggestion");
        return;
      }
      if (data.caption) setPostContent((c) => (c ? `${c}\n\n${data.caption}` : data.caption));
    } catch (e) {
      setCaptionError(e instanceof Error ? e.message : "Request failed");
    } finally {
      setCaptionLoading(false);
    }
  };

  const goPrev = () => {
    const d = new Date(currentDate);
    if (viewMode === "month") d.setMonth(d.getMonth() - 1);
    else if (viewMode === "week") d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    setCurrentDate(d);
  };

  const goNext = () => {
    const d = new Date(currentDate);
    if (viewMode === "month") d.setMonth(d.getMonth() + 1);
    else if (viewMode === "week") d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    setCurrentDate(d);
  };

  const goToday = () => setCurrentDate(new Date());

  const titleLabel = useMemo(() => {
    if (viewMode === "month") return currentDate.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    if (viewMode === "week") {
      const start = new Date(currentDate);
      start.setDate(start.getDate() - start.getDay());
      const end = new Date(start);
      end.setDate(end.getDate() + 6);
      return `${start.toLocaleDateString("en-US", { month: "short" })} ${start.getDate()} – ${end.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`;
    }
    return currentDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  }, [viewMode, currentDate]);

  const monthGrid = useMemo(() => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const startDay = first.getDay();
    const daysInMonth = last.getDate();
    const prevMonth = new Date(year, month, 0);
    const prevDays = prevMonth.getDate();
    const cells: Date[] = [];
    for (let i = startDay - 1; i >= 0; i--) {
      cells.push(new Date(year, month - 1, prevDays - i));
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(year, month, d));
    }
    const remaining = 42 - cells.length;
    for (let d = 1; d <= remaining; d++) {
      cells.push(new Date(year, month + 1, d));
    }
    return cells;
  }, [currentDate]);

  const weekDays = useMemo(() => {
    const start = new Date(currentDate);
    start.setDate(start.getDate() - start.getDay());
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(start);
      d.setDate(d.getDate() + i);
      return d;
    });
  }, [currentDate]);

  const filteredPosts = useMemo(
    () => MOCK_POSTS.filter((p) => channelFilters.has(p.channel)),
    [channelFilters]
  );

  return (
    <main className="flex flex-col min-h-screen bg-background">
      <header className="h-16 border-b border-border flex items-center justify-between px-6 flex-shrink-0">
        <div className="flex items-center gap-4">
          <h1 className="text-xl font-semibold">Social Planner</h1>
          <div className="flex bg-muted p-1 rounded-md text-sm">
            {(["month", "week", "day"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={cn(
                  "px-3 py-1.5 rounded font-medium capitalize transition-colors",
                  viewMode === mode
                    ? "bg-background shadow-sm text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2 border-r border-border pr-4">
            <span className="text-xs font-medium text-muted-foreground">Filters</span>
            <div className="flex gap-1">
              {CHANNELS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => toggleChannelFilter(c.id)}
                  title={c.label}
                  className={cn(
                    "w-8 h-8 rounded border flex items-center justify-center text-xs font-medium transition-colors",
                    channelFilters.has(c.id)
                      ? c.color + " border-current"
                      : "bg-muted/50 text-muted-foreground border-transparent"
                  )}
                >
                  {c.short}
                </button>
              ))}
            </div>
          </div>
          <Button onClick={() => setPostModalOpen(true)}>+ Create Post</Button>
        </div>
      </header>

      <div className="flex-1 overflow-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-bold">{titleLabel}</h2>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={goPrev}>
              ←
            </Button>
            <Button variant="outline" size="sm" onClick={goToday}>
              Today
            </Button>
            <Button variant="outline" size="sm" onClick={goNext}>
              →
            </Button>
          </div>
        </div>

        {viewMode === "month" && (
          <>
            <div className="grid grid-cols-7 text-center font-medium text-muted-foreground mb-2">
              {WEEKDAYS.map((d) => (
                <div key={d} className="py-2">
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7 border border-border rounded-lg overflow-hidden">
              {monthGrid.map((date, i) => {
                const isCurrentMonth = date.getMonth() === currentDate.getMonth();
                const posts = getPostsForDate(filteredPosts, date);
                return (
                  <div
                    key={i}
                    className={cn(
                      "min-h-[100px] border-b border-r border-border p-2 bg-background",
                      !isCurrentMonth && "text-muted-foreground bg-muted/30"
                    )}
                  >
                    <span className={cn("text-sm", date.getDate() === new Date().getDate() && date.getMonth() === new Date().getMonth() && "font-bold")}>
                      {date.getDate()}
                    </span>
                    <div className="mt-1 space-y-1">
                      {posts.map((p) => (
                        <div
                          key={p.id}
                          className={cn(
                            "text-[10px] px-1.5 py-0.5 rounded border truncate",
                            getChannelStyle(p.channel)
                          )}
                        >
                          {CHANNELS.find((c) => c.id === p.channel)?.short} {p.title}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {viewMode === "week" && (
          <div className="grid grid-cols-7 gap-2">
            {weekDays.map((date) => {
              const posts = getPostsForDate(filteredPosts, date);
              return (
                <div key={date.toISOString()} className="border border-border rounded-lg p-3 min-h-[200px] bg-card">
                  <div className="text-sm font-medium text-muted-foreground mb-2">
                    {date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })}
                  </div>
                  <div className="space-y-1">
                    {posts.map((p) => (
                      <div key={p.id} className={cn("text-xs px-2 py-1 rounded border", getChannelStyle(p.channel))}>
                        {p.title}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {viewMode === "day" && (
          <div className="border border-border rounded-lg p-4 max-w-md">
            <div className="space-y-2">
              {getPostsForDate(filteredPosts, currentDate).map((p) => (
                <div key={p.id} className={cn("p-3 rounded-lg border", getChannelStyle(p.channel))}>
                  <span className="text-xs font-medium">{CHANNELS.find((c) => c.id === p.channel)?.label}</span>
                  <p className="text-sm mt-1">{p.title}</p>
                </div>
              ))}
              {getPostsForDate(filteredPosts, currentDate).length === 0 && (
                <p className="text-sm text-muted-foreground">No posts scheduled for this day.</p>
              )}
            </div>
          </div>
        )}
      </div>

      <Dialog open={postModalOpen} onOpenChange={setPostModalOpen}>
        <DialogContent className="max-w-[600px] max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>New Social Post</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-4 flex-wrap">
              <div className="flex-1 min-w-[200px]">
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-2">
                  Select Channels
                </label>
                <div className="flex gap-2">
                  {CHANNELS.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => togglePostChannel(c.id)}
                      title={c.label}
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-sm font-medium border-2 transition-colors",
                        selectedChannels.has(c.id) ? c.color + " border-current" : "bg-muted text-muted-foreground border-transparent"
                      )}
                    >
                      {c.short}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase mb-2">Schedule</label>
                <input
                  type="date"
                  value={scheduleDate}
                  onChange={(e) => setScheduleDate(e.target.value)}
                  className="w-full border border-input rounded-md px-3 py-2 text-sm bg-background"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between items-center mb-2">
                <label className="block text-xs font-semibold text-muted-foreground uppercase">Post Content</label>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={suggestCaption}
                  disabled={captionLoading}
                >
                  {captionLoading ? "…" : "✨ Suggest Caption"}
                </Button>
              </div>
              {captionError && <p className="text-sm text-destructive mb-1">{captionError}</p>}
              <textarea
                value={postContent}
                onChange={(e) => setPostContent(e.target.value)}
                placeholder="What would you like to share?"
                className="w-full h-32 border border-input rounded-lg p-3 text-sm bg-background resize-y focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="border-2 border-dashed border-border rounded-lg h-28 flex flex-col items-center justify-center text-muted-foreground">
              <span className="text-2xl">🖼️</span>
              <p className="text-sm mt-2">Drag and drop media or click to upload</p>
            </div>
          </div>
          <DialogFooter className="border-t pt-4 bg-muted/30 -mx-6 -mb-6 px-6 py-4 rounded-b-lg">
            <Button variant="outline" onClick={() => setPostModalOpen(false)}>
              Save Draft
            </Button>
            <Button onClick={() => setPostModalOpen(false)}>Schedule Post</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  );
}
