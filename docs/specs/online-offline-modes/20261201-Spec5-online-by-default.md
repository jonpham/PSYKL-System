---
status: TODO
issue: GH144
pr:
completed_at:
created_at: 2026-12-01
initiative: online-offline-modes
spec_number: 5
devtasks_total: 1
devtasks_complete: 0
honors_decisions:
  - 5
  - 11
  - 17
---

# Offline Mode Off by Default — Implementation Spec

---

**Date:** 2026-12-01
**Initiative:** `online-offline-modes`
**Spec:** 5/7 in initiative (after the 2026-12-01 online-first re-plan, draft Decisions 17-19)
**Spec User Story:** _As a PSYKL user opening the app for the first time, I work straight against the server, so what I see is what the server holds while offline sync is rebuilt._
**Status:** see frontmatter
**Time-box:** half a day
**Reads from:** [`docs/initiatives/online-offline-modes/DESIGN.md`](../../initiatives/online-offline-modes/DESIGN.md) Decisions appendix.

> Glossary: IDB = IndexedDB, the browser's local database. API path = Offline Mode off: the server is the source of truth. Sync path = Offline Mode on: IDB plus the sync queue. E2E = End-to-End test (Playwright against the Docker Compose stack).

---

## Overview

Flip Offline Mode's default from on to off (Decision 17). The only production change is `readOfflineMode()` in `components/web_client/src/preferences/offlineMode.ts`: an absent value, and storage that throws, now read as off. A stored choice in either position is kept, because `writeOfflineMode()` already stores `"true"` and `"false"` alike. Everything a user sees with Offline Mode off shipped in Specs 3-4.

Most of the work is in the E2E suite. Run against the flipped default (2026-12-01, locally): **83 passed, 16 failed, 3 skipped.** Every failure is a test that assumes the sync path; none is an API-path bug. Those tests opt into Offline Mode explicitly, and the general suite keeps running against the default, which is now the API path.

No server change; no schema change.

---

## Data Model

No schema changes. `localStorage['psykl:offline-mode']` keeps its meaning; only the value of a missing key changes.

## API (if applicable)

No API surface.

## Visual Artifact

[`20261201-Spec5-online-by-default-visual-artifact.md`](20261201-Spec5-online-by-default-visual-artifact.md): the switch starts off on first open; every other surface is Spec 4's Offline Mode off.

---

## Implementation Components

### `components/web_client/`

- `src/preferences/offlineMode.ts`: `readOfflineMode()` returns `localStorage.getItem(KEY) === 'true'`, and `false` when storage throws. Update the doc comment ("Defaults to off").

### `e2e/`

- `helpers/isolated-test.ts`: a fixture option `offlineMode: boolean | undefined` (default `undefined` = the app default). When set, the `context` gets an init script that writes `psykl:offline-mode` before the app loads.
- `helpers/multi-device.ts`: devices it opens through `browser.newContext()` take the same option, so multi-device sync tests can opt in.
- Sync-path tests opt in with `test.use({ offlineMode: true })` (or the multi-device option). The 16 failures, by file:

| File                                 | Failing tests                                                                          | Change                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `settings.e2e.spec.ts`               | "a user sees Offline Mode on by default"; the two tests that turn the switch off       | Renamed "a user sees Offline Mode off by default" (`aria-checked="false"`). The two switch-off tests opt into Offline Mode on.                   |
| `navigation.e2e.spec.ts`             | "…sees every place they can go"; "…sees at a glance whether their changes have synced" | Both opt into Offline Mode on; they describe the sync path's navigation and status. `online_mode.e2e.spec.ts` already covers the off navigation. |
| `task_list_layout.e2e.spec.ts`       | "…sync and list options controls aligned with task rows"                               | Opts into Offline Mode on (the sync control exists only there).                                                                                  |
| `sync_view.e2e.spec.ts`              | all 3                                                                                  | Describe-level opt-in.                                                                                                                           |
| `offline_pressure.e2e.spec.ts`       | both (open their own contexts)                                                         | Opt in through the multi-device option or a context init script.                                                                                 |
| `task_list-offline-sync.e2e.spec.ts` | 5 (multi-device)                                                                       | Opt in through the multi-device option.                                                                                                          |

---

## Test Plan

### Static Analysis

No new rules.

### Unit tests

| File                                                                       | What it asserts                                                                                                                        |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `src/preferences/__tests__/offlineMode.unit.test.ts`                       | Nothing stored reads **off**; `"true"` reads on; `"false"` reads off; storage that throws reads off. (Existing default case inverted.) |
| `src/components/SettingsProvider/__tests__/SettingsProvider.unit.test.tsx` | "defaults Offline Mode on when nothing is stored" becomes "…off…"                                                                      |

