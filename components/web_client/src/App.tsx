import { useEffect } from 'react';

import { AppShell } from './components/AppShell';
import { setActiveListId, useActiveListId } from './hooks/useActiveList';
import { useDestination } from './hooks/useDestination';
import { useLists } from './hooks/useLists';
import { useUserSettings } from './hooks/useUserSettings';
import { ListsView } from './views/ListsView';
import { RecentlyDeletedView } from './views/RecentlyDeletedView';
import { SettingsView } from './views/SettingsView';
import { SyncView } from './views/SyncView';
import { TasksView } from './views/TasksView';

/**
 * Navigation: which destination is showing, inside the shell and its sidebar.
 * Each view owns its own state and draws its own header.
 */
export default function App() {
  const { offlineMode } = useUserSettings();
  const { destination, goTo } = useDestination();
  const activeListId = useActiveListId();
  const { lists } = useLists();

  // Sync is the sync path's destination. With Offline Mode off there is
  // nothing waiting on this device to show, so a link to it opens the list,
  // in place of the visit, so going back does not return to it.
  useEffect(() => {
    if (!offlineMode && destination === 'sync') {
      goTo('list', { replace: true });
    }
  }, [destination, goTo, offlineMode]);

  // Defaults to the first list once one exists (the "Tasks" default list on
  // first run, per UX.md § 10 decision 1) if no active list has been chosen
  // yet on this device.
  useEffect(() => {
    if (activeListId === null && lists.length > 0) {
      const defaultList = lists[0];
      if (defaultList) {
        void setActiveListId(defaultList.id);
      }
    }
  }, [activeListId, lists]);

  return <AppShell showSync={offlineMode}>{renderView()}</AppShell>;

  function renderView() {
    switch (destination) {
      case 'list':
        return <TasksView />;
      case 'lists':
        return (
          <ListsView
            onSelectList={(listId) => {
              void setActiveListId(listId);
              goTo('list');
            }}
          />
        );
      case 'recently-deleted':
        return <RecentlyDeletedView />;
      case 'settings':
        return <SettingsView />;
      case 'sync':
        return offlineMode ? <SyncView /> : null;
    }
  }
}
