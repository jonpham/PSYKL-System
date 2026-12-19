import { useDestination } from '../../hooks/useDestination';
import { useUserSettings } from '../../hooks/useUserSettings';
import { HeaderSyncStatus } from '../HeaderSyncStatus';
import { ServerStatus } from '../ServerStatus';

/** The header's status for the current data path: what this device still owes
 * the server with Offline Mode on, whether the server answers with it off. */
export function HeaderStatus() {
  const { offlineMode } = useUserSettings();
  const { destination, goTo } = useDestination();

  return offlineMode ? (
    <HeaderSyncStatus active={destination === 'sync'} onOpen={() => goTo('sync')} />
  ) : (
    <ServerStatus />
  );
}
