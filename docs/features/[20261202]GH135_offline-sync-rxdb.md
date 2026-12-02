---
status: DONE
issue: GH135
branches:
  - spec/online-offline-modes-s7-offline-sync-rxdb # Spec integration branch
  - feat/online-offline-modes-s7-dt18-sync-screen
  - feat/online-offline-modes-s7-dt19-retire-queue-ui
  - feat/online-offline-modes-s7-dt20-rxdb-replication
  - feat/online-offline-modes-s7-dt21-sync-client
  - feat/online-offline-modes-s7-dt22-hooks-on-rxdb
  - feat/online-offline-modes-s7-dt23-api-service-clients
  - feat/online-offline-modes-s7-dt24-remove-old-sync
prs:
  - https://github.com/jonpham/PSYKL-System/pull/169 # Spec integration PR
  - https://github.com/jonpham/PSYKL-System/pull/170
  - https://github.com/jonpham/PSYKL-System/pull/171
  - https://github.com/jonpham/PSYKL-System/pull/172
  - https://github.com/jonpham/PSYKL-System/pull/173
  - https://github.com/jonpham/PSYKL-System/pull/174
  - https://github.com/jonpham/PSYKL-System/pull/175
  - https://github.com/jonpham/PSYKL-System/pull/176
completed_at: 2026-12-02
created_at: 2026-12-02
initiative: online-offline-modes
spec: docs/specs/online-offline-modes/20261201-Spec7-offline-sync-rxdb.md (deleted at close-out; this doc is the record)
---

# Offline Sync on RxDB (skeleton)

> Glossary:
>
> - Sync path = Offline Mode on. API path = Offline Mode off, the default.
> - RxDB = the reactive client database; Dexie = the IndexedDB wrapper RxDB stores through; RxJS = the observable library RxDB's queries return.
> - Replication = RxDB's built-in pull/push sync with a server. Checkpoint = where the last pull stopped.
> - Leader = the one open tab RxDB lets run replication.
> - E2E = End-to-End test (Playwright against the Docker Compose stack).

## User Story

As a PSYKL user who turns Offline Mode on, my lists and tasks keep working without a connection and reach the server when it is back, and the Sync screen tells me in one line whether everything has been sent.

## Features

