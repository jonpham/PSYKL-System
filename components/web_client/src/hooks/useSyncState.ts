import { useSyncExternalStore } from 'react';

import { useSyncDiscrepancy } from './useSyncDiscrepancy';

type SyncState = 'synced' | 'unreachable' | 'waiting';

function subscribeToConnectivity(onChange: () => void): () => void {
  window.addEventListener('online', onChange);
  window.addEventListener('offline', onChange);
  return () => {
    window.removeEventListener('online', onChange);
    window.removeEventListener('offline', onChange);
  };
}

function isOnline(): boolean {
  return navigator.onLine;
}

/**
 * Whether this device's changes have reached the server. Reads the old sync
 * queue until Offline Mode runs on RxDB replication (Spec 7, DevTask 21).
 */
function useSyncState(): SyncState {
  const { count } = useSyncDiscrepancy();
  const online = useSyncExternalStore(subscribeToConnectivity, isOnline);
  if (count === 0) {
    return 'synced';
  }
  return online ? 'waiting' : 'unreachable';
}

export { useSyncState };
export type { SyncState };
