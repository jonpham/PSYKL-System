---
status: DONE
issue: GH144
branches:
  - spec/online-offline-modes-s6-online-hardening # Spec integration branch
  - feat/online-offline-modes-s6-dt15-server-status
  - feat/online-offline-modes-s6-dt16-restore-hardening
  - feat/online-offline-modes-s6-dt17-offline-mode-needs-idb
prs:
  - https://github.com/jonpham/PSYKL-System/pull/164 # Spec integration PR
  - https://github.com/jonpham/PSYKL-System/pull/165
  - https://github.com/jonpham/PSYKL-System/pull/166
  - https://github.com/jonpham/PSYKL-System/pull/167
completed_at: 2026-12-01
created_at: 2026-12-01
initiative: online-offline-modes
spec: docs/specs/online-offline-modes/20261201-Spec6-online-hardening.md (deleted at close-out; this doc is the record)
---

# Online Hardening

> Glossary:
>
> - API path = Offline Mode off, the default since Spec 5.
> - IDB = IndexedDB, the browser's local database.
> - TanStack Query = `@tanstack/react-query`, the in-memory server cache the API path reads through.
> - E2E = End-to-End test (Playwright against the Docker Compose stack).

## User Story

As a PSYKL user on the default online path, I can tell when the server cannot be reached, nothing I see pretends to be empty when it is only unreachable, and Restore and the Offline Mode switch behave the same however I tap them or whatever browser I use.

## Features