1. [#135](https://github.com/jonpham/PSYKL-System/issues/135): **Offline Mode runs on RxDB replication.** Lists, tasks and Recently Deleted read and write a local RxDB store (`psykl-offline`, Dexie storage). Every change shows at once; replication sends it from the leader tab and pulls the server's changes on focus, on reconnect and every 30 seconds while the tab is visible.
2. **One-line Sync screen.** "All changes synced." / "Changes waiting to sync." / "Can't reach PSYKL." The header control reads "Sync clear" or "Sync needs attention".
3. **Retired:** the Waiting / Could-not-be-sent / Replaced-by-another-device lists, pending-sync dots, the 25-change nag and the 100-change limit, and the service worker's Background Sync.
4. **Turning Offline Mode off** sends what is waiting (up to 5 seconds), then stops syncing; nothing is sent in the background while the API path is in use. What was not sent goes out the next time Offline Mode is on.
5. **Fresh start, no migration.** Opening the new store deletes the old `psykl` database. Appearance, contrast, Show Completed and the open list now live in `localStorage` on both paths, so they reset once on upgrade.
6. **Changes in one tab appear in another**, through RxDB's multi-instance store.

## Visual Record

**Header control and Sync screen** (Offline Mode on only; the API path is unchanged):

```text
Synced                                      Waiting, or can't reach PSYKL
┌───────────────────────────────────────┐   ┌───────────────────────────────────────┐
│ ☰ PSYKL        Tasks          ⟳   ⋯   │   │ ☰ PSYKL        Tasks          ⟳•  ⋯   │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
  ⟳ = "Sync clear" (opens Sync)                ⟳• = "Sync needs attention" (opens Sync)

┌ Sync ─────────────────────────────┐ ┌ Sync ─────────────────────────────┐ ┌ Sync ─────────────────────────────┐
│   All changes synced.             │ │   Changes waiting to sync.        │ │   Can't reach PSYKL.              │
└───────────────────────────────────┘ └───────────────────────────────────┘ └───────────────────────────────────┘
```

**Task list:** no pending dots; New Task is always "New Task".

| State        | What the user sees                                          | How they got here                                        |
| ------------ | ----------------------------------------------------------- | -------------------------------------------------------- |
| First open   | Server lists and tasks fill in; Sync: "All changes synced." | Turned Offline Mode on (old local data discarded)        |
| Synced       | ⟳ "Sync clear"; Sync: "All changes synced."                 | Every local change has reached the server                |
| Waiting      | ⟳• "Sync needs attention"; Sync: "Changes waiting to sync." | Made a change that has not been sent yet                 |
| Can't reach  | ⟳• "Sync needs attention"; Sync: "Can't reach PSYKL."       | Offline, or the server is down; changes are kept locally |
| Back online  | Returns to Synced by itself (focus, `online`, or 30 s)      | Connection or server recovered, with a PSYKL tab open    |
| Edit refused | The item shows the server's version; no message             | The server refused the change (e.g. a 409)               |
| Second tab   | Changes from one tab appear in the other                    | PSYKL open twice on one device                           |

## Verification Steps

1. `pnpm install`; `pnpm verify:e2e:up`.
2. Settings → Offline Mode on: the server's lists and tasks appear; Sync says "All changes synced."
3. DevTools offline; add a task: Sync says "Can't reach PSYKL."; back online: "All changes synced." and the task is on the server.
4. Open PSYKL in two tabs: a change in one appears in the other.
5. Turn Offline Mode off: the switch sends what is waiting, and no request is made for the sync path afterwards.
6. `pnpm test:e2e` (102 passed, 3 skipped at close-out).

## Affected Components

- `components/web_client`:
  - `src/services/sync/` (new): `database`, `schema`, `replication`, `replication.pull`, `replication.push`, `remotes`, `sync-state`, `positions`, `sync-client`.
  - Rewritten on the Sync Client: `hooks/useTasks.sync`, `useLists.sync`, `useRecentlyDeleted.sync` and `useSyncState`.
  - The Sync screen, the header control and `TaskList` simplified.
  - Service clients are now API-only.
  - `preferences/deviceStore` uses `localStorage` only.
  - Removed: `src/sync/`, `src/db/`, and Background Sync in `sw.ts`.
- `e2e`: preference checks read `localStorage`; offline journeys are asserted in user terms; new `offline_sync.e2e.spec.ts`.
- No server change.

## Design Decisions

Operator, 2026-12-01 (rulings S7-1 to S7-5):

- S7-1: the skeleton covers lists, tasks and Recently Deleted.
- S7-2: the old sync UI is retired, leaving a one-line Sync screen.
- S7-3: device preferences live in `localStorage` only.
- S7-4: Background Sync is retired; the leader tab replicates.
- S7-5: no server change; full pulls are filtered by a client-side checkpoint.

Made during implementation:

| #     | Decision                                                                                                                                         |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| S7-6  | The store is `psykl-offline`, so deleting `psykl` can never touch it.                                                                            |
| S7-7  | Conflicts take the server's row; the server already keeps the newer `updated_at`. A refused write (4xx) is dropped silently, as on the API path. |
| S7-8  | Hooks get `subscribe`/`getSnapshot` pairs from the Sync Client; no RxDB or RxJS type leaves `services/sync/`, enforced by ESLint.                |
| S7-10 | `Idempotency-Key` is a UUID v7 (the server requires one) derived from `{id}:{updated_at}:{change}`, so a retry sends the same key.               |
| S7-11 | Development builds validate documents against the schema (RxDB dev-mode requires it); production loads neither.                                  |
| S7-13 | Switching Offline Mode off flushes, then closes the Sync Client, closing the Spec 4 background-sync gap.                                         |
| —     | The checkpoint is `(server_updated_at, id)`: the server's own clock, which every write, delete and restore moves.                                |
| —     | RxDB loads on demand: the main bundle is 102.6 kB gzip (was 104.1); the RxDB chunks, 95.6 kB gzip, load only with Offline Mode on.               |

Splits for the ≤10-file rule: S7-9 (18/19), S7-12 (21/22), S7-14 (23/24).

**Known gaps:**

- Rows the server purges after 30 days stay in the local store; Recently Deleted's 30-day filter hides them.
- Full pulls grow with the data, so a checkpoint endpoint is to be proposed when they become slow.
- The `App.selection` unit test is flaky, failing about 1 run in 3; this is unrelated to Spec 7.

## Architecture Decisions (ADR)

- [ADR-OOM-006](../ARCHITECTURE.md): Offline Mode on RxDB replication behind a Sync Client. It supersedes the sync half of ADR-OOM-002 and the IndexedDB half of ADR-OOM-005.

## Change Log

| Date       | PR                                                       | Summary                                                               |
| ---------- | -------------------------------------------------------- | --------------------------------------------------------------------- |
| 2026-12-02 | [#170](https://github.com/jonpham/PSYKL-System/pull/170) | DevTask 18: say in one line whether changes are synced                |
| 2026-12-02 | [#171](https://github.com/jonpham/PSYKL-System/pull/171) | DevTask 19: retire pending-sync dots and the offline write ceiling    |
| 2026-12-02 | [#172](https://github.com/jonpham/PSYKL-System/pull/172) | DevTask 20: RxDB store and replication                                |
| 2026-12-02 | [#173](https://github.com/jonpham/PSYKL-System/pull/173) | DevTask 21: Sync Client over RxDB; device preferences in localStorage |
| 2026-12-02 | [#174](https://github.com/jonpham/PSYKL-System/pull/174) | DevTask 22: run Offline Mode on RxDB replication                      |
| 2026-12-02 | [#175](https://github.com/jonpham/PSYKL-System/pull/175) | DevTask 23: service clients for the API path only                     |
| 2026-12-02 | [#176](https://github.com/jonpham/PSYKL-System/pull/176) | DevTask 24: remove the hand-rolled sync; close-out                    |
