---
created_at: 2026-12-16
workflow: lightweight
target: production
branch: feature/refactor-app-navigation
status: APPROVED
---

# App view refactor — one view per destination

## Intent

`App.tsx` mixes navigation with to-do list state. Separate them so each destination's behaviour can be read and debugged on its own, without the sync / local-database plumbing in the way. Part of the operator's top-down post-milestone refactor (`main.tsx` → `Root.tsx` → `App.tsx`).

- **Goal:** App owns navigation only. Each destination is a view under `src/views/` that owns its own state and its own header.
- **Non-goals:** no user-visible change; no data-path, hook, or API change; the tokens-in-stories gap stays open.
- **Anti-goal:** hidden plumbing (contexts, portals) that makes the header harder to trace than today.

## Approaches

| Approach                         | Trade-off                                                                                                                                               |
| -------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Header slot (context/portal)  | Header fixed in the shell; costs ~30 lines of plumbing, an extra render, a possible flash                                                               |
| B. Each view renders `AppShell`  | Self-contained views; sidebar remounts every navigation, loses open state and focus                                                                     |
| **C. View renders `ViewHeader`** | **Picked by the operator.** One render, nothing remounts, same DOM as today; nothing forces a view to include a header (a unit test per view covers it) |

## Design

| Piece                                | Responsibility                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/AppShell/ViewHeader/`    | `title`, `onRenameTitle?`, `destination` (CSS hook `data-destination`); children are the header actions                                                  |
| `components/AppShell/`               | Sidebar, backdrop, `<main>` content frame, `{children}`; opens the default list (`useDefaultActiveList`). Drops `title`, `headerAction`, `onRenameTitle` |
| `components/HeaderStatus/`           | Header status shared by Tasks and Sync: `HeaderSyncStatus` with Offline Mode on, `ServerStatus` with it off                                              |
| `views/TasksView/` (`list`, default) | Active list title, selection mode, Done Selecting, rename, completed count, `ListMenu`, `DeleteListDialog`, `TaskList`                                   |
| `views/ListsView/`                   | Replaces `components/ListsPage`; owns "creating" and the New List ➕; opens a list with `useOpenList` (no prop)                                          |
| `hooks/useListNavigation.ts`         | `useOpenList` (set active list + go to it; sidebar and Lists view), `useDefaultActiveList` (PR #180 review)                                              |
| `views/RecentlyDeletedView/`         | Replaces `components/RecentlyDeleted` (no `open` prop)                                                                                                   |
| `views/SettingsView/`                | Moved from `components/SettingsView`                                                                                                                     |
| `views/SyncView/`                    | Absorbs `components/SyncDestination` and `components/SyncView`; no `open` prop, reads sync state on mount                                                |
| `App.tsx`                            | `/sync` redirect with Offline Mode off, `AppShell` + switch on destination (no active-list code)                                                         |
| `components/AppProvider/`            | Renamed from `SettingsProvider` (it also supplies Service Clients and the query cache)                                                                   |

- `task-ui-slot` is deleted with its one App unit test.
- State that reset "on leaving the list" (selection, delete question) now resets by unmount; App's reset effect goes away.
- Recently Deleted and Sync are no longer pre-mounted; their state loads when opened. Accepted.

## Constraints

- E2E suite unchanged and green throughout — it is the guard that behaviour did not move.
- TDD: each view's unit test or story is written (and failing) before the view exists; App unit tests move into the view tests.
- One branch, one PR. Mostly moves; the PR body notes it exceeds the 10-file DevTask guide.
