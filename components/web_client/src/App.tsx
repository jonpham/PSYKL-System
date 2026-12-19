import { useEffect } from 'react';

import { AppShell } from './components/AppShell';
// Hooks
import { useDestination } from './hooks/useDestination';
import { useUserSettings } from './hooks/useUserSettings';
// Views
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

  // Prevent display of 'sync' view if offline mode is off
  useEffect(() => {
    if (!offlineMode && destination === 'sync') {
      goTo('list', { replace: true });
    }
  }, [destination, goTo, offlineMode]);

  return <AppShell showSync={offlineMode}>{renderView()}</AppShell>;

  function renderView() {
    switch (destination) {
      case 'list':
        return <TasksView />;
      case 'lists':
        return <ListsView />;
      case 'recently-deleted':
        return <RecentlyDeletedView />;
      case 'settings':
        return <SettingsView />;
      case 'sync':
        return offlineMode ? <SyncView /> : null;
    }
  }
}
