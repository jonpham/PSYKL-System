---
created_at: 2026-12-02
initiative: online-offline-modes
type: retrospective
scope: per-initiative
release: v0.6.0
issues:
  - https://github.com/jonpham/PSYKL-System/issues/144
  - https://github.com/jonpham/PSYKL-System/issues/135
spec_prs:
  - https://github.com/jonpham/PSYKL-System/pull/150 # Spec 2
  - https://github.com/jonpham/PSYKL-System/pull/154 # Spec 3
  - https://github.com/jonpham/PSYKL-System/pull/158 # Spec 4
  - https://github.com/jonpham/PSYKL-System/pull/162 # Spec 5
  - https://github.com/jonpham/PSYKL-System/pull/164 # Spec 6
  - https://github.com/jonpham/PSYKL-System/pull/169 # Spec 7
---

# Retrospective — `online-offline-modes` (online-only and offline data paths in the PWA)

> Glossary: PWA = Progressive Web App. IDB = IndexedDB. ADR = Architecture Decision Record. E2E = End-to-End test. CI = Continuous Integration.

Seven Specs, opened 2026-10-11 and closed 2026-12-02, released as `v0.6.0`. The PWA now works straight against the server by default, and Offline Mode is a skeleton on RxDB replication.

## Where the design decisions live now

The initiative `DESIGN.md` and `MILESTONE.md` are deleted at this close-out. Its 19 decisions live on here:

| Decisions                                     | Durable home                                                                                              |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| 1, 3 (seam in the hooks, remount)             | ADR-OOM-001                                                                                               |
| 6 (service clients)                           | ADR-OOM-002, sync half superseded by ADR-OOM-006                                                          |
| 2 (TanStack Query online)                     | ADR-OOM-004                                                                                               |
| 5, 13 (preferences in localStorage)           | ADR-OOM-005 (superseded in part by ADR-OOM-006); [`docs/DESIGN.md`](../DESIGN.md) device-preferences rule |
| 10, 15, 16 (server positions, default list)   | ADR-OOM-003                                                                                               |
| 7, 8, 9, 14, 19 (RxDB, Sync Client, boundary) | ADR-OOM-006; the import boundary is enforced in `eslint.config.js`                                        |
| 4, 11, 12, 17, 18                             | The Spec feature docs (`docs/features/*GH144*`, `*GH135*`), Design Decisions sections                     |

## What went well

1. **The online-first re-plan (2026-12-01).** Turning Offline Mode off by default (Spec 5) and hardening the online path (Spec 6) before rebuilding offline meant Spec 7 could be a fresh start with no data migration.
2. **RxDB replaced a lot of hand-rolled code.** The sync queue, replay lock, failed-ops list, broadcast channel and reload guards are gone. Spec 7 needed no server change: full pulls filtered by a client-side checkpoint.
3. **The seam held.** No component changed when the sync store was swapped; hooks see `subscribe`/`getSnapshot` pairs only, and ESLint keeps RxDB inside `services/sync/`.
4. **Real-server tests caught real bugs.** The E2E suite found that the server rejects non-UUID-v7 `Idempotency-Key`s, and that a 30-second retry outlasted the 5-second switch-off flush.

## What went poorly

1. **Stacked DevTask PRs did not each pass on their own.** Splits for the 10-file rule (DevTasks 21/22) left DevTask 21 with 8 red Storybook stories that DevTask 22 rewrote. Only the top of the stack was ever run in full, locally. CI runs only for PRs into `main` or `spec/**`, so the stack had no CI until merge time.
2. **GitHub native PR stacks changed the merge mechanics.** A stack merges through the asynchronous merge endpoint, merging one PR takes every PR below it, and GitHub rebases the PRs above, leaving them in conflict. #169-#171 merged together; the rest needed merge-forward fixes and a temporary CI-only PR (#178).
3. **A lint rule reached too far.** The RxDB import boundary matched `components/*`, so it failed `service-task`, which uses RxJS through NestJS. Local runs linted only `web_client`; CI caught it on the first PR into `main`.
4. **Three Specs of `sync/` work were thrown away.** Specs 1-4 preserved and wrapped the hand-rolled sync path that Spec 7 deleted. The wrapping kept the app working throughout, but Decisions 7 and 8 became moot.

## Known gaps carried forward

From the Spec 7 feature doc: a non-leader tab shows "Sync needs attention" after an edit there until reload; a create the server refuses (4xx) disappears silently with Offline Mode on; purged rows stay in the local store; full pulls grow with the data. The `App.selection` unit test is flaky (about 1 run in 3).

## Proposed AGENTS.md changes

For the operator to accept or reject at close-out:

1. **Every DevTask PR is green on its own.** When a split leaves an intermediate DevTask red, either fold the fix into it or say so in its PR body and gate on the combined CI before merging.
2. **CI on stacked PRs.** Either run `ci.yml` on `pull_request` for every base, or open the stack's top as a draft PR into `main` for CI before merge.
3. **Merging a native stack.** Merge through `PUT /pulls/{n}/merge-async`, bottom-up, pinned with `sha`; after each merge, merge the rebased parent forward into the PRs above instead of force-pushing.
4. **Lint the whole workspace (`pnpm -r lint`) before pushing a root `eslint.config.js` change.**
