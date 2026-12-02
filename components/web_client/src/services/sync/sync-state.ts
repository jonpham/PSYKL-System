type SyncState = 'synced' | 'unreachable' | 'waiting';

interface SyncStateTracker {
  error(): void;
  getState(): SyncState;
  inSync(): void;
  localWrite(): void;
  subscribe(listener: () => void): () => void;
}

/**
 * Whether this device's changes have reached the server (Spec 7, ruling S7-2):
 * waiting after a local write, can't reach after a replication error, synced
 * once replication is in sync again.
 */
function createSyncStateTracker(): SyncStateTracker {
  let unsent = false;
  let unreachable = false;
  const listeners = new Set<() => void>();
  const getState = (): SyncState => (unreachable ? 'unreachable' : unsent ? 'waiting' : 'synced');

  function update(next: { unreachable?: boolean; unsent?: boolean }): void {
    const before = getState();
    unsent = next.unsent ?? unsent;
    unreachable = next.unreachable ?? unreachable;
    if (getState() !== before) {
      listeners.forEach((listener) => listener());
    }
  }

  return {
    error: () => update({ unreachable: true }),
    getState,
    inSync: () => update({ unreachable: false, unsent: false }),
    localWrite: () => update({ unsent: true }),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export { createSyncStateTracker };
export type { SyncState, SyncStateTracker };
