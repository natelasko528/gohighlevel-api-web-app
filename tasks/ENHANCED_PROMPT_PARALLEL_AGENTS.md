# Enhanced Prompt: Parallel Sub-Agent Team for Task Execution

## Step 1 — Analysis of Original Prompt

| Aspect | Finding |
|--------|--------|
| **User intent** | Create a team of parallel sub-agents that execute all project tasks at the same time (or in parallel waves). |
| **Explicit constraints** | Use parallel execution; cover “all tasks.” |
| **Implicit constraints** | Cursor MCP allows up to 4 concurrent agents; some tasks have logical dependencies (e.g., Dashboard/Social/Inbox need API proxy and auth). |
| **Desired outcome** | All tasks from `tasks.json` (IDs 2–10) implemented with minimal conflict and verifiable results. |
| **Ambiguities** | Whether “simultaneously” means strictly all-at-once vs. dependency-aware waves; how to handle shared files (e.g. `app/layout.tsx`, env) when multiple agents edit. |

---

## Step 2 — Project Context (Concise)

- **Project**: GoHighLevel Management Web App — Next.js 15 (App Router), TypeScript, Tailwind, shadcn/UI, Supabase, Vercel.
- **Location**: `gohighlevel-api-web-app-for-streamlined-management/`.
- **Tasks**: `tasks.json` — Task 1 done; Tasks 2–10 pending (2–4: auth/OAuth/proxy; 5–9: Dashboard, Social, Opportunities, Conversations, Workflows; 10: Settings/CI/CD).
- **Docs**: PRD, tech stack, app flow, backend structure, security, wireframes in project root and `wireframes/`.
- **Concurrency limit**: Max 4 sub-agents in parallel per Cursor MCP.

---

## Step 3 — Expanded Requirements

1. **Agent assignment**
   - Each sub-agent receives exactly one task from `tasks.json` (by id and title).
   - Agent prompt must include: task id, title, description, details, testStrategy, and path to project root.

2. **Dependency-aware parallelism**
   - **Wave 1 (parallel, 3 agents):** Task 2 (Supabase Auth + schema), Task 3 (GHL OAuth), Task 4 (API proxy + rate limiting). No ordering between these.
   - **Wave 2 (parallel, 4 agents):** Task 5 (Dashboard), Task 6 (Social Planner), Task 7 (Opportunities Kanban), Task 8 (Conversations Inbox), Task 9 (Workflows). Run after Wave 1 so auth and proxy exist.
   - **Wave 3 (1 agent):** Task 10 (Settings, Notifications, CI/CD). Run after Wave 2.

3. **Scope and boundaries**
   - Each agent works only in scope of its task (and referenced docs). Avoid editing the same file when possible (e.g., Task 2: Supabase + schema; Task 3: OAuth routes + Vault; Task 4: `lib/proxy.ts` + API routes).
   - Shared touchpoints: `app/layout.tsx`, env, global styles. Prefer one agent owning layout changes (e.g. Task 2 for auth UI), others extending.

4. **Deliverables per task**
   - Code and config changes under the project root.
   - No markdown reports required unless the task’s testStrategy asks for it.
   - Success = task’s testStrategy criteria met (or clearly documented blockers).

5. **Verification**
   - After all waves: `npm run build` succeeds; no broken imports or type errors.
   - Each task’s testStrategy is used as the acceptance criteria for that agent.

---

## Step 4 — Execution Plan

### Wave 1 — Foundation (3 agents in parallel)

| Agent | Task ID | Title | Focus |
|-------|---------|--------|--------|
| A1 | 2 | Configure Supabase Auth and Database Schema | Supabase OAuth, DB tables, RLS, Vault setup |
| A2 | 3 | Implement GoHighLevel OAuth Integration | Next.js OAuth callback routes, token exchange, PKCE, refresh utility, Vault storage |
| A3 | 4 | Develop Core API Proxy and Rate Limiting Layer | `lib/proxy.ts`, GHL headers, 429 backoff, Supabase caching, TTLs |

**Success:** Auth/signup works; GHL connect flow stores tokens in Vault; proxy returns cached data and handles 429 with backoff.

### Wave 2 — Features (4 agents, then 1)

| Agent | Task ID | Title | Focus |
|-------|---------|--------|--------|
| A4 | 5 | Build Dashboard Overview Module | Grid layout, summary cards, mini-charts, loading states, 5-min cache |
| A5 | 6 | Implement Social Planner and AI Captions | Calendar (month/week/day), post editor modal, channels, GPT-4 caption Edge Function |
| A6 | 7 | Develop Opportunities Kanban Pipeline | dnd-kit, pipeline stages, deal drawer, sync to GHL |
| A7 | 8 | Build Conversations Unified Inbox and AI Summaries | Split-pane inbox, 30s polling, search/filter/tags, GPT-4 summarize |
| A8 | 9 | Implement Workflows and Automations Module | Workflow list, on/off toggles, search/filter, AI optimize button |

**Success:** Each module loads without error; Dashboard and Inbox use proxy; Social/Opportunities/Workflows match wireframes and testStrategy.

### Wave 3 — Finalization (1 agent)

| Agent | Task ID | Title | Focus |
|-------|---------|--------|--------|
| A9 | 10 | Configure Settings, Notifications, and CI/CD | Settings page, Twilio/email, GitHub Actions + Playwright, Vercel deploy |

**Success:** Settings UI works; Playwright runs in CI; deploy succeeds.

### Verification (after all waves)

1. Run `npm run build` in project root — must pass.
2. Run `npm run lint` — no blocking errors.
3. For each task, confirm its testStrategy is satisfied or document why not.

---

## Success Criteria (Summary)

- [ ] Wave 1: Tasks 2, 3, 4 implemented; auth, OAuth, and proxy testable.
- [ ] Wave 2: Tasks 5, 6, 7, 8, 9 implemented; dashboard and all four modules functional.
- [ ] Wave 3: Task 10 implemented; settings and CI/CD in place.
- [ ] Full build and lint pass; no regressions from parallel edits.

---

## Example Agent Prompt (Task 2)

```text
You are a sub-agent for the GoHighLevel Management Web App. Execute only Task 2 from tasks.json.

Project root: [absolute path]/gohighlevel-api-web-app-for-streamlined-management

Task 2 — Configure Supabase Auth and Database Schema
- Implement Supabase OAuth for user signups.
- Create database tables for user profiles, preferences, and caching metadata.
- Configure Row Level Security (RLS) policies for roles: Admin, Editor, Viewer.
- Initialize Supabase Vault for secure storage of GoHighLevel API tokens.

Use project docs: project_requirements_document.mdc, tech_stack_document.mdc, backend_structure_document.mdc, security_guideline_document.mdc.

TestStrategy: Integration tests for registration, login, role assignment, and RLS-compliant data access. Confirm Vault is ready for token storage.

Return a short summary of what was implemented and any blockers. Do not duplicate work from Task 3 or Task 4 (OAuth flow and proxy).
```

Use the same structure for Tasks 3–10, substituting the relevant task id, title, details, and testStrategy.
