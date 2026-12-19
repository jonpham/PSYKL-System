# Project and Feature Status

> Updated by the active session at the start of each work block. Reflects the live state of the project — see [`AGENTS.md`](../AGENTS.md) for terminology (Initiative / Spec / Task / Step / Feature).

**Active initiative:** N/A — `online-offline-modes` closed 2026-12-02. The operator's next work is post-milestone (below), not a new initiative.
**Last completed initiative:** `online-offline-modes` ([#144](https://github.com/jonpham/PSYKL-System/issues/144), [#135](https://github.com/jonpham/PSYKL-System/issues/135)) — the PWA works straight against the server by default (Offline Mode off), and Offline Mode is a skeleton on RxDB replication. Seven Specs, released as **v0.6.0**; closed 2026-12-02 ([retrospective](retrospectives/2026-12-02-online-offline-modes.md)). Its `DESIGN.md` and `MILESTONE.md` are **deleted**; the retrospective maps all 19 decisions to ADR-OOM-001 to ADR-OOM-006 in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) and the seven feature docs. Before it: `to-do-ui`, released as v0.5.0 ([retrospective](retrospectives/2026-09-24-to-do-ui.md)).
**Next initiative:** `todo-experience` — **unpaused.** Specs 1-2 shipped; **Specs 3-7 are ready to rebase onto the `to-do-ui` surface** and resume. Their written specs live in [`docs/specs/todo-experience/`](specs/todo-experience/) and describe the surface `to-do-ui` replaced, so each needs rebasing onto the shipped chrome before execution. [`todo-experience/DESIGN.md`](initiatives/todo-experience/DESIGN.md) stays APPROVED and unedited. `psykl-loop` follows.
**Last completed spec:** `online-offline-modes` Spec 7 `offline-sync-rxdb` — Offline Mode runs on RxDB (Dexie storage) with RxDB replication; one-line Sync screen; the hand-rolled queue, Background Sync and the old `psykl` database are gone; device preferences live in `localStorage` ([feature doc](features/%5B20261202%5DGH135_offline-sync-rxdb.md)); merged to `main` via [#169](https://github.com/jonpham/PSYKL-System/pull/169)-[#176](https://github.com/jonpham/PSYKL-System/pull/176). Earlier Specs: see the `GH144` feature docs in [`docs/features/`](features/).
**Active spec for execution:** N/A.
**Current execution:** post-milestone refactor, lightweight (`target = production`): [App view refactor](specs/fast-feature/20261216-app-view-refactor/design.md) — App keeps navigation only; each destination is a view under `src/views/` that draws its own `ViewHeader`. `v0.6.0` is released and live on robin.
**Next executable work:** The post-milestone work the operator named (2026-12-01): refactor `web_client` to the online/offline isolation preferences, and reorganize the E2E (Playwright) and Storybook play tests. `todo-experience` Specs 3-7 still wait to be rebased onto the `to-do-ui` surface ([`docs/specs/todo-experience/`](specs/todo-experience/)). Open and unscheduled: [#137](https://github.com/jonpham/PSYKL-System/issues/137) (a bulk-edit contract across both client paradigms), [#136](https://github.com/jonpham/PSYKL-System/issues/136) (persist hand order as `Task.position`, mirroring List ordering's fractional index), and the tokens-in-stories gap — stories that render `<App />` do not import `styles/tokens.css` (only `main.tsx` does), so any such story runs with no design tokens; fixed in the files #138 and #127 touched, still open elsewhere. **Six post-experiment refactor proposals** for the client's hooks and components are recorded in the [initiative retrospective](retrospectives/2026-09-24-to-do-ui.md) → Post-experiment refactor proposals; none is implemented and none blocks `todo-experience`. Proposals 1 (one factory for device-local preferences) and 2 (invert the `SettingsView` → `src/experiment` import) are the two worth taking before Specs 3-7 add more preferences.
**Branch:** `feature/refactor-app-navigation` (E2E reorganization, permanent sample experiment, App view refactor; no PR yet).
**Known blockers:** None blocking. [#117](https://github.com/jonpham/PSYKL-System/issues/117) is open and deferred to `multi-tenant-auth`: `DEFAULT_LIST_ID` is a shared constant while `lists.id` is a global primary key, so a second account cannot create its default list. Not user-facing while PSYKL is single-user, but it blocks per-user end-to-end isolation, which is why the suite resets server state between tests instead. The contrast question raised on 2026-09-21 is resolved — the app ships **Standard** (default) and **Increased** contrast as a device-local Settings choice. See [`docs/DESIGN.md`](DESIGN.md) → Contrast — Standard and Increased.
**Workflows:** Production (Initiative → Spec → DevTask) per [`docs/workflows/production-dev-workflow.md`](workflows/production-dev-workflow.md); Lightweight per [`docs/workflows/lightweight-feature-workflow.md`](workflows/lightweight-feature-workflow.md), with `target = prototype` (UI/UX prototyping at `/exp/{slug}`) and `target = production` (small decided changes to shipped surfaces, artifacts under `docs/specs/`). Routing table in [`AGENTS.md`](../AGENTS.md) → Workflow Routing. **Active experiment:** none. The registry holds only the permanent `sample-experiment`, which keeps the experiment tools and their E2E tests exercised. `apple-reminders-ux` was **promoted and retired** — all three iterations (`sidebar-navigation`, `sync-status`, `apple-reminders-ui`) were absorbed by `to-do-ui`, whose Spec 6 deleted the experiment's code and archived its artifacts. `/exp` and the 🧪 tools stay for the next experiment; registering one is a folder plus a line in `src/experiment/registry.ts`.

**Homelab deploy** (k3s cluster **robin**, LAN-only at `psykl.lan.witty-m.com`, GitOps via `PSYKL-GitOps`): live, deployed via ArgoCD, semver-pinned image tags. Full runbook at [`README.md` → Deploy to k3s](../README.md#deploy-to-k3s-homelab--robin); architecture at [ADR-M2-010](ARCHITECTURE.md). Not tied to any active Spec — update `PSYKL-GitOps/apps/psykl/values-robin.yaml` and merge to redeploy.

**Roadmap:** Apple-native client work is deferred in favor of maturing the PWA first. `to-do-ui` is done; `todo-experience` Specs 3-7 resume next; `psykl-loop` follows, seeded at [`docs/initiatives/psykl-loop/MILESTONE.md`](initiatives/psykl-loop/MILESTONE.md). Milestones from `psykl-loop` onward are tagged (not ordinal-numbered) since the remaining roadmap is a set of candidates, not a sequence — see [`docs/PRODUCT.md`](PRODUCT.md) → Milestone Roadmap.

## How to Pick Up This Project (for any AI agent)

1. **Read in this order:** [`README.md`](../README.md) (quickstart) → [`CLAUDE.md`](../CLAUDE.md)/[`AGENTS.md`](../AGENTS.md) (working agreement, vocabulary, Test Discipline, Git Conventions, Workflow Routing) → [`docs/workflows/`](workflows/) (the lane you are working in) → [`docs/PRODUCT.md`](PRODUCT.md) (product brief, Sync and Sharing Model) → [`docs/STACK.md`](STACK.md) (shipped stack) → [`docs/ARCHITECTURE.md`](ARCHITECTURE.md) (ADRs) → this file → [`docs/features/`](features/) (completed-feature records) → the next initiative's `DESIGN.md` under `docs/initiatives/todo-experience/`, plus its Spec docs in `docs/specs/todo-experience/`. The shipped surface is described by [`docs/DESIGN.md`](DESIGN.md) and the `to-do-ui` feature docs.
2. **Vocabulary:** `DevTask` = workflow concept (PR-sized unit). `Task` = PSYKL data-model entity. Unrelated.
3. **The Decisions appendix in any `APPROVED` design doc is normative.** Surface for discussion, don't silently rework.
4. **TDD ordering is mandatory:** failing test → implementation → green → refactor → commit. Tests live in the same PR as the implementation.
5. **DevTask branching:** each DevTask gets its own PR, merged before the next starts ([`docs/workflows/production-dev-workflow.md`](workflows/production-dev-workflow.md) → Subagent-Driven Development Discipline); stack only on a real dependency; rebase onto `origin/<target>` before opening any PR.

## Current Stack

See [`docs/STACK.md`](STACK.md) for the canonical shipped stack table. Architecture rationale lives in [`docs/ARCHITECTURE.md`](ARCHITECTURE.md).

## Initiative Summary

| Initiative                    | Theme                                                               | Status                                             | Initiative Doc                                         |
| ----------------------------- | ------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------ |
| M2 — PWA CRUD + offline-first | Complete Task Create/Read/Update/Delete + offline-first sync        | 🟢 Done — merged via PR #66                        | [`docs/features/`](features/)                          |
| `online-offline-modes`        | Online-only and offline data paths in the PWA                       | 🟢 Done — v0.6.0, closed 2026-12-02                | [`docs/features/`](features/)                          |
| `to-do-ui`                    | Migrate the accepted `apple-reminders-ux` prototype into production | 🟢 Done — all 6 Specs shipped; experiment retired  | [`docs/features/`](features/)                          |
| `todo-experience`             | Apple Reminders-grade task management on the PWA                    | 🟡 Next — Specs 1-2 shipped; 3-7 rebase and resume | [`todo-experience/`](initiatives/todo-experience/)     |
| `psykl-loop`                  | PSYKL execution, boundary behavior, retrospectives                  | ⚪ Next — sketched                                 | [`psykl-loop/`](initiatives/psykl-loop/)               |
| `apple-native`                | iOS, iPadOS, macOS SwiftUI clients                                  | 🔵 Deferred — unsequenced                          | [`apple-native/`](initiatives/apple-native/)           |
| `multi-tenant-auth`           | Real authentication, multi-tenant data isolation                    | 🔵 Deferred — unsequenced                          | [`multi-tenant-auth/`](initiatives/multi-tenant-auth/) |

Legend: 🟢 Done · 🟡 In progress · ⏸️ Paused (sequenced, waiting on another initiative) · ⚪ Sketched / Not started · 🔵 Deferred (no date, no ordering claim)

## Open Design Surfaces

Not blocking anything today; documented so they don't get lost.

| Surface                                                                        | Parked at                                            | Owning milestone    |
| ------------------------------------------------------------------------------ | ---------------------------------------------------- | ------------------- |
| Server-side vs client-side retrospective aggregation                           | `/office-hours` parked                               | `psykl-loop`+       |
| Configurable UI theme — term-map half (renaming PSYKL/Earth/Moon/HelioArc/Sun) | [`docs/DESIGN.md`](DESIGN.md) → Theming Architecture | unassigned          |
| Multi-user auth scheme (OAuth provider vs magic-link vs password+session)      | `/office-hours`                                      | `multi-tenant-auth` |
| Homelab multi-instance deployment guide                                        | `/office-hours`                                      | `multi-tenant-auth` |
| Apple Watch integration (movement detection for fatigue / distraction signals) | `docs/PRODUCT.md` future features                    | Unassigned          |
| iCloud / Google Calendar sync                                                  | `docs/PRODUCT.md` future features                    | Unassigned          |
| Apple Reminders import / two-way sync                                          | `docs/PRODUCT.md` future features                    | Unassigned          |

## Backlog ideas (not on the milestone roadmap)

See [`docs/BACKLOG_IDEAS.md`](BACKLOG_IDEAS.md) for someday/maybe items. Currently tracked: **gRPC learning side-quest** (add one gRPC model to NestJS for personal learning; not architecturally needed).
