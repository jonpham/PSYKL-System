# App View Refactor Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** App owns navigation only; each destination is a view under `src/views/` that owns its state and renders its own header.

**Architecture:** `AppShell` keeps the sidebar and content frame. A new `ViewHeader` (props + children) is rendered by each view as its first child, which is the DOM position the header already has. Views are moved one at a time, so the app is green after every task.

**Tech Stack:** React 19, Vitest + Testing Library, Storybook 8 test-runner, Playwright.

**Spec:** [`design.md`](design.md)

All paths below are relative to `components/web_client/src/` unless they start with `e2e/` or `docs/`.

## Global Constraints

- No user-visible change. `e2e/` is not edited; the full E2E suite stays green.
- Accessible names do not change (`'Done selecting'`, `'List options'`, `'New List'`, `'Sync clear'`, region `'Recently Deleted'`, heading texts `'Recently Deleted' | 'Settings' | 'Lists' | 'Sync'`, list title fallback `'Tasks'`).
- UI Component folder layout per AGENTS.md: `<Name>.tsx`, `index.ts`, `__tests__/`. Views live in `src/views/<Name>View/`.
- Tests use Arrange / Act / Assert. A moved test keeps its assertions; only imports, render target and describe name change.
- Commit headers use `refactor:` and describe the code change; doc updates go in the body. Every commit ends with `Claude-Session: https://claude.ai/code/session_018vGitZ56hpA4EURaSiNGNp`.
- Command prefix: `PATH=/Users/jp/.nvm/versions/node/v24.21.0/bin:$PATH; export PATH`. Unit runs: `pnpm --filter web_client exec vitest run <path>`.

## Review Focus

