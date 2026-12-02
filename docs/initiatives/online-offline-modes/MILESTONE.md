# Milestone `online-offline-modes` — Online-only and Offline data paths in the PWA

**Status:** In progress — design APPROVED 2026-11-11; Spec 1 done ([feature doc](../../features/%5B20261111%5DGH144_data-mode-seam.md)); Spec 2 done ([feature doc](../../features/%5B20261113%5DGH144_server-positions-default-list.md)); Spec 3 done ([feature doc](../../features/%5B20261114%5DGH144_online-only-lists-tasks.md)); Spec 4 done ([feature doc](../../features/%5B20261117%5DGH144_online-only-surfaces.md)); Specs 5-7 re-planned online-first by Decisions 17-19 (approved 2026-12-01); Spec 5 done ([feature doc](../../features/%5B20261201%5DGH144_online-by-default.md)); Spec 6 done ([feature doc](../../features/%5B20261201%5DGH144_online-hardening.md)); Spec 7 done ([feature doc](../../features/%5B20261202%5DGH135_offline-sync-rxdb.md)); initiative close-out next
**Design doc:** [`DESIGN.md`](DESIGN.md)
**Effort:** M-L (seven Specs; one server Spec, six client; Spec 7 needed no replication endpoint)
**Opened:** 2026-10-11
**Issues:** [#144](https://github.com/jonpham/PSYKL-System/issues/144), [#135](https://github.com/jonpham/PSYKL-System/issues/135)

> **Glossary** (each doc carries its own, per [`AGENTS.md`](../../../AGENTS.md) → Design Doc Discipline):
>
> - PWA = Progressive Web App.
> - IDB = IndexedDB, the browser's local database.
> - Offline Mode = the user setting choosing between the IDB + sync path (`true`, RxDB replication from Spec 7) and the online-only path (`false`). Default on through Spec 4, off from Spec 5 (Decision 17).

## Description

Give the PWA a second, online-only data path so the server's canonical data can be viewed without the local store, and isolate sync so the rest of the app does not know it exists.

## Scope

1. A Settings-level **Offline Mode** toggle; default on through Spec 4, off from Spec 5 (Decision 17).
2. A seam in each `use{Entity}()` hook choosing the sync or API implementation.
3. Server-assigned list positions and a server-ensured default list, so the online path needs neither on the client.
4. An online-only implementation over TanStack Query.
5. The online path hardened before offline is rebuilt (Decision 18).
6. Offline rebuilt on RxDB (Dexie storage engine) with RxDB replication replacing the hand-rolled queue, fresh start with no migration, sync code behind `services/` (Decisions 9, 19; #135).

## Success Criteria

- Through Spec 4, with Offline Mode on, behaviour is identical to before the initiative. From Spec 7, the rebuilt offline path syncs through RxDB replication and its Sync screen matches its approved visual artifact.
- With Offline Mode off, Lists, Tasks, and Recently Deleted read and write the server directly and the app never opens the sync queue.
- No file under `hooks/` (other than `*.sync.ts`) or `components/` (other than the sync surfaces) imports `sync/`.
