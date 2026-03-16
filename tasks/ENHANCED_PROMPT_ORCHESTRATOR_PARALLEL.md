# Enhanced Prompt: Orchestrator + Parallel Sub-Agent Execution

## Step 1 — Analyze Original Prompt

| Aspect | Finding |
|--------|--------|
| **User intent** | Run remaining tasks (5–10) in parallel where possible; use sub-agents; orchestrator agent coordinates. |
| **Explicit constraints** | Prefer parallel execution; fall back to sequential when dependencies require it. |
| **Implicit constraints** | Max 4 concurrent sub-agents (Cursor MCP); Tasks 5–9 are independent modules; Task 10 touches app-wide settings/CI. |
| **Desired outcome** | All pending tasks completed with minimal conflict; orchestrator tracks status and merges. |
| **Ambiguities** | None material—dependency graph is clear. |

---

## Step 2 — Context Summary

- **Project:** GoHighLevel Management Web App. Root: `gohighlevel-api-web-app-for-streamlined-management/`.
- **Stack:** Next.js 15 (App Router), TypeScript, Tailwind, shadcn/UI, Supabase, GHL OAuth, proxy at `/api/gh/[...path]`.
- **Done:** Tasks 1–4 (scaffold, Supabase Auth, GHL OAuth, API proxy). Existing: `app/login`, `app/dashboard`, `app/auth/callback`, `app/api/auth/ghl/*`, `app/api/gh/[...path]`, `lib/proxy.ts`.
- **Remaining:** Tasks 5 (Dashboard), 6 (Social Planner), 7 (Opportunities Kanban), 8 (Conversations Inbox), 9 (Workflows), 10 (Settings + CI/CD).

---

## Step 3 — Expanded Requirements

1. **Orchestrator:** One agent (this session) spawns sub-agents, assigns one task per sub-agent, and does not implement tasks itself.
2. **Parallelization:** Tasks 5–8 have no dependency on each other → run in parallel (Wave 1, 4 agents). Tasks 9 and 10 have no dependency on each other and can run after or in parallel → Wave 2 (2 agents).
3. **Scoping per agent:** Each sub-agent implements only its task; use existing `lib/proxy`, auth, and app structure; add routes/components under `app/dashboard`, `app/social`, `app/opportunities`, `app/conversations`, `app/workflows`, `app/settings` (or equivalent) to reduce file conflicts.
4. **Success:** Each task’s testStrategy is the acceptance criteria; after both waves, `npm run build` passes.

---

## Step 4 — Execution Plan

| Wave | Tasks | Agents | Rationale |
|------|--------|--------|-----------|
| **1** | 5, 6, 7, 8 | 4 parallel | Dashboard, Social Planner, Opportunities, Conversations are independent. |
| **2** | 9, 10 | 2 parallel | Workflows and Settings/CI/CD are independent of each other. |

**Orchestrator actions:** Spawn Wave 1 → wait for results → update tasks.json → Spawn Wave 2 → wait for results → update tasks.json → run build verification.

---

## Success Criteria

- [ ] Tasks 5–10 marked completed in tasks.json.
- [ ] No broken imports or type errors; `npm run build` succeeds.
- [ ] Each module (dashboard, social, opportunities, conversations, workflows, settings) is present and wired.
