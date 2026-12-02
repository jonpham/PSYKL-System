import './sync-status.css';

import type { SyncState } from '../../hooks/useSyncState';
import { DestinationGlyph } from '../AppShell/Glyphs';

interface SyncStatusProps {
  active: boolean;
  onOpen: () => void;
  state: SyncState;
}

/** The header's sync control; the Sync destination says what the state means. */
export function SyncStatus({ active, onOpen, state }: SyncStatusProps) {
  const needsAttention = state !== 'synced';

  return (
    <div className="psykl-sync-status">
      <button
        aria-current={active ? 'page' : undefined}
        aria-label={needsAttention ? 'Sync needs attention' : 'Sync clear'}
        className="psykl-sync-status__control"
        data-status={needsAttention ? 'attention' : 'clear'}
        onClick={onOpen}
        type="button"
      >
        <DestinationGlyph name="sync" />
      </button>
    </div>
  );
}