### Integration tests

None: no multi-module behaviour changes.

### Component tests

`SettingsView` stories keep their explicit switch positions; no change unless a story relies on the default (checked during the DevTask).

### End-to-End tests

| File                   | What it asserts                                                                                                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `settings.e2e.spec.ts` | "a user sees Offline Mode off by default"; new: "a user who turns Offline Mode on keeps that choice after reloading" (the stored on position survives the new default) |
| the six files above    | still pass, opted into Offline Mode on                                                                                                                                 |
| the rest of the suite  | passes unchanged against the new default: 83 tests that already pass on the API path                                                                                   |

### TDD order during implementation

1. Unit: invert the default cases in `offlineMode.unit.test.ts` and `SettingsProvider.unit.test.tsx` → watch them fail → flip `readOfflineMode()` → green.
2. E2E: add the `offlineMode` fixture option and the multi-device option; opt the sync-path tests in; rename the default test and add the "turns it on and keeps it" test → full suite green.

---

## DevTasks

This Spec contains 1 DevTask.

### DevTask 14: Open on the API path unless the user chose Offline Mode

**Files:** 9 production behaviour files (1 in `src/`, 8 in `e2e/`), plus 2 unit test files
**Branch:** `feat/online-offline-modes-s5-dt14-online-by-default`
**PR:** _filled once opened_
**Affected:** `components/web_client/src/preferences/offlineMode.ts`; `e2e/helpers/isolated-test.ts`, `e2e/helpers/multi-device.ts`, `e2e/settings.e2e.spec.ts`, `e2e/navigation.e2e.spec.ts`, `e2e/task_list_layout.e2e.spec.ts`, `e2e/sync_view.e2e.spec.ts`, `e2e/offline_pressure.e2e.spec.ts`, `e2e/task_list-offline-sync.e2e.spec.ts`; the two unit test files.

**Steps:**

- [ ] Step 1: Failing unit tests for the off default (commit: `test: expect Offline Mode off when nothing is stored`)
- [ ] Step 2: Flip `readOfflineMode()` (commit: `feat: open on the API path unless the user chose Offline Mode`)
- [ ] Step 3: E2E: `offlineMode` fixture and multi-device option; sync-path tests opt in; default test renamed; "turns it on and keeps it" added; full suite green (commit: `test: run the sync-path journeys with Offline Mode on`)
- [ ] Step 4 (final DevTask): feature doc `docs/features/[20261201]GH144_online-by-default.md` with the visual artifact as its Visual Record; correct Decision 17's text (see below); CHANGELOG; PROJECT_STATUS and MILESTONE; delete this spec and its visual artifact (commit body bullets only)

---

## Verification (manual)

1. `pnpm install && pnpm verify:prepare && docker compose up --build`
2. In a fresh browser profile open `http://localhost:5173`: Settings shows Offline Mode off; no sync control in the header, no Sync in the navigation.
3. Turn Offline Mode on, reload: it stays on. Turn it off, reload: it stays off.
4. `pnpm verify:e2e:up && pnpm test:e2e`: all green.

---

## Decisions made during spec drafting

- **S5-1: The general E2E suite runs against the default (the API path); sync-path tests opt in.** This matches the product's default, and keeps the sync-path tests as they are until Spec 7 rebuilds offline.
- **S5-2: Opt-in goes through one fixture option,** applied as an init script before the app loads, not by clicking the switch, so each test stays about its own journey.
- **S5-3: Storage that throws reads as off.** A browser that blocks `localStorage` most likely blocks IDB too, and the API path is the one that works without IDB.
- **Correction to Decision 17's draft text:** it says today only an explicit off is stored. In fact `writeOfflineMode()` stores both positions, so a user who turned the switch on keeps it on with no extra work. The DESIGN.md text is corrected in Step 4.

## Open Questions / Risks

- A device that used Specs 1-4 without touching the switch moves to the API path, and changes left in its sync queue are not sent until the user turns Offline Mode on (accepted under Decision 17; data is disposable per Decision 19). A background sync the service worker already registered may still send them (Spec 4 known gap; Spec 6).
- The 16-failure list comes from one local run; a flaky test could hide another sync-path assumption. The full suite runs in CI on the PR.

## Affected by / Depends on

- Specs 3-4 (merged): the API path and the Offline Mode off surfaces.
- Draft Decisions 17-19 awaiting operator approval.
