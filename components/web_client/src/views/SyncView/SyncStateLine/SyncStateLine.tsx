import './sync-view.css';

import type { SyncState } from '../../../hooks/useSyncState';

interface SyncStateLineProps {
  state: SyncState;
}

const LINES: Record<SyncState, string> = {
  synced: 'All changes synced.',
  unreachable: "Can't reach PSYKL.",
  waiting: 'Changes waiting to sync.',
};

/** Whether this device's changes have reached the server, in one line
 * (online-offline-modes Spec 7, ruling S7-2). */
export function SyncStateLine({ state }: SyncStateLineProps) {
  return <p className="psykl-sync-view">{LINES[state]}</p>;
}
