---
status: TODO
issue: GH135
pr:
completed_at:
created_at: 2026-12-01
initiative: online-offline-modes
spec_number: 7
devtasks_total: 7
devtasks_complete: 0
honors_decisions:
  - 1
  - 3
  - 7
  - 8
  - 9
  - 11
  - 13
  - 14
  - 19
---

# Offline Sync on RxDB (skeleton) — Implementation Spec

---

**Date:** 2026-12-01
**Initiative:** `online-offline-modes`
**Spec:** 7/7 in initiative
**Spec User Story:** _As a PSYKL user who turns Offline Mode on, my lists and tasks keep working without a connection and reach the server when it is back, and the Sync screen tells me in one line whether everything has been sent._
**Status:** see frontmatter
**Time-box:** 3-4 days
**Reads from:** [`docs/initiatives/online-offline-modes/DESIGN.md`](../../initiatives/online-offline-modes/DESIGN.md) Decisions appendix (19 above all) and Priorities.

> Glossary: sync path = Offline Mode on. API path = Offline Mode off, the default. IDB = IndexedDB, the browser's local database. RxDB = the reactive client database; Dexie = the IDB wrapper RxDB stores through; RxJS = the observable library RxDB's queries return. Replication = RxDB's built-in pull/push sync with a server. Checkpoint = the marker of the last server change a pull has seen. Leader = the one open tab RxDB lets run replication. E2E = End-to-End test (Playwright against the Docker Compose stack).

---

## Overview

Decision 19 rebuilds the sync path as a **skeleton**: RxDB on its Dexie storage engine is the store, RxDB replication replaces the hand-rolled queue, and everything the old queue needed to explain itself is retired. About 2,500 lines of `sync/`, `db/` and sync-only hooks go; a smaller `services/sync/` replaces them. The API path is untouched.

