"use client";

import * as React from "react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import type { GHLOpportunity, GHLContact } from "./types";
import { cn } from "@/lib/utils";

interface DealDetailDrawerProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal: GHLOpportunity | null;
  contact: GHLContact | null;
  onViewConversation?: (contactId: string) => void;
  onSaveNotes?: (opportunityId: string, note: string) => Promise<void>;
}

function formatCurrency(value: number | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function initials(name: string | undefined): string {
  if (!name?.trim()) return "?";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return name.slice(0, 2).toUpperCase();
}

export function DealDetailDrawer({
  open,
  onOpenChange,
  deal,
  contact,
  onViewConversation,
  onSaveNotes,
}: DealDetailDrawerProps) {
  const [notes, setNotes] = React.useState(deal?.note ?? "");
  const [saving, setSaving] = React.useState(false);

  React.useEffect(() => {
    setNotes(deal?.note ?? "");
  }, [deal?.id, deal?.note]);

  const handleSave = async () => {
    if (!deal?.id || !onSaveNotes) return;
    setSaving(true);
    try {
      await onSaveNotes(deal.id, notes);
    } finally {
      setSaving(false);
    }
  };

  const contactName =
    contact?.name ??
    ([contact?.firstName, contact?.lastName].filter(Boolean).join(" ") || "—");
  const contactEmail = contact?.email ?? "—";

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col sm:max-w-md overflow-y-auto"
      >
        <SheetHeader>
          <SheetTitle>Deal Details</SheetTitle>
        </SheetHeader>
        <div className="flex flex-1 flex-col gap-6 py-4">
          {deal ? (
            <>
              <section className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Deal Name
                </label>
                <p className="text-sm font-semibold">{deal.name}</p>
              </section>
              <section className="space-y-1">
                <label className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Value
                </label>
                <p
                  className={cn(
                    "text-lg font-bold",
                    deal.monetaryValue != null && "text-primary"
                  )}
                >
                  {formatCurrency(deal.monetaryValue)}
                </p>
              </section>
              <section className="space-y-4">
                <label className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Contact
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground text-sm font-medium">
                    {initials(contactName)}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{contactName}</p>
                    <p className="text-xs text-muted-foreground">
                      {contactEmail}
                    </p>
                  </div>
                </div>
                {deal.contactId && onViewConversation && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full"
                    size="sm"
                    onClick={() => onViewConversation(deal.contactId!)}
                  >
                    View Conversation
                  </Button>
                )}
              </section>
              <section className="space-y-2 flex-1 flex flex-col min-h-0">
                <label className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  Notes
                </label>
                <textarea
                  className="min-h-24 w-full rounded-md border border-input bg-muted/50 px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  placeholder="Add a note..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={4}
                />
                {onSaveNotes && (
                  <Button
                    type="button"
                    className="w-full"
                    onClick={handleSave}
                    disabled={saving}
                  >
                    {saving ? "Saving…" : "Save Changes"}
                  </Button>
                )}
              </section>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">
              Select a deal to view details.
            </p>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
