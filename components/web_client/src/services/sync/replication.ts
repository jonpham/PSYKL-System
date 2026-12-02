import { addRxPlugin, type RxCollection } from 'rxdb';
import { RxDBLeaderElectionPlugin } from 'rxdb/plugins/leader-election';
import { replicateRxCollection, type RxReplicationState } from 'rxdb/plugins/replication';

import type { List, Task } from '../../api/client';
import { DEFAULT_LIST_ID } from '../default-list';
import type { OfflineDatabase } from './database';
import { type Checkpoint, createPullHandler } from './replication.pull';
import { createPushHandler, type EntityRemote, type SyncedRow } from './replication.push';
import type { SyncStateTracker } from './sync-state';

addRxPlugin(RxDBLeaderElectionPlugin);

interface Remotes {
  lists: EntityRemote<List>;
  tasks: EntityRemote<Task>;
}

/** The parts of a replication state this module uses, whatever its document type. */
type ReplicationHandle = Pick<
  RxReplicationState<SyncedRow, Checkpoint>,
  'active$' | 'awaitInSync' | 'cancel' | 'error$' | 'isStopped' | 'reSync'
>;

interface Replication {
  awaitInSync(): Promise<void>;
  reSync(): void;
  stop(): Promise<void>;
}

/** How long replication waits before retrying after an error (RxDB's default;
 * it retries at once when the browser comes back online). */
const RETRY_MS = 5_000;
/** How often a visible tab pulls again, since the server cannot push (ruling S7-5). */
const REPULL_MS = 30_000;

function replicate<T extends SyncedRow>(
  collection: RxCollection<T>,
  remote: EntityRemote<T>,
  patchFields: readonly (keyof T)[],
  neverCreate?: (id: string) => boolean,
): RxReplicationState<T, Checkpoint> {
  return replicateRxCollection<T, Checkpoint>({
    collection,
    live: true,
    pull: { handler: createPullHandler(() => remote.listAll()) },
    push: { handler: createPushHandler(remote, { neverCreate, patchFields }) },
    replicationIdentifier: `psykl-${collection.name}`,
    retryTime: RETRY_MS,
    waitForLeadership: true,
  });
}

/** Reports a run as in sync only if it finished without an error. */
function track(states: ReplicationHandle[], tracker: SyncStateTracker): () => void {
  let failed = false;
  const subscriptions = states.flatMap((state) => [
    state.error$.subscribe(() => {
      failed = true;
      tracker.error();
    }),
    state.active$.subscribe((active) => {
      if (active) {
        failed = false;
      } else if (!failed && states.every((each) => !each.isStopped())) {
        void Promise.all(states.map((each) => each.awaitInSync())).then(() => {
          if (!failed) tracker.inSync();
        });
      }
    }),
  ]);
  return () => subscriptions.forEach((subscription) => subscription.unsubscribe());
}

/** Pull again when the user comes back, the network returns, or every 30 s while visible. */
function watchTriggers(reSync: () => void): () => void {
  const onVisible = () => {
    if (document.visibilityState === 'visible') reSync();
  };
  window.addEventListener('focus', reSync);
  window.addEventListener('online', reSync);
  const interval = setInterval(onVisible, REPULL_MS);
  return () => {
    window.removeEventListener('focus', reSync);
    window.removeEventListener('online', reSync);
    clearInterval(interval);
  };
}

/**
 * Replicates lists and tasks with the server in the leader tab (Spec 7,
 * rulings S7-4 and S7-5). Replaces the hand-rolled queue, replay and page
 * triggers.
 */
function startReplication(database: OfflineDatabase, remotes: Remotes, tracker: SyncStateTracker): Replication {
  const states: ReplicationHandle[] = [
    replicate(database.lists, remotes.lists, ['title', 'position'], (id) => id === DEFAULT_LIST_ID),
    replicate(database.tasks, remotes.tasks, ['title', 'completed_at', 'list_id']),
  ];
  const reSync = () => states.forEach((state) => state.reSync());
  const stopTracking = track(states, tracker);
  const stopTriggers = watchTriggers(reSync);

  return {
    async awaitInSync() {
      await Promise.all(states.map((state) => state.awaitInSync()));
    },
    reSync,
    async stop() {
      stopTriggers();
      stopTracking();
      await Promise.all(states.map((state) => state.cancel()));
    },
  };
}

export { startReplication };
export type { Remotes, Replication };
