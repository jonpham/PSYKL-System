import { ViewHeader } from '../../components/AppShell/ViewHeader';
import { HeaderStatus } from '../../components/HeaderStatus';
import { useSyncState } from '../../hooks/useSyncState';
import { SyncStateLine } from './SyncStateLine';

/** The Sync destination, reachable only with Offline Mode on (Premise 3):
 * whether this device's changes have reached the server. */
export function SyncView() {
  const state = useSyncState();
  return (
    <>
      <ViewHeader destination="sync" title="Sync">
        <HeaderStatus />
      </ViewHeader>
      <SyncStateLine state={state} />
    </>
  );
}
