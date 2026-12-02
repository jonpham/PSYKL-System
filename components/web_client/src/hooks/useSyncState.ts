import { useSyncExternalStore } from 'react';

import { getSyncClient } from '../services/sync/sync-client';
import type { SyncState } from '../services/sync/sync-state';

/** Whether this device's changes have reached the server (Spec 7, ruling S7-2). */
function useSyncState(): SyncState {
  const { syncState } = getSyncClient();
  return useSyncExternalStore(syncState.subscribe, syncState.getSnapshot);
}

export { useSyncState };
export type { SyncState };