1. Navigating away from the list while selecting, then back → selection mode is off (was App's reset effect; now unmount). Test in Task 8.
2. Opening Delete List, navigating away, then back → no dialog. Test in Task 8.
3. The `list` header grid (`data-destination='list'`) keeps its three columns → `ViewHeader` sets `data-destination`. Test in Task 2.
4. Offline Mode off, `/sync` visited → still redirected to the list (stays in App). Existing `App.offline-mode` tests guard it.
5. Recently Deleted and Sync now mount on open; first paint must not throw before their data loads. Covered by their view tests rendering from cold.

---

### Task 0: Commit the operator's `RecentlyDeleted` `open` removal

**Files:** `App.tsx`, `components/RecentlyDeleted/**` (already modified in the working tree).

- [ ] **Step 1:** Run `vitest run src/components/RecentlyDeleted src/__tests__`. Expected: PASS.
- [ ] **Step 2:** Commit: `refactor: render Recently Deleted only while it is the destination`.

### Task 1: Rename `SettingsProvider` → `AppProvider`

**Files:** `git mv components/SettingsProvider components/AppProvider`; rename `SettingsProvider.tsx` → `AppProvider.tsx`, `__tests__/SettingsProvider.unit.test.tsx` → `AppProvider.unit.test.tsx`. Update imports in `Root.tsx` and the 9 importers listed by `grep -rl SettingsProvider src` (tests, stories, hook doc comments).

**Interfaces:** Produces `export function AppProvider({ children }: { children: ReactNode })` from `components/AppProvider`.

- [ ] **Step 1:** Rename the test file and change its import and describe to `AppProvider`. Run it. Expected: FAIL, cannot resolve `../AppProvider`.
- [ ] **Step 2:** Move and rename the component; update its doc comment's first line to "Supplies device settings, the Service Clients, and the query cache, and owns the data-path switch." Update every importer.
- [ ] **Step 3:** `grep -rn SettingsProvider src` → no output. Run `vitest run unit.test`. Expected: PASS.
- [ ] **Step 4:** Commit `refactor: rename SettingsProvider to AppProvider`.

### Task 2: `ViewHeader`; `AppShell` drops header props

**Files:**

- Create: `components/AppShell/ViewHeader/{ViewHeader.tsx,index.ts,__tests__/ViewHeader.unit.test.tsx}`
- Modify: `components/AppShell/AppShell.tsx`, `components/AppShell/__tests__/AppShell.stories.tsx`, `App.tsx`

**Interfaces:**

```ts
interface ViewHeaderProps {
  children?: ReactNode; // header actions
  destination: Destination; // from hooks/useDestination; sets data-destination
  onRenameTitle?: (title: string) => void;
  title: string;
}
export function ViewHeader(props: ViewHeaderProps): JSX.Element;
```

Renders `<div className="psykl-app-shell__content-header" data-destination={destination}>` with `EditableTitle` when `onRenameTitle` is set, else `<h2>`, then `children`. `AppShellProps` becomes `{ children; showSync? }`.

- [ ] **Step 1:** Write `ViewHeader.unit.test.tsx`:
  - `'shows the title as a heading'` → `getByRole('heading', { name: 'Lists' })`.
  - `'offers the title for renaming when the view allows it'` → with `onRenameTitle`, no `heading` with that name as plain `h2`; the `EditableTitle` control is present (query it the way `App.selection` test 2 does).
  - `'places the view’s actions in the header'` → child `<button>New List</button>` is inside the header element.
  - `'marks the header with its destination'` → `container.querySelector('[data-destination="list"]')` not null.
- [ ] **Step 2:** Run it. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement `ViewHeader`. Remove the header `div` and the three props from `AppShell`. In `App.tsx`, render `<ViewHeader destination={destination} title={title} onRenameTitle={…}>{headerAction}</ViewHeader>` as the first child of `AppShell`. Update the AppShell story args (drop `title`, put a `ViewHeader` in `children`).
- [ ] **Step 4:** Run `vitest run unit.test`. Expected: PASS.
- [ ] **Step 5:** Commit `refactor: move the content header out of AppShell into ViewHeader`.

### Task 3: `HeaderStatus`

**Files:** Create `components/HeaderStatus/{HeaderStatus.tsx,index.ts,__tests__/HeaderStatus.unit.test.tsx}`; modify `App.tsx`.

**Interfaces:** `export function HeaderStatus(): JSX.Element` — reads `useUserSettings().offlineMode` and `useDestination()`; Offline Mode on → `<HeaderSyncStatus active={destination === 'sync'} onOpen={() => goTo('sync')} />`, off → `<ServerStatus />`.

- [ ] **Step 1:** Tests: `'shows the sync status with Offline Mode on'` (wrap in `AppProvider` with Offline Mode on the way `SettingsView.offline-mode` test sets it; expect button `'Sync clear'`); `'shows the server status with Offline Mode off'` (expect no `'Sync clear'`, and the `ServerStatus` element as its own test finds it).
- [ ] **Step 2:** Run. Expected: FAIL, module not found.
- [ ] **Step 3:** Implement; replace the ternary in `App.tsx` with `<HeaderStatus />`.
- [ ] **Step 4:** `vitest run unit.test`. Expected: PASS. Commit `refactor: share the header status between Tasks and Sync`.

### Task 4: `RecentlyDeletedView`

**Files:** `git mv components/RecentlyDeleted views/RecentlyDeletedView`; rename files `RecentlyDeleted*` → `RecentlyDeletedView*`; modify `App.tsx`.

**Interfaces:** `export function RecentlyDeletedView(): JSX.Element` — `<><ViewHeader destination="recently-deleted" title="Recently Deleted" /> …existing body…</>`.

- [ ] **Step 1:** Rename the test files, point them at `RecentlyDeletedView`, and add to `RecentlyDeletedView.unit.test.tsx`: `'shows its own header'` → `findByRole('heading', { name: 'Recently Deleted' })`. Run. Expected: FAIL.
- [ ] **Step 2:** Move, rename, add the header. In `App.tsx` render `<RecentlyDeletedView />` and drop `'recently-deleted'` from App's title and header logic. Story title `PSYKL/Views/RecentlyDeletedView`.
- [ ] **Step 3:** `vitest run unit.test`. Expected: PASS. Commit `refactor: Recently Deleted becomes a view with its own header`.

### Task 5: `SettingsView` moves to `views/`

**Files:** `git mv components/SettingsView views/SettingsView`; modify `App.tsx`, importers.

- [ ] **Step 1:** In `SettingsView.unit.test.tsx` add `'shows its own header'` → heading `'Settings'`; update import paths. Run. Expected: FAIL.
- [ ] **Step 2:** Move; add `<ViewHeader destination="settings" title="Settings" />`; remove `'settings'` from App's title and header logic.
- [ ] **Step 3:** `vitest run unit.test`. Expected: PASS. Commit `refactor: Settings becomes a view with its own header`.

### Task 6: `SyncView` absorbs `SyncDestination`

**Files:** `git mv components/SyncView views/SyncView/SyncStateLine` (rename `SyncView*` → `SyncStateLine*`, story title `PSYKL/Views/SyncView/SyncStateLine`); create `views/SyncView/{SyncView.tsx,index.ts,__tests__/SyncView.unit.test.tsx}`; delete `components/SyncDestination/`; modify `App.tsx`.

**Interfaces:** `SyncStateLine({ state }: { state: SyncState })` is the old presentational `SyncView`, unchanged. `export function SyncView(): JSX.Element` → `<><ViewHeader destination="sync" title="Sync"><HeaderStatus /></ViewHeader><SyncStateLine state={useSyncState()} /></>`.

- [ ] **Step 1:** New `SyncView.unit.test.tsx`: `'shows its own header with the sync status'` → heading `'Sync'` and button `'Sync clear'` (Offline Mode on, `stopFakeSync` in `afterEach`). Run. Expected: FAIL.
- [ ] **Step 2:** Move the presentational component; write `SyncView`; in `App.tsx` render `{offlineMode && destination === 'sync' ? <SyncView /> : null}` and drop `'sync'` from App's title and header logic. Delete `SyncDestination`.
- [ ] **Step 3:** `vitest run unit.test`. Expected: PASS. Commit `refactor: Sync becomes a view; drop the always-mounted SyncDestination`.

### Task 7: `ListsView`

**Files:** `git mv components/ListsPage views/ListsView` (rename `ListsPage*` → `ListsView*`, CSS class names unchanged); modify `App.tsx`.

**Interfaces:** `export function ListsView({ onSelectList }: { onSelectList?: (listId: string) => void }): JSX.Element` — owns `creating` state; header `<ViewHeader destination="lists" title="Lists">` holds the New List ➕ button (markup moved from `App.tsx`).

- [ ] **Step 1:** In the moved tests, replace `render(<ListsPage creating … />)` with `render(<ListsView />)` followed by clicking `'New List'`; add `'shows its own header'` → heading `'Lists'`. Story `args: { creating: true }` becomes a play step that clicks `'New List'`. Run. Expected: FAIL.
- [ ] **Step 2:** Move, rename, fold the ➕ and `creating` state in. App passes `onSelectList={(id) => { void setActiveListId(id); goTo('list'); }}` and drops `creatingList` and the `'lists'` header branch.
- [ ] **Step 3:** `vitest run unit.test`. Expected: PASS. Commit `refactor: Lists becomes a view that owns list creation`.

### Task 8: `TasksView`; App keeps navigation only

**Files:**

- Create: `views/TasksView/{TasksView.tsx,index.ts}`
- Move: `__tests__/App.selection.unit.test.tsx` → `views/TasksView/__tests__/TasksView.selection.unit.test.tsx`
- Modify: `App.tsx`, `__tests__/App.unit.test.tsx`

**Interfaces:** `export function TasksView(): JSX.Element` owns `selecting`, `deletingList`, `completedCount`, `useCompletedVisibility`, `useListDeletion`, `useLists().{canDeleteList, renameList}`; computes `activeList` and the `'Tasks'` title fallback; renders `ViewHeader destination="list"` with `DoneSelectingButton` while selecting, otherwise `<HeaderStatus />` + `ListMenu`; then `TaskList` (no `task-ui-slot` wrapper) and `DeleteListDialog`.

App after this task: `useUserSettings`, `useDestination`, `useActiveListId`, `useLists().lists`, the default-list effect, the `/sync` redirect effect, and a `switch (destination)` returning one view inside `<AppShell showSync={offlineMode}>`.

- [ ] **Step 1:** Move the selection tests to render `<TasksView />`. In `App.unit.test.tsx` delete `'renders a placeholder section for the Task UI'` and add:
  - `'ends selection mode when the user leaves the list'` → enter selection, navigate to Settings via the sidebar, navigate back to the list → `'List options'` present, `'Done selecting'` absent.
  - `'drops an unanswered delete question when the user leaves the list'` → open Delete List from `'List options'`, navigate away and back → no `dialog`.
- [ ] **Step 2:** Run both files. Expected: FAIL, `TasksView` not found; new App tests pass or fail as they may, since the old reset effect still exists (they are the guard for Step 3).
- [ ] **Step 3:** Write `TasksView`; reduce `App.tsx` to the shape above; delete the reset effect, the title ternary and all header code.
- [ ] **Step 4:** Run `vitest run unit.test`, `pnpm --filter web_client lint`, `pnpm --filter web_client typecheck`. Expected: all PASS.
- [ ] **Step 5:** Commit `refactor: Tasks becomes a view; App keeps navigation only`.

### Task 9: Full verification and status

- [ ] **Step 1:** `pnpm --filter web_client test:component:stories`. Expected: all stories pass.
- [ ] **Step 2:** Full E2E (`pnpm test:e2e`). Expected: same as baseline, 104 passed, 1 skipped.
- [ ] **Step 3:** `rg -n "components/(ListsPage|RecentlyDeleted|SettingsView|SyncView|SyncDestination|SettingsProvider)" docs AGENTS.md` and update the hits; update `docs/PROJECT_STATUS.md` (Current execution, Branch).
- [ ] **Step 4:** Commit `refactor: point docs at the new views` with the doc changes as body bullets. No PR until the operator asks.
