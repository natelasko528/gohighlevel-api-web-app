"use client";

import * as React from "react";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import type { GHLOpportunity, GHLPipeline, GHLPipelineStage } from "./types";
import { cn } from "@/lib/utils";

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

function relativeTime(date: string | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);
  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;
  return d.toLocaleDateString();
}

interface DealCardProps {
  deal: GHLOpportunity;
  isDragOverlay?: boolean;
  onClick?: () => void;
}

function DealCard({ deal, isDragOverlay, onClick }: DealCardProps) {
  const contactName = (deal as { contactName?: string }).contactName;
  const updatedAt = (deal as { dateAdded?: string }).dateAdded ?? (deal as { updatedAt?: string }).updatedAt;

  return (
    <Card
      className={cn(
        "cursor-grab rounded-md border bg-card p-3 shadow-sm transition-colors active:cursor-grabbing hover:border-primary/50",
        isDragOverlay && "cursor-grabbing shadow-lg"
      )}
      onClick={!isDragOverlay ? onClick : undefined}
    >
      <CardContent className="p-0">
        <div className="text-sm font-semibold">{deal.name}</div>
        <div className="mt-1 text-xs text-muted-foreground">
          {formatCurrency(deal.monetaryValue)}
          {contactName && ` • ${contactName}`}
        </div>
        <div className="mt-3 flex items-center justify-between">
          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-[10px] font-bold text-primary">
            {initials(contactName ?? deal.name)}
          </div>
          {updatedAt && (
            <span className="text-[10px] text-muted-foreground">
              {relativeTime(updatedAt)}
            </span>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

interface DraggableDealCardProps {
  deal: GHLOpportunity;
  onClick?: () => void;
}

function DraggableDealCard({ deal, onClick }: DraggableDealCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    isDragging,
  } = useDraggable({
    id: deal.id,
    data: { deal, stageId: deal.stageId },
  });

  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...listeners}
      {...attributes}
      className={isDragging ? "opacity-50" : undefined}
    >
      <DealCard deal={deal} onClick={onClick} isDragOverlay={false} />
    </div>
  );
}

interface KanbanColumnProps {
  stage: GHLPipelineStage;
  deals: GHLOpportunity[];
  onDealClick: (deal: GHLOpportunity) => void;
}

function KanbanColumn({ stage, deals, onDealClick }: KanbanColumnProps) {
  const { setNodeRef, isOver } = useDroppable({ id: stage.id });

  return (
    <div
      ref={setNodeRef}
      className={cn(
        "min-w-[280px] max-w-[280px] flex flex-col rounded-lg border bg-muted/40",
        isOver && "ring-2 ring-primary/30"
      )}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <span className="font-semibold text-muted-foreground">{stage.name}</span>
        <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
          {deals.length}
        </span>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto px-2 pb-3">
        {deals.map((deal) => (
          <DraggableDealCard
            key={deal.id}
            deal={deal}
            onClick={() => onDealClick(deal)}
          />
        ))}
        {deals.length === 0 && isOver && (
          <div className="rounded-md border-2 border-dashed border-muted-foreground/30 py-6 text-center text-xs text-muted-foreground">
            Drop here
          </div>
        )}
      </div>
    </div>
  );
}

export interface PipelineKanbanProps {
  pipeline: GHLPipeline | null;
  opportunities: GHLOpportunity[];
  loading: boolean;
  accessToken: string | null;
  onDealClick: (deal: GHLOpportunity) => void;
  onStageChange?: (opportunityId: string, newStageId: string) => Promise<void>;
}

export function PipelineKanban({
  pipeline,
  opportunities,
  loading,
  accessToken,
  onDealClick,
  onStageChange,
}: PipelineKanbanProps) {
  const [activeId, setActiveId] = React.useState<string | null>(null);
  const [optimisticDeals, setOptimisticDeals] = React.useState<GHLOpportunity[]>(opportunities);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 8 },
    })
  );

  React.useEffect(() => {
    setOptimisticDeals(opportunities);
  }, [opportunities]);

  const stages = React.useMemo(
    () => pipeline?.stages ?? [],
    [pipeline?.stages]
  );
  const dealsByStage = React.useMemo(() => {
    const map = new Map<string, GHLOpportunity[]>();
    for (const stage of stages) {
      map.set(stage.id, []);
    }
    for (const deal of optimisticDeals) {
      const stageId = deal.stageId ?? "unknown";
      if (!map.has(stageId)) {
        map.set(stageId, []);
      }
      map.get(stageId)!.push(deal);
    }
    return map;
  }, [stages, optimisticDeals]);

  const handleDragStart = (event: DragStartEvent) => {
    setActiveId(event.active.id as string);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over || !onStageChange || !accessToken) return;

    const newStageId = over.id as string;
    const isStage = stages.some((s) => s.id === newStageId);
    if (!isStage) return;

    const deal = optimisticDeals.find((d) => d.id === active.id);
    if (!deal || deal.stageId === newStageId) return;

    const previousDeals = [...optimisticDeals];
    setOptimisticDeals((prev) =>
      prev.map((d) =>
        d.id === deal.id ? { ...d, stageId: newStageId } : d
      )
    );

    try {
      await onStageChange(deal.id, newStageId);
    } catch {
      setOptimisticDeals(previousDeals);
    }
  };

  const activeDeal = activeId
    ? optimisticDeals.find((d) => d.id === activeId)
    : null;

  if (loading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4">
        {[1, 2, 3].map((i) => (
          <div
            key={i}
            className="min-w-[280px] max-w-[280px] rounded-lg border bg-muted/40 p-4"
          >
            <Skeleton className="mb-3 h-5 w-24" />
            <Skeleton className="mb-2 h-20 w-full" />
            <Skeleton className="mb-2 h-20 w-full" />
            <Skeleton className="h-20 w-full" />
          </div>
        ))}
      </div>
    );
  }

  if (!pipeline) {
    return (
      <div className="rounded-lg border border-dashed p-8 text-center text-muted-foreground">
        No pipeline selected. Connect GoHighLevel and ensure you have a pipeline with stages.
      </div>
    );
  }

  return (
    <DndContext
      sensors={sensors}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="flex gap-4 overflow-x-auto pb-4">
        {stages.map((stage) => (
          <KanbanColumn
            key={stage.id}
            stage={stage}
            deals={dealsByStage.get(stage.id) ?? []}
            onDealClick={onDealClick}
          />
        ))}
      </div>
      <DragOverlay>
        {activeDeal ? (
          <div className="w-[260px]">
            <DealCard deal={activeDeal} isDragOverlay />
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
