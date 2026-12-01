---
status: DONE
issue: GH144
branches:
  - spec/online-offline-modes-s5-online-by-default # Spec integration branch
  - feat/online-offline-modes-s5-dt14-online-by-default
prs:
  - https://github.com/jonpham/PSYKL-System/pull/162 # Spec integration PR
  - https://github.com/jonpham/PSYKL-System/pull/163
completed_at: 2026-12-01
created_at: 2026-12-01
initiative: online-offline-modes
spec: docs/specs/online-offline-modes/20261201-Spec5-online-by-default.md (deleted at close-out; this doc is the record)
---

# Offline Mode Off by Default

> Glossary:
>
> - IDB = IndexedDB, the browser's local database.
> - Offline Mode on = the sync path (IDB + sync queue). Offline Mode off = the API path (the server, with an in-memory cache).
> - E2E = End-to-End test (Playwright against the Docker Compose stack).

## User Story

As a PSYKL user opening the app for the first time, I work straight against the server, so what I see is what the server holds while offline sync is rebuilt.

## Features

1. [#144](https://github.com/jonpham/PSYKL-System/issues/144): **Offline Mode starts off** (Decision 17). A device with nothing stored opens on the API path, with no sync control and no Sync item.
2. **A choice is kept.** A user who turned Offline Mode on or off keeps that position; both are stored.
3. **A browser that blocks storage opens off,** the path that needs no IDB.

## Visual Record

The only surface that changes is the position the switch starts in. Every other surface is the one Spec 4 shipped for Offline Mode off.

```text
Before (Specs 1-4)                          After (Spec 5)
┌ Settings ─────────────────────────┐       ┌ Settings ─────────────────────────┐
│ Data                              │       │ Data                              │
│   Offline Mode      [ ●── On ]    │       │   Offline Mode      [ ──○ Off ]   │
│   Keep a copy on this device and  │       │   Keep a copy on this device and  │
│   sync when online.               │       │   sync when online.               │
└───────────────────────────────────┘       └───────────────────────────────────┘
  first open, nothing stored                  first open, nothing stored
```

| State                                 | What the user sees                                                                                                                                  | How they got here                                    |
| ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| First open                            | Offline Mode **off**. Lists and tasks come straight from the server; no sync control, no Sync item.                                                 | New device or browser, nothing stored                |
| Chose off earlier                     | Off, as before.                                                                                                                                     | Turned the switch off in Specs 3-4                   |
| Chose on                              | **On**, as before: the sync path, sync control and Sync item.                                                                                       | Turned the switch on                                 |
| Existing device that never touched it | Off. Changes left in its sync queue are not shown; they go out if the user turns Offline Mode on (or through a background sync registered earlier). | Used the app in Specs 1-4 without opening the switch |
| Browser that blocks storage           | Off (was on). The choice applies until reload, then reads off again.                                                                                | Private browsing or blocked site data                |

Built as planned. No new copy.

## Verification Steps

**Associated E2E tests:**

- `e2e/settings.e2e.spec.ts`:
  - "a user sees Offline Mode off by default"
  - "a user who turns Offline Mode on keeps that choice after reloading"

**Manual verification**

_Setup / Preconditions_ — `pnpm install && pnpm verify:prepare && docker compose up --build`.

_Steps_

1. In a fresh browser profile open `http://localhost:5173`: Settings shows Offline Mode off; no sync control in the header, no Sync in the navigation.
2. Turn Offline Mode on and reload: it stays on, with the sync control back.
3. Turn it off and reload: it stays off.

_Expectation_ — a new device works against the server; a stored choice survives reloads.

## Affected Components

- `components/web_client`:
  - `src/preferences/offlineMode.ts`: `readOfflineMode()` reads on only for a stored `"true"`
  - Unit tests and the `SettingsView` story that relied on the old default now set Offline Mode explicitly
- `e2e`:
  - `helpers/isolated-test.ts`: an `offlineMode` fixture option and `startWithOfflineMode(context, on)`
  - `helpers/multi-device.ts`: devices start with Offline Mode on (`offlineMode: false` to override)
  - `settings`, `navigation`, `sync_view`, `task_list_layout` specs: sync-path journeys opt into Offline Mode on

## Design Decisions

- **S5-1 — The general E2E suite runs against the default (the API path); sync-path journeys opt in.**
- **S5-2 — Opt-in is an init script that seeds the setting before the app loads,** and only when nothing is stored, so a choice made through the switch survives a reload.
- **S5-3 — Storage that throws reads as off:** a browser that blocks `localStorage` most likely blocks IDB too.
- **Multi-device helpers start devices with Offline Mode on:** every caller is a sync journey, so `offline_pressure` and `task_list-offline-sync` needed no change.
- **Known gaps:**
  - A device that used Specs 1-4 without touching the switch moves to the API path; changes left in its sync queue wait until Offline Mode is turned on (accepted under Decisions 17 and 19).
  - `App.selection` "opens the list name for renaming only while selecting" fails about one run in three, with or without this change; not addressed here.

## Change Log

| Date       | PR                                                       | Summary                                                                        |
| ---------- | -------------------------------------------------------- | ------------------------------------------------------------------------------ |
| 2026-12-01 | [#163](https://github.com/jonpham/PSYKL-System/pull/163) | DevTask 14: open on the API path unless the user chose Offline Mode; close-out |
