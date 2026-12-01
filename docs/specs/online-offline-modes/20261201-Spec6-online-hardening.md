---
status: TODO
issue: GH144
pr:
completed_at:
created_at: 2026-12-01
initiative: online-offline-modes
spec_number: 6
devtasks_total: 3
devtasks_complete: 0
honors_decisions:
  - 1
  - 13
  - 17
  - 18
---

# Online Hardening — Implementation Spec

---

**Date:** 2026-12-01
**Initiative:** `online-offline-modes`
**Spec:** 6/7 in initiative
**Spec User Story:** _As a PSYKL user on the default online path, I can tell when the server cannot be reached, nothing I see pretends to be empty when it is only unreachable, and Restore and the Offline Mode switch behave the same however I tap them or whatever browser I use._
**Status:** see frontmatter
**Time-box:** 1-2 days
**Reads from:** [`docs/initiatives/online-offline-modes/DESIGN.md`](../../initiatives/online-offline-modes/DESIGN.md) Decisions appendix and Priorities.

> Glossary: API path = Offline Mode off, the default since Spec 5. IDB = IndexedDB, the browser's local database. TanStack Query = the `@tanstack/react-query` in-memory server cache the API path reads through. E2E = End-to-End test (Playwright against the Docker Compose stack).

---

## Overview

Decision 18 hardens the API path before offline is rebuilt. Spec 4 recorded four gaps; using the online default adds the most visible one: **when the server cannot be reached, the API path says nothing useful.** The task list shows "Failed to load tasks", the navigation's lists come up empty, and Recently Deleted claims "Nothing deleted in the last 30 days." After the server returns, nothing refreshes until the user leaves and returns to the tab.

| Gap                                                              | Source                     | This Spec                                    |
| ---------------------------------------------------------------- | -------------------------- | -------------------------------------------- |
| Unreachable server: misleading empty screens, no recovery        | found reading the API path | DevTask 15: one header icon, one line, retry |
| A list restore stops at the first task the server refuses        | Spec 4 known gap           | DevTask 16                                   |
| A double tap on Restore sends two restores                       | Spec 4 known gap           | DevTask 16                                   |
| Turning Offline Mode on in a browser without IDB breaks the app  | Spec 4 known gap           | DevTask 17                                   |
| A background sync registered before switching off may still send | Spec 4 known gap           | **Moved to Spec 7** (ruling S6-4)            |

`components/web_client` and `e2e` only. No server change.

---

## Data Model

No schema changes.

## API (if applicable)

No API surface.

## Visual Artifact

[`20261201-Spec6-online-hardening-visual-artifact.md`](20261201-Spec6-online-hardening-visual-artifact.md): the header icon, the "Can't reach PSYKL." line, the dimmed Restore, and the disabled switch.

---

## Implementation Components

### DevTask 15: header status and retry

