import { useSyncState } from '../../hooks/useSyncState';
import { SyncView } from '../SyncView';

interface SyncDestinationProps {
  open: boolean;
}

/**
 * The Sync destination with its state. Mounted for as long as Offline Mode
 * is on, like Recently Deleted, so the state is already known when the user
 * opens it; never mounted with Offline Mode off (Premise 3).
 */
export function SyncDestination({ open }: SyncDestinationProps) {
  const state = useSyncState();
  return open ? <SyncView state={state} /> : null;
}
