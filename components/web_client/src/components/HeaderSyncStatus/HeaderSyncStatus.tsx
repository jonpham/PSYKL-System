import { useSyncState } from '../../hooks/useSyncState';
import { SyncStatus } from '../SyncStatus';

interface HeaderSyncStatusProps {
  active: boolean;
  onOpen: () => void;
}

/**
 * The header's sync control with its state. A component of its own so the
 * reads behind the state run only while it is shown, which is only with
 * Offline Mode on (online-offline-modes DESIGN.md Premise 3).
 */
export function HeaderSyncStatus({ active, onOpen }: HeaderSyncStatusProps) {
  return <SyncStatus active={active} onOpen={onOpen} state={useSyncState()} />;
}