- `src/components/ServerStatus/` (new: `ServerStatus.tsx`, `index.ts`, `server-status.css`): `ServerStatus` renders, on the API path only, an icon with `role="img"` and `aria-label="Can't reach PSYKL"` while any query in the TanStack Query cache is in error, and nothing otherwise. It subscribes through `useQueryClient().getQueryCache().subscribe(...)`; the hook lives in the component's folder (`useServerUnreachable(): boolean`).
- `src/App.tsx`: the header slot renders `ServerStatus` when `offlineMode` is false (where `HeaderSyncStatus` renders when true).
- `src/components/SettingsProvider/SettingsProvider.tsx`: the API path's `QueryClient` default `refetchInterval` is `30_000` while a query is in error and off otherwise (`(query) => (query.state.status === 'error' ? 30_000 : false)`). TanStack's defaults already refetch on reconnect and on window focus.
- `src/components/TaskList/TaskList.tsx`: with no tasks to show and an error, the line reads "Can't reach PSYKL." (was the hook's `error` string).

### DevTask 16: Recently Deleted on the API path

- `src/hooks/useRecentlyDeleted.ts`: `UseRecentlyDeletedResult` gains `unreachable: boolean` and `restoring: ReadonlySet<string>` (ids with a restore in flight). The sync path returns `false` and an empty set (Decision 1: same result type).
- `src/hooks/useRecentlyDeleted.api.ts`: `unreachable` is `query.isError && !query.data`. `restore(item)` returns at once if `item.id` is already restoring. A list restore tries **every** cascaded task, collecting refusals instead of stopping at the first, then refreshes as today.
- `src/hooks/useRecentlyDeleted.sync.ts`: returns the two new fields (`false`, empty set).
- `src/components/RecentlyDeleted/RecentlyDeleted.tsx`: "Can't reach PSYKL." when `unreachable`; each Restore button is `disabled` while its id is in `restoring`.

### DevTask 17: Offline Mode switch without IDB

- `src/preferences/indexedDbAvailable.ts` (new): `canOpenIndexedDb(): Promise<boolean>`: opens and closes a probe database, `false` on any throw or rejection; cached after the first answer.
- `src/components/SettingsView/SettingsView.tsx`: while the probe says `false`, the switch is `disabled` and the description reads "Not available in this browser." A device already on the sync path there (stored `"true"`) is not switched off by this; the switch only stops a user from turning it on.

---

## Test Plan

### Static Analysis

No new rules.

### Unit tests

| File                                                                        | What it asserts                                                                                                                                                                                             |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/ServerStatus/__tests__/ServerStatus.unit.test.tsx`              | No icon while queries succeed; "Can't reach PSYKL" icon once a query errors; icon leaves when the query next succeeds.                                                                                      |
| `components/SettingsProvider/__tests__/SettingsProvider.unit.test.tsx`      | A failed API-path read is retried after 30 seconds (fake timers); a successful read is not polled.                                                                                                          |
| `components/TaskList/__tests__/TaskList.load-error.unit.test.tsx` (new)     | With no tasks and an error, shows "Can't reach PSYKL.".                                                                                                                                                     |
| `hooks/__tests__/useRecentlyDeleted.api.unit.test.tsx`                      | `unreachable` when `GET /deleted` fails with nothing cached; a second `restore` of the same id while the first is pending sends nothing; a list restore with a refused task still restores the other tasks. |
| `components/RecentlyDeleted/__tests__/RecentlyDeleted.unit.test.tsx`        | "Can't reach PSYKL." when unreachable; Restore disabled while restoring.                                                                                                                                    |
| `preferences/__tests__/indexedDbAvailable.unit.test.ts`                     | `true` with `fake-indexeddb`; `false` when `indexedDB.open` throws; `false` when it errors asynchronously.                                                                                                  |
| `components/SettingsView/__tests__/SettingsView.offline-mode.unit.test.tsx` | Switch disabled with "Not available in this browser." when the probe says `false`; enabled otherwise.                                                                                                       |

### Integration tests

None: no multi-module server behaviour changes.

### Component tests

`SettingsView` story: a `WithoutIndexedDb` state. `RecentlyDeleted` story: an `Unreachable` state.

### End-to-End tests

| File                               | Test (user story)                                                                                                                                  |
| ---------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/online_mode.e2e.spec.ts`      | "a user who opens the app while the server is unreachable is told so, and sees their tasks once it is back" (route the API to abort, then unroute) |
| `e2e/recently_deleted.e2e.spec.ts` | "a user who taps Restore twice gets one restore"; "a user restores a list and every task that can come back does, even when one cannot"            |
| `e2e/online_mode.e2e.spec.ts`      | "a user in a browser without IndexedDB is told Offline Mode is not available there" (reuses Spec 4's no-IDB init script)                           |

### TDD order during implementation

Per DevTask: unit tests red → implementation → green → E2E written and green on the rebuilt stack.

---

## DevTasks

Three DevTasks, stacked as drafts (16 on 15, 17 on 16), UI-first. Each ≤10 production behaviour files.

### DevTask 15: Say when the server cannot be reached, and recover by itself

**Files:** ~6 (`ServerStatus/` ×3, `App.tsx`, `SettingsProvider.tsx`, `TaskList.tsx`) + `e2e/online_mode.e2e.spec.ts`
**Branch:** `feat/online-offline-modes-s6-dt15-server-status`

- [ ] Step 1: Failing unit tests for `ServerStatus`, the retry interval and the TaskList line (commit: `test: expect the API path to say when the server cannot be reached`)
- [ ] Step 2: `ServerStatus`, header slot, retry interval, TaskList line (commit: `feat: show when PSYKL cannot be reached, and retry until it can`)
- [ ] Step 3: E2E "opens the app while the server is unreachable…" (commit: `test: recover from an unreachable server on the online path`)

### DevTask 16: Restore once, and restore every task that can come back

**Files:** ~4 (`useRecentlyDeleted.ts`, `.api.ts`, `.sync.ts`, `RecentlyDeleted.tsx`) + `e2e/recently_deleted.e2e.spec.ts`
**Branch:** `feat/online-offline-modes-s6-dt16-restore-hardening`

- [ ] Step 1: Failing unit tests (unreachable, double tap, partial cascade) (commit: `test: expect Restore to send once and restore every task it can`)
- [ ] Step 2: Implementation (commit: `fix: restore once per tap, and keep restoring past a refused task`)
- [ ] Step 3: E2E (commit: `test: restore journeys on the online path`)

### DevTask 17: Offline Mode is not offered where it cannot work

**Files:** ~2 (`indexedDbAvailable.ts`, `SettingsView.tsx`) + `e2e/online_mode.e2e.spec.ts`
**Branch:** `feat/online-offline-modes-s6-dt17-offline-mode-needs-idb`

- [ ] Step 1: Failing unit tests for the probe and the disabled switch
- [ ] Step 2: Implementation (commit: `feat: disable Offline Mode in a browser without IndexedDB`)
- [ ] Step 3: E2E, and close-out (final DevTask): feature doc with this visual artifact as its Visual Record; CHANGELOG; PROJECT_STATUS and MILESTONE; delete this spec and its visual artifact

---

## Verification (manual)

1. `docker compose up --build`, open `http://localhost:5173`.
2. Stop `service-task` (`docker compose stop service-task`) and reload: ⊘ in the header, "Can't reach PSYKL." in the list. Start it again: within 30 seconds the icon leaves and tasks appear.
3. Delete a list with tasks, open Recently Deleted, double-tap Restore: the list and its tasks come back once.
4. In a private window with site data blocked: Settings shows Offline Mode disabled, "Not available in this browser."

---

## Decisions made during spec drafting

- **S6-1 — One quiet signal, not banners.** An icon in the header slot plus one line where a screen would otherwise be empty. Writes that fail stay silent (Spec 4 operator decision). Shown copy: "Can't reach PSYKL." / label "Can't reach PSYKL" / "Not available in this browser."
- **S6-2 — "Unreachable" means a query in error,** read from the TanStack Query cache, not `navigator.onLine`: a server that is down while the network is up counts too.
- **S6-3 — Retry every 30 seconds while a read is failing,** on top of TanStack's refetch on reconnect and on focus. No polling while reads succeed.
- **S6-4 — The service worker's background sync while off moves to Spec 7.** Spec 7 rebuilds sync on RxDB replication and decides the service worker's role; fixing the old queue's background sync now would be rebuilt there (Priorities: don't spend on the old sync path). Data on test devices is disposable (Decision 19).
- **S6-5 — Restore's in-flight guard lives in the hook,** so any caller is protected, and the button reflects it.

## Open Questions / Risks

- The header icon has no tap action. If the operator wants "tap to retry now", it is one more handler in DevTask 15.
- The App.selection unit test flake (Spec 5 known gap) may show up in CI on these PRs; re-run if so.

## Affected by / Depends on

- Spec 5 ([#162](https://github.com/jonpham/PSYKL-System/pull/162), [#163](https://github.com/jonpham/PSYKL-System/pull/163)) merged first; this branch rebases onto `main` after.