| Today (hand-rolled)                                                   | After Spec 7                                                       |
| --------------------------------------------------------------------- | ------------------------------------------------------------------ |
| `psykl` IDB database via `idb`, `sync_queue`, `failed_ops`            | `psykl-offline` RxDB database (Dexie); old `psykl` deleted on open |
| `replay`, replay lock, retry timing, Background Sync in `sw.ts`       | RxDB replication in the leader tab; retried by RxDB                |
| Snapshot + subscribers + BroadcastChannel (Decision 8)                | RxDB queries, which re-fire across tabs                            |
| Sync screen: Waiting / Could not be sent / Replaced by another device | Sync screen: one line (synced, waiting, can't reach)               |
| Pending-sync dots, 25-change nag, 100-change ceiling                  | Retired                                                            |
| Device preferences in IDB `sync_meta`, `localStorage` fallback        | `localStorage` only                                                |
| Positions and default list read IDB from `hooks/` (Decision 7)        | Behind the Sync Client                                             |

`components/web_client` and `e2e` only. No server change (ruling S7-5).

---

## Data Model

No server schema changes. Client RxDB database `psykl-offline`, two collections, schema `version: 0`, primary key `id`:

| Collection | Fields                                                                                           |
| ---------- | ------------------------------------------------------------------------------------------------ |
| `lists`    | `id`, `user_id`, `title`, `position`, `created_at`, `updated_at`, `deleted_at` (nullable)        |
| `tasks`    | the server `Task` fields as today's `TaskRecord` (incl. `list_id`, `completed_at`, `deleted_at`) |

Soft delete stays a field (`deleted_at`), as on the server, so Recently Deleted can query it. RxDB's own `_deleted` tombstone is not used for user deletes.

## API (if applicable)

No API surface. Replication uses today's endpoints (ruling S7-5):

- **Pull:** `GET /lists`, `GET /deleted` (deleted lists) and `GET /tasks?include_deleted=true`; the handler keeps rows whose `(server_updated_at, id)` is past the checkpoint, sorted, up to the batch size. `server_updated_at` is the server's own clock and moves on every write, delete and restore (checked in DevTask 20).
- **Push:** per changed document: new → `POST`; `deleted_at` null→set → `DELETE`; set→null → `POST …/restore`; otherwise `PATCH` with the client `updated_at` (the server already keeps the newer write). Each request carries an `Idempotency-Key`: a UUID v7 derived from `{id}:{updated_at}:{change}` (ruling S7-10). When the server's answer differs from what was sent, or it refuses (4xx), the server's current row is returned as the conflict and the local document takes it (RxDB's default conflict handler).
- A checkpoint ("changed since") endpoint is **not** built; it is proposed to the operator once full pulls are measurably slow.

## Visual Artifact

[`20261201-Spec7-offline-sync-rxdb-visual-artifact.md`](20261201-Spec7-offline-sync-rxdb-visual-artifact.md): the one-line Sync screen, the header control, and what is retired.

---

## Implementation Components

### DevTask 18: one-line Sync screen (UI first)

- `src/components/SyncView/SyncView.tsx`: takes `state: SyncState` (`'synced' | 'waiting' | 'unreachable'`) and renders one line: "All changes synced." / "Changes waiting to sync." / "Can't reach PSYKL." The Waiting, Could-not-be-sent and Replaced sections go.
- `src/hooks/useSyncState.ts` (new; replaces `useSyncRecords.ts`): `useSyncState(): SyncState`. Until DevTask 22 it derives from the old queue through `useSyncDiscrepancy` (`waiting` when queued > 0; `unreachable` when queued > 0 and `navigator.onLine` is false).
- `SyncDestination.tsx`, `HeaderSyncStatus.tsx`, `SyncStatus.tsx`: the control takes `state`; "Sync clear" when `synced`, "Sync needs attention" otherwise.
- Deleted: `SyncStatus/useFailedSyncCount.ts`, `hooks/useSyncRecords.ts`. Failed and replaced records stop being shown; the old code that writes them goes in DevTask 24.

### DevTask 19: retire pending-sync dots and the write ceiling

- `TaskList.tsx`: no `usePendingTaskIds`, no ceiling check; New Task is always "New Task".
- `TaskRow.tsx`, `EditableTaskRow.tsx`: the `isPending` prop and its delayed dot go.
- `sync/sync-client.ts`: no longer refuses writes at 100 queued. `useSyncDiscrepancy` returns only `count`.
- Deleted: `TaskList/usePendingTaskIds.ts`, `TaskRow/useDelayedFlag.ts`, `sync/sync-discrepancy.ts`. The sync client's `listPending` is left unused until DevTask 24 deletes `sync/`.

### DevTask 20: the RxDB store and its replication (not yet wired)

- Dependencies: `rxdb@^17.6.0`, `rxjs@^7.8.2` (Dexie comes with RxDB's `storage-dexie`). Dev-mode plugin in development builds only.
- `src/services/sync/database.ts`: `openOfflineDatabase(): Promise<OfflineDatabase>`: deletes the old `psykl` IDB database once, then creates `psykl-offline` with `lists` and `tasks`, `multiInstance: true`.
- `src/services/sync/schema.ts`: the two RxDB schemas.
- `src/services/sync/replication.ts`: `startReplication(db, remotes, tracker): Replication` for both collections (handlers in `replication.pull.ts`/`replication.push.ts`, endpoint adapters in `remotes.ts`), with the pull and push handlers above, `retryTime` 30 s, `waitForLeadership: true`. Re-sync on window focus, the `online` event, and every 30 s while visible (replaces `sync/page-triggers.ts`).
- `src/services/sync/sync-state.ts`: `SyncState` from replication: `unreachable` after a pull or push error until the next success; `waiting` while a local write has not been pushed; else `synced`.

### DevTask 21: the Sync Client; device preferences in localStorage

- `src/services/sync/sync-client.ts` (new, replaces `sync/sync-client.ts`): `createSyncClient({ open, remotes }): SyncClient`, the only module hooks see. `lists` and `tasks` each give `subscribe`, `getSnapshot(): { loaded, rows }` (soft-deleted rows included) and `save(doc)`, which shows the change at once and lets replication send it. Also `syncState` (`subscribe`/`getSnapshot`) and `flush(timeoutMs)` (Decision 11: re-sync and wait for in-sync, give up after the timeout). No RxDB or RxJS type leaves this file (Decisions 9, 14).
- Decision 7 lands here: `lists.nextPosition()` and `lists.positionBetween(before, after)` from the local lists; the Sync Client inserts a local default list (`DEFAULT_LIST_ID`, epoch times) when none exists, which the first pull overwrites; push never `POST`s it (Decision 15).
- `src/preferences/deviceStore.ts`: `localStorage` only (ruling S7-3), moved here from DevTask 24 because opening the store deletes the database the preferences lived in.

### DevTask 22: lists, tasks and Recently Deleted on RxDB

- `main.tsx` stops registering the old page sync triggers; opening the store deletes the old `psykl` database from here on.
- `useLists.sync.ts`, `useTasks.sync.ts`, `useRecentlyDeleted.sync.ts` read through `useSyncExternalStore` over the Sync Client. `useSyncState` switches to `getSyncState`. `services/flush-sync-queue.ts` calls `flush(5_000)`.
- `useSyncDiscrepancy.ts` deleted; `useLists.default-list.ts`, `useLists.positions.ts`, `hooks/broadcast-*.ts` lose their importers and go in DevTask 24.

### DevTask 23: service clients for the API path only

- `services/service-client.ts`, `list-service-client.ts`, `task-service-client.ts`: the sync halves and `listPending` go; each client talks to the server only. Decision 6's mode-dependent shim is retired with them.
- `hooks/useServiceClients.ts`, `SettingsProvider.tsx`: `createServiceClients()` takes no mode.

### DevTask 24: remove the old sync code, close out

- Deleted: `src/sync/` and `src/db/` (with their tests), `useLists.default-list.ts`, `useLists.positions.ts`, `hooks/broadcast-*.ts`, `preferences/staleWrites.ts`, `test/local-database.ts`, the `sync` listener in `src/sw.ts` (Background Sync retired, ruling S7-4), `e2e/helpers/idb-storage.ts` reads of the old database.
- `ListRecord` is replaced by the API's `List` type in the four hooks that used it; `deviceStore` keeps its own `JsonValue`.
- Close-out: feature doc, CHANGELOG, DESIGN.md (Decisions 7, 8, 9, 13, 19 marked landed; Decision 13 superseded by ruling S7-3), `docs/DESIGN.md` device-local preferences rule, ARCHITECTURE ADR for the RxDB store, STACK.md, MILESTONE, PROJECT_STATUS.

---

## Test Plan

### Static Analysis

An ESLint `no-restricted-imports` rule: `rxdb*` and `rxjs*` may be imported only under `src/services/sync/`; `services/sync/*` only from `*.sync.ts`, `services/*-service-client.ts` and `App`'s sync surfaces (success criterion 3).

### Unit tests

| File                                                                                        | What it asserts                                                                                                                                                                              |
| ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/SyncView/__tests__/SyncView.unit.test.tsx`                                      | Each of the three states shows its one line; no Waiting/Failed/Replaced sections.                                                                                                            |
| `components/SyncStatus/__tests__/SyncStatus.unit.test.tsx`                                  | "Sync clear" when synced; "Sync needs attention" when waiting or unreachable.                                                                                                                |
| `services/sync/__tests__/replication.pull.unit.test.ts`                                     | Rows past the checkpoint only, in `(server_updated_at, id)` order, at most a batch; deleted lists and tasks arrive with `deleted_at`.                                                        |
| `services/sync/__tests__/replication.push.unit.test.ts`                                     | New → POST, delete → DELETE, undelete → restore, edit → PATCH; idempotency key a UUID v7 stable per change; server row returned as conflict when it differs or on 4xx; network error throws. |
| `services/sync/__tests__/sync-state.unit.test.ts`                                           | synced → waiting on local write → synced after push; unreachable after an error until the next success.                                                                                      |
| `services/sync/__tests__/sync-client.unit.test.ts` (`fake-indexeddb`)                       | Snapshot updates after a write; provisional position after the last list; local default list created once and replaced by the pulled one; `flush` resolves on timeout.                       |
| `services/sync/__tests__/database.unit.test.ts` (`fake-indexeddb`)                          | Opening deletes an existing `psykl` database and keeps `psykl-offline`.                                                                                                                      |
| `hooks/__tests__/useTasks.sync.unit.test.tsx`, `useLists.sync…`, `useRecentlyDeleted.sync…` | Rewritten against the Sync Client; same result type as the API path (Decision 1).                                                                                                            |
| `preferences/__tests__/deviceStore.unit.test.ts`                                            | Reads and writes `localStorage` only.                                                                                                                                                        |

### Integration tests

None: no server change.

### Component tests

`SyncView` stories: `Synced`, `Waiting`, `Unreachable` (replacing the queued/failed/replaced stories). Stories that seeded the old IDB move to a Sync Client stub.

### End-to-End tests

| File                                     | Test (user story)                                                                                                                                                                                         |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/sync_view.e2e.spec.ts`              | Kept: "a user whose changes have all reached the server is told so". Rewritten: "a user offline sees their changes waiting, and synced once back online". Retired: "…another device replaced their edit". |
| `e2e/task_list-offline-sync.e2e.spec.ts` | Kept green on RxDB: two devices isolated; offline-created task syncs; newer edit wins; delete propagates; network drop gives one server write. Retired: pending-sync dot.                                 |
| `e2e/offline_sync.e2e.spec.ts` (new)     | "a user who turns Offline Mode on sees the lists and tasks already on the server"; "a user's change in one tab appears in their other tab".                                                               |
| `e2e/offline_pressure.e2e.spec.ts`       | Deleted (both tests; nag and ceiling retired).                                                                                                                                                            |
| `e2e/settings.e2e.spec.ts`               | The switch-off flush test kept green (Decision 11).                                                                                                                                                       |

### TDD order during implementation

Per DevTask: unit tests red → implementation → green → E2E written (or re-pointed) and green on the rebuilt stack. DevTask 20 has no E2E of its own; its behaviour reaches users in DevTask 22.

---

## DevTasks

Seven DevTasks, UI first, stacked as drafts (each on the one before). DevTasks 18, 21 and 23 were each split in two during implementation (rulings S7-9, S7-12, S7-14). Each ≤10 production behaviour files; whole-file deletions are listed with each.

### DevTask 18: One-line Sync screen

**Files:** ~7 (`SyncView`, `SyncDestination`, `HeaderSyncStatus`, `SyncStatus`, `useSyncState` new; deletes `useFailedSyncCount`, `useSyncRecords`) + E2E.
**Branch:** `feat/online-offline-modes-s7-dt18-sync-screen`

- [x] Step 1: Failing unit tests and stories for the three states (commit: `test: expect a one-line Sync screen`)
- [x] Step 2: `SyncView`, `SyncStatus`, `useSyncState` on the old queue (commit: `feat: tell the user in one line whether their changes are synced`)
- [x] Step 3: E2E `sync_view` rewritten; the replaced-edit test and the 25-change `offline_pressure` test retired (commit: `test: sync screen journeys`)

### DevTask 19: Retire pending-sync dots and the write ceiling

**Files:** 10 (`TaskList`, `TaskRow`, `EditableTaskRow`, `SelectableTaskRow`, `task-row.css`, `sync/sync-client`, `useSyncDiscrepancy`; deletes `usePendingTaskIds`, `useDelayedFlag`, `sync/sync-discrepancy`) + E2E.
**Branch:** `feat/online-offline-modes-s7-dt19-retire-queue-ui`

- [x] Step 1: Failing tests: no pending label, New Task offered at any queue length (commit: `test: expect no pending dots and no write ceiling`)
- [x] Step 2: Retire them (commit: `feat: retire pending-sync dots and the offline write ceiling`)
- [x] Step 3: Delete the rest of `offline_pressure` (the ceiling test) and the pending-dot E2E test (commit: `test: drop journeys for retired sync UI`)

### DevTask 20: RxDB store and replication

**Files:** 7 (`services/sync/database.ts`, `schema.ts`, `replication.ts`, `replication.pull.ts`, `replication.push.ts`, `remotes.ts`, `sync-state.ts`) + `package.json`, ESLint rule. Nothing imports them yet, so the bundle is unchanged until DevTask 22.
**Branch:** `feat/online-offline-modes-s7-dt20-rxdb-replication`

- [x] Step 1: Failing unit tests for pull, push, state and database (commit: `test: expect RxDB replication against today's endpoints`)
- [x] Step 2: Dependencies, database and schemas (commit: `feat: open an RxDB store on Dexie for Offline Mode`)
- [x] Step 3: Pull/push handlers, replication against real RxDB, endpoint adapters, sync state (commits: `feat: map RxDB pulls and pushes to today's endpoints`, `test: expect lists and tasks to replicate with the server`, `feat: replicate lists and tasks with the server`)
- [x] Step 4: Import-boundary lint rule (commit: `chore: keep RxDB inside services/sync`). Bundle size is measured in DevTask 22, when the store is first loaded.

### DevTask 21: Sync Client; device preferences in localStorage

**Files:** 3 (`services/sync/sync-client.ts` and `positions.ts` new, `preferences/deviceStore.ts`) + E2E helpers.
**Branch:** `feat/online-offline-modes-s7-dt21-sync-client`

- [x] Step 1: Failing Sync Client and `deviceStore` tests (commit: `test: expect a Sync Client over RxDB, and device preferences in localStorage`)
- [x] Step 2: `deviceStore` on `localStorage`; E2E reads preferences from `localStorage` (commit: `feat: keep device preferences in localStorage on both paths`)
- [x] Step 3: Sync Client (commit: `feat: a Sync Client over RxDB, with offline positions and the default list behind it`)

### DevTask 22: Lists, tasks and Recently Deleted on RxDB

**Files:** ~9 (`useLists.sync`, `useTasks.sync`, `useRecentlyDeleted.sync`, `useLists`, `useTasks`, `useSyncState`, `flush-sync-queue`, `main.tsx`; deletes `useSyncDiscrepancy`) + E2E. Files left without importers go in DevTask 24.
**Branch:** `feat/online-offline-modes-s7-dt22-hooks-on-rxdb`

- [x] Step 1: Failing hook tests (commit: `test: expect the sync path to read and write through RxDB`)
- [x] Step 2: Hooks switched to the Sync Client (commit: `feat: run Offline Mode on RxDB replication`)
- [x] Step 3: Switching Offline Mode off flushes, then closes the Sync Client, so nothing syncs while off (commit: `feat: stop syncing once Offline Mode is off`)
- [x] Step 4: E2E `task_list-offline-sync` green on RxDB, new `offline_sync`; stories assert what reached the server; the service-worker Background Sync component tests retired (commit: `test: offline journeys on RxDB`)

Found by E2E and fixed on the DevTask that owns the file, then merged forward: `Idempotency-Key` must be a UUID v7 (DevTask 20, ruling S7-10 revised); failed pushes retry after 5 s, not 30 s (DevTask 20); `close()` and on-demand loading of RxDB (DevTask 21). Bundle: main 102.6 kB gzip (was 104.1); RxDB chunks 95.6 kB gzip, loaded only with Offline Mode on.

### DevTask 23: Service clients for the API path only

**Files:** 5 (`service-client`, `list-service-client`, `task-service-client`, `useServiceClients`, `SettingsProvider`).
**Branch:** `feat/online-offline-modes-s7-dt23-api-service-clients`

- [x] Step 1: Failing tests for API-only clients with no mode (commit: `test: expect service clients to talk to the server only`)
- [x] Step 2: Sync halves removed (commit: `feat: keep the service clients for the API path only`)

### DevTask 24: Remove the hand-rolled sync; close out

**Files:** ~6 changed (`sw.ts`, `deviceStore.ts`, the four importers of `ListRecord`) + deletions of `sync/`, `db/` and the files left without importers.
**Branch:** `feat/online-offline-modes-s7-dt24-remove-old-sync`

- [ ] Step 1: Record types moved, `sw.ts` sync listener removed, `sync/` and `db/` deleted (commit: `feat: remove the hand-rolled sync queue`)
- [ ] Step 2: Close-out docs (commit: `feat: close out offline sync on RxDB`, docs in body bullets)

---

## Verification (manual)

1. `pnpm install`; `docker compose up`.
2. Settings → Offline Mode on: lists and tasks from the server appear; Sync says "All changes synced."
3. DevTools offline; add a task: Sync says "Changes waiting to sync."; back online: "All changes synced." and the task is on the server.
4. Two tabs: an edit in one appears in the other.
5. `pnpm test:e2e`.

---

## Decisions made during spec drafting

Operator, 2026-12-01 ("recommended"):

- **S7-1 Skeleton scope:** lists, tasks and Recently Deleted work offline through replication. Nothing else is rebuilt.
- **S7-2 Old sync UI retired:** Waiting / Could-not-be-sent / Replaced lists, pending-sync dots, the 25-change nag and the 100-change ceiling. The header control stays and opens a one-line Sync screen. A fuller design waits for the post-milestone refactor.
- **S7-3 Device preferences in `localStorage` only**, so the old database can be deleted (Decision 19). Supersedes Decision 13 and the `docs/DESIGN.md` device-local preferences rule's IDB half; values reset once on upgrade.
- **S7-4 Background Sync retired:** replication runs in the leader tab while PSYKL is open. Closes the Spec 4 gap Spec 6 moved here.
- **S7-5 No server change:** full pulls filtered by a client-side checkpoint; a checkpoint endpoint is proposed later.

Drafting rulings (mine, open to review):

- **S7-9** DevTask 18 split into 18 (screen) and 19 (pending dots, ceiling), as the spec allowed when it passed 10 files; later DevTasks renumbered 20-22.
- **S7-10** Idempotency keys are a UUID v7 (the server requires one) derived from `{id}:{updated_at}:{change}`: RxDB's push rows carry no revision, each local write sets a new `updated_at`, and a retry sends the same key.
- **S7-11** Development builds wrap storage in RxDB's Ajv schema validator, which dev-mode requires; production loads neither.
- **S7-12** DevTask 21 split into 21 (Sync Client, preferences) and 22 (hooks switched), for the same reason as S7-9; close-out renumbered 23. Device preferences move in 21 because opening the store deletes the old database.
- **S7-13** Switching Offline Mode off flushes (Decision 11) and then closes the Sync Client: replication stops while the API path is in use, closing the Spec 4 gap Spec 6 moved here. What the store holds is sent the next time Offline Mode is on.
- **S7-14** DevTask 23 split into 23 (service clients API-only) and 24 (old code removed, close-out), for the same reason as S7-9; Decision 6's mode-dependent shim is retired.

- **S7-6** RxDB database is named `psykl-offline`, so deleting `psykl` can never touch it.
- **S7-7** Conflicts take the server's row: the server already keeps the newer `updated_at`, so "newer edit wins" holds without a client conflict handler. A refused write (4xx) is dropped silently, matching the API path (Spec 4).
- **S7-8** The Sync Client exposes `subscribe`/`getSnapshot` pairs (Decision 14 left the mechanism open).

---

## Open Questions / Risks

- **Bundle size:** RxDB, Dexie and RxJS add weight to a PWA that also serves the API path. Mitigation: the sync path's modules load with a dynamic `import()` only when Offline Mode is on; DevTask 20 reports the gzip delta.
- ~~Delete and restore must move `updated_at`~~ Resolved in DevTask 20: the checkpoint uses `server_updated_at`, which every write moves.
- **Purged rows** (gone from the server after 30 days) stay in the local store; Recently Deleted's 30-day filter hides them. Known gap.
- **Full pulls** grow with the data; fine for one user, measured in DevTask 20.
- ~~`fake-indexeddb` with RxDB's Dexie storage in Vitest is unproven~~ Works (DevTask 20).
- The flaky `App.selection` unit test (about 1 in 3) is unrelated and stays a known gap.

---

## Affected by / Depends on

- Spec 6 ([#164](https://github.com/jonpham/PSYKL-System/pull/164)) merges first; this branch rebases onto `main` after it.
