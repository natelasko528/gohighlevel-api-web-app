"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

const POLL_INTERVAL_MS = 30_000;

type ConversationListItem = {
  id: string;
  contactId: string;
  locationId: string;
  lastMessageBody?: string;
  lastMessageType?: string;
  lastMessageDirection?: string;
  lastMessageDate?: string;
  unreadCount?: number;
  contact?: { name?: string; email?: string; phone?: string };
};

type ConversationDetail = {
  conversation?: {
    id: string;
    contactId: string;
    locationId: string;
    lastMessageBody?: string;
    lastMessageType?: string;
    lastMessageDirection?: string;
    dateAdded?: string;
    dateUpdated?: string;
    messages?: Array<{
      id?: string;
      body?: string;
      direction?: string;
      messageType?: string;
      dateAdded?: string;
    }>;
  };
  contact?: { name?: string; firstName?: string; lastName?: string; email?: string; phone?: string };
};

type FilterType = "all" | "unread" | "sms" | "email";

function formatTime(dateStr: string | undefined): string {
  if (!dateStr) return "";
  const d = new Date(dateStr);
  const now = new Date();
  const diff = now.getTime() - d.getTime();
  if (diff < 24 * 60 * 60 * 1000) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  if (diff < 7 * 24 * 60 * 60 * 1000) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function messageTypeLabel(type: string | undefined): string {
  if (!type) return "Message";
  const t = String(type).toUpperCase();
  if (t.includes("SMS")) return "SMS";
  if (t.includes("EMAIL")) return "Email";
  if (t.includes("WHATSAPP")) return "WhatsApp";
  return type;
}

export function ConversationsInbox() {
  const [session, setSession] = useState<{ accessToken: string; locationId: string } | null>(null);
  const [sessionError, setSessionError] = useState<string | null>(null);
  const [conversations, setConversations] = useState<ConversationListItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<ConversationDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<FilterType>("all");
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState("");
  const [summary, setSummary] = useState<string | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);
  const [listLoading, setListLoading] = useState(true);

  const fetchSession = useCallback(async () => {
    try {
      const res = await fetch("/api/ghl-session");
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        setSessionError(j?.error || "Failed to load GHL session");
        setSession(null);
        return;
      }
      const data = await res.json();
      setSession({ accessToken: data.accessToken, locationId: data.locationId });
      setSessionError(null);
    } catch {
      setSessionError("Could not reach session API");
      setSession(null);
    }
  }, []);

  const fetchConversations = useCallback(async () => {
    if (!session?.accessToken || !session?.locationId) return;
    setListLoading(true);
    try {
      const params = new URLSearchParams({
        locationId: session.locationId,
        limit: "50",
        sort: "desc",
      });
      if (filter === "unread") params.set("status", "unread");
      if (filter === "sms") params.set("lastMessageType", "TYPE_SMS");
      if (filter === "email") params.set("lastMessageType", "TYPE_EMAIL");
      const res = await fetch(`/api/gh/conversations/search?${params}`, {
        headers: {
          Authorization: `Bearer ${session.accessToken}`,
          "Content-Type": "application/json",
        },
      });
      if (!res.ok) {
        setConversations([]);
        return;
      }
      const { data } = await res.json();
      const list = Array.isArray(data?.conversations) ? data.conversations : [];
      setConversations(list);
    } catch {
      setConversations([]);
    } finally {
      setListLoading(false);
    }
  }, [session?.accessToken, session?.locationId, filter]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  useEffect(() => {
    if (!session) return;
    fetchConversations();
    const t = setInterval(fetchConversations, POLL_INTERVAL_MS);
    return () => clearInterval(t);
  }, [session, fetchConversations]);

  const fetchDetail = useCallback(
    async (id: string, contactId: string | undefined) => {
      if (!session?.accessToken) return;
      setDetailLoading(true);
      setDetail(null);
      try {
        const [convRes, contactRes] = await Promise.all([
          fetch(`/api/gh/conversations/${id}`, {
            headers: {
              Authorization: `Bearer ${session.accessToken}`,
              "Content-Type": "application/json",
            },
          }),
          contactId
            ? fetch(`/api/gh/contacts/${contactId}`, {
                headers: {
                  Authorization: `Bearer ${session.accessToken}`,
                  "Content-Type": "application/json",
                },
              }).catch(() => null)
            : Promise.resolve(null),
        ]);
        let conversation: ConversationDetail["conversation"] = undefined;
        let contact: ConversationDetail["contact"] = undefined;
        if (convRes.ok) {
          const convJson = await convRes.json();
          const raw = convJson?.data ?? convJson;
          conversation = raw?.conversation ?? raw;
        }
        if (contactRes?.ok) {
          const contactJson = await contactRes.json();
          const raw = contactJson?.data ?? contactJson;
          const c = raw?.contact ?? raw;
          if (c) {
            contact = {
              name: c.name ?? [c.firstName, c.lastName].filter(Boolean).join(" "),
              firstName: c.firstName,
              lastName: c.lastName,
              email: c.email,
              phone: c.phone,
            };
          }
        }
        setDetail({ conversation, contact });
      } catch {
        setDetail(null);
      } finally {
        setDetailLoading(false);
      }
    },
    [session?.accessToken]
  );

  useEffect(() => {
    if (selectedId) {
      const contactId = conversations.find((c) => c.id === selectedId)?.contactId;
      fetchDetail(selectedId, contactId);
    }
  }, [selectedId, conversations, fetchDetail]);

  const filteredList = useMemo(() => {
    let list = conversations;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(
        (c) =>
          (c.contact as { name?: string })?.name?.toLowerCase().includes(q) ||
          c.lastMessageBody?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [conversations, search]);

  const threadMessages = useMemo(() => {
    const conv = detail?.conversation;
    const msgs = conv?.messages;
    if (Array.isArray(msgs) && msgs.length > 0) {
      return msgs.map((m) => ({
        role: (m.direction === "inbound" ? "inbound" : "outbound") as "inbound" | "outbound",
        body: m.body ?? "",
        date: m.dateAdded,
      }));
    }
    if (conv?.lastMessageBody) {
      return [
        {
          role: (conv.lastMessageDirection === "inbound" ? "inbound" : "outbound") as "inbound" | "outbound",
          body: conv.lastMessageBody,
          date: conv.dateUpdated,
        },
      ];
    }
    return [];
  }, [detail?.conversation]);

  const handleSummarize = useCallback(async () => {
    setSummaryLoading(true);
    setSummary(null);
    try {
      const res = await fetch("/api/ai/summarize-thread", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: threadMessages }),
      });
      const data = await res.json().catch(() => ({}));
      setSummary(data.summary ?? data.error ?? "No summary available.");
      setSummaryModalOpen(true);
    } catch {
      setSummary("Summarization request failed.");
      setSummaryModalOpen(true);
    } finally {
      setSummaryLoading(false);
    }
  }, [threadMessages]);

  const addTag = () => {
    const t = tagInput.trim();
    if (t && !tags.includes(t)) setTags((prev) => [...prev, t]);
    setTagInput("");
  };

  const removeTag = (tag: string) => setTags((prev) => prev.filter((x) => x !== tag));

  const contactDisplayName =
    (detail?.contact?.name ??
      [detail?.contact?.firstName, detail?.contact?.lastName].filter(Boolean).join(" ")) ||
    "Contact";

  if (sessionError) {
    return (
      <div className="flex flex-1 items-center justify-center p-8">
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-6 text-center dark:border-amber-800 dark:bg-amber-950/30">
          <h2 className="font-semibold text-amber-800 dark:text-amber-200">Conversations unavailable</h2>
          <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">{sessionError}</p>
          <p className="mt-2 text-xs text-muted-foreground">
            Connect GoHighLevel from the dashboard or settings to use the inbox.
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="flex h-full min-h-0">
        {/* Left: Inbox list */}
        <div className="flex w-80 shrink-0 flex-col border-r border-border">
          <div className="border-b border-border p-4">
            <h1 className="mb-4 text-xl font-bold text-foreground">Conversations</h1>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" aria-hidden>
                🔍
              </span>
              <input
                type="text"
                placeholder="Search threads..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full rounded-md border border-input bg-muted/50 py-2 pl-9 pr-4 text-sm outline-none focus:ring-2 focus:ring-ring"
              />
            </div>
            <div className="mt-4 flex gap-2 overflow-x-auto pb-2">
              {(["all", "unread", "sms", "email"] as const).map((f) => (
                <Button
                  key={f}
                  variant={filter === f ? "secondary" : "ghost"}
                  size="sm"
                  className="shrink-0 rounded-full capitalize"
                  onClick={() => setFilter(f)}
                >
                  {f}
                </Button>
              ))}
            </div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {listLoading && conversations.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">Loading…</div>
            ) : filteredList.length === 0 ? (
              <div className="p-4 text-center text-sm text-muted-foreground">No conversations</div>
            ) : (
              filteredList.map((c) => {
                const contactName = (c.contact as { name?: string })?.name ?? "Contact";
                const initials = contactName
                  .split(/\s+/)
                  .map((s) => s[0])
                  .join("")
                  .slice(0, 2)
                  .toUpperCase();
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedId(c.id)}
                    className={cn(
                      "flex w-full items-center gap-3 border-b border-border p-4 text-left transition-colors hover:bg-muted/50",
                      selectedId === c.id && "bg-muted/80"
                    )}
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 font-semibold text-primary">
                      {initials || "?"}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-semibold text-sm">{contactName}</span>
                        <span className="shrink-0 text-[10px] text-muted-foreground">
                          {formatTime(c.lastMessageDate)}
                        </span>
                      </div>
                      <div className="flex items-center gap-1 text-muted-foreground text-xs">
                        <span className="shrink-0">{messageTypeLabel(c.lastMessageType)}</span>
                        <span className="truncate">{c.lastMessageBody || "—"}</span>
                      </div>
                    </div>
                    {Number(c.unreadCount) > 0 && (
                      <span className="h-5 min-w-[20px] rounded-full bg-primary px-1.5 text-center text-xs font-medium text-primary-foreground">
                        {c.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Thread view */}
        <div className="flex min-w-0 flex-1 flex-col bg-muted/20">
          {!selectedId ? (
            <div className="flex flex-1 items-center justify-center text-muted-foreground">
              Select a conversation
            </div>
          ) : (
            <>
              <header className="flex h-16 shrink-0 items-center justify-between border-b border-border bg-background px-6 shadow-sm">
                <div className="flex items-center gap-4">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary/10 font-bold text-sm text-primary">
                    {contactDisplayName
                      .split(/\s+/)
                      .map((s) => s[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase() || "?"}
                  </div>
                  <div>
                    <h2 className="text-sm font-bold leading-none text-foreground">
                      {contactDisplayName}
                    </h2>
                    <span className="text-[10px] text-green-600 dark:text-green-400">Online</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-2"
                    onClick={handleSummarize}
                    disabled={summaryLoading || threadMessages.length === 0}
                  >
                    {summaryLoading ? "…" : "✨"} Summarize Thread
                  </Button>
                  <div className="h-6 w-px bg-border" />
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      placeholder="Add tag"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && addTag()}
                      className="w-24 rounded border border-input bg-background px-2 py-1 text-xs"
                    />
                    <Button variant="ghost" size="sm" onClick={addTag}>
                      + Tag
                    </Button>
                  </div>
                </div>
              </header>

              <div className="flex-1 overflow-y-auto p-6">
                {detailLoading ? (
                  <div className="flex justify-center py-8 text-sm text-muted-foreground">Loading thread…</div>
                ) : (
                  <div className="space-y-6">
                    {threadMessages.length === 0 && (
                      <p className="text-center text-sm text-muted-foreground">No messages in this thread.</p>
                    )}
                    {threadMessages.map((m, i) => (
                      <div
                        key={i}
                        className={cn(
                          "flex max-w-[80%] gap-3",
                          m.role === "outbound" ? "ml-auto flex-row-reverse" : ""
                        )}
                      >
                        <div
                          className={cn(
                            "rounded-lg px-3 py-2 text-sm shadow-sm",
                            m.role === "inbound"
                              ? "rounded-bl-sm bg-muted text-foreground"
                              : "rounded-br-sm bg-primary text-primary-foreground"
                          )}
                        >
                          {m.body}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {tags.length > 0 && (
                <div className="flex flex-wrap gap-1 border-t border-border bg-muted/30 px-6 py-2">
                  {tags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 rounded border border-primary/30 bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() => removeTag(tag)}
                        className="hover:opacity-80"
                        aria-label={`Remove ${tag}`}
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      <Dialog open={summaryModalOpen} onOpenChange={setSummaryModalOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Thread summary</DialogTitle>
          </DialogHeader>
          <p className="whitespace-pre-wrap text-sm text-muted-foreground">{summary ?? "—"}</p>
        </DialogContent>
      </Dialog>
    </>
  );
}