1. [#144](https://github.com/jonpham/PSYKL-System/issues/144): **PSYKL says when it cannot reach the server.** A quiet ⊘ in the header ("Can't reach PSYKL. Retry") while any read fails; tapping it retries at once. Failed reads also retry every 30 seconds, on reconnect and on returning to the app.
2. **No misleading empty screens.** The task list and Recently Deleted say "Can't reach PSYKL." instead of "Failed to load tasks" or "Nothing deleted in the last 30 days."
3. **Restore sends once,** however many taps; the button is disabled while its restore is with the server.
4. **A list restore brings back every task it can,** even when the server refuses one; the refused task stays in Recently Deleted.
5. **Offline Mode is not offered where it cannot work.** In a browser where IDB cannot open, the switch cannot be turned on ("Not available in this browser."); a device already on it can still turn it off.

## Visual Record

**1. Header when the server cannot be reached (API path).** The slot the sync control uses with Offline Mode on holds one quiet icon. Nothing shows while the server answers.

```text
Server answers (unchanged)                  Server cannot be reached
┌───────────────────────────────────────┐   ┌───────────────────────────────────────┐
│ ☰ PSYKL        Tasks              ⋯   │   │ ☰ PSYKL        Tasks          ⊘   ⋯   │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
                                                        ⊘ = "Can't reach PSYKL. Retry" (tap retries now)
```

**2. Screens with nothing to show yet.** Instead of an empty list or "Failed to load tasks", one line. Anything already on screen stays.

```text
┌ Tasks ────────────────────────────────┐   ┌ Recently Deleted ─────────────────────┐
│                                       │   │                                       │
│   Can't reach PSYKL.                  │   │   Can't reach PSYKL.                  │
│                                       │   │                                       │
└───────────────────────────────────────┘   └───────────────────────────────────────┘
  (was: "Failed to load tasks")               (was: "Nothing deleted in the last 30 days.")
```

**3. Recently Deleted, Restore.** The button is disabled while its restore is with the server, so a second tap sends nothing.

```text
│ ☐ Milk                 task     30d  [Restore]  │  → tap →  │ ☐ Milk   task   30d  [Restore] (dimmed) │  → row leaves
```

**4. Settings in a browser without IDB.** Offline Mode cannot work there, so the switch says so instead of breaking the app.

```text
┌ Settings ─────────────────────────────────┐
│ Data                                      │
│   Offline Mode              [ ──○ Off ]   │  ← disabled
│   Not available in this browser.          │
└───────────────────────────────────────────┘
```

**State storyboard**

| State                              | What the user sees                                                                                     | How they got here                        |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| Server answers                     | Unchanged: no icon in the header.                                                                      | Normal use                               |
| Server unreachable, data on screen | ⊘ in the header (tap to retry); lists and tasks stay.                                                  | Network dropped, or the server went down |
| Server unreachable, nothing loaded | ⊘ in the header; "Can't reach PSYKL." where the list or Recently Deleted would be.                     | Opened the app while unreachable         |
| Server back                        | ⊘ leaves and the screens fill in by themselves, within 30 seconds or on returning to the app.          | Connection or server recovered           |
| Restore pressed                    | Restore dims until the server answers; then the row leaves (or stays if refused).                      | Tapped Restore, once or several times    |
| Restore a list with a refused task | The list and every task the server accepts come back; only the refused task stays in Recently Deleted. | One task cannot be restored              |
| Browser without IDB                | Offline Mode off and disabled: "Not available in this browser."                                        | Private browsing or blocked site data    |

Built as planned, with tap-to-retry on the header icon (operator, 2026-12-01).

## Verification Steps

**Associated E2E tests:**

- `e2e/online_mode.e2e.spec.ts`:
  - "a user who opens the app while the server is unreachable is told so, and sees their tasks once it is back"
  - "a user in a browser without IndexedDB is told Offline Mode is not available there"
- `e2e/recently_deleted.e2e.spec.ts`:
  - "a user who taps Restore twice gets one restore"
  - "a user restores a list and every task that can come back does, even when one cannot"

**Manual verification**

_Setup / Preconditions_ — `pnpm install && pnpm verify:prepare && docker compose up --build`.

_Steps_

1. Open `http://localhost:5173`, then `docker compose stop service-task` and reload: ⊘ in the header, "Can't reach PSYKL." in the list.
2. `docker compose start service-task`, tap ⊘: it leaves and the tasks appear (or wait up to 30 seconds).
3. Delete a list with tasks, open Recently Deleted, double-tap Restore: the list and its tasks come back once.
4. In a private window with site data blocked: Settings shows Offline Mode disabled, "Not available in this browser."

_Expectation_ — an unreachable server is named, recovery needs no reload, and Restore and the switch cannot be pushed into a broken state.

## Affected Components

- `components/web_client`:
  - `src/components/ServerStatus/` (new): the header icon; `useServerUnreachable()` reads the TanStack Query cache
  - `src/components/SettingsProvider/apiQueryClient.ts` (new): `createApiQueryClient()`, retrying failed reads every 30 seconds
  - `src/App.tsx`: `ServerStatus` in the header slot with Offline Mode off
  - `src/components/TaskList/TaskList.tsx`: "Can't reach PSYKL." with nothing to show
  - `src/hooks/useRecentlyDeleted.ts`, `.api.ts`, `.sync.ts`: `restoring` and `unreachable`; one restore per item; a list restore tries every task
  - `src/components/RecentlyDeleted/RecentlyDeleted.tsx`: the unreachable line; Restore disabled while restoring
  - `src/preferences/indexedDbAvailable.ts` (new): `canOpenIndexedDb()`
  - `src/components/SettingsView/SettingsView.tsx`: the switch is withheld without IDB
- `e2e`: `online_mode.e2e.spec.ts`, `recently_deleted.e2e.spec.ts`

## Design Decisions

- **S6-1 — One quiet signal, not banners:** an icon in the header slot and one line where a screen would be empty. Writes that fail stay silent (Spec 4 operator decision).
- **S6-2 — "Unreachable" means a query in error,** not `navigator.onLine`: a server that is down while the network is up counts.
- **S6-3 — Retry every 30 seconds while a read fails,** on top of TanStack's refetch on reconnect and focus; answered reads are never polled.
- **S6-4 — The service worker's background sync while off moved to Spec 7,** which rebuilds sync and decides the service worker's role.
- **S6-5 — Restore's in-flight guard lives in the hook,** so any caller is protected; the button reflects it.
- **Tap to retry** (operator, 2026-12-01): the header icon refetches every read on screen.
- **Process:** DevTask PRs stacked as drafts (16 on 15, 17 on 16). A Storybook fix for DevTask 15 was merged forward into 16 and 17 rather than force-pushed.
- **Known gaps:**
  - The navigation's lists still come up empty while the server is unreachable; the header icon is the signal there.
  - `App.selection` "opens the list name for renaming only while selecting" still fails about one run in three (Spec 5 known gap).
  - No Storybook story for the disabled switch: the probe's answer is cached per page, so it is covered by unit and E2E tests instead.

## Change Log

| Date       | PR                                                       | Summary                                                                 |
| ---------- | -------------------------------------------------------- | ----------------------------------------------------------------------- |
| 2026-12-01 | [#165](https://github.com/jonpham/PSYKL-System/pull/165) | DevTask 15: say when PSYKL cannot be reached, and recover by itself     |
| 2026-12-01 | [#166](https://github.com/jonpham/PSYKL-System/pull/166) | DevTask 16: restore once, and restore every task that can come back     |
| 2026-12-01 | [#167](https://github.com/jonpham/PSYKL-System/pull/167) | DevTask 17: Offline Mode is not offered where it cannot work; close-out |
