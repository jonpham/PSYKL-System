import { generateKeyBetween } from 'fractional-indexing';
import type { RxCollection } from 'rxdb';

import type { List, Task } from '../../api/client';
import { DEFAULT_LIST_ID } from '../default-list';
import type { OfflineDatabase } from './database';
import { nextPosition, positionBetween } from './positions';
import { remotes } from './remotes';
import type { Remotes, Replication } from './replication';
import { createSyncStateTracker, type SyncState } from './sync-state';

interface Snapshot<T> {
  /** False until the local store has been read once. */
  loaded: boolean;
  /** Every document, soft-deleted ones included; callers filter. */
  rows: readonly T[];
}

interface EntityStore<T> {
  getSnapshot(): Snapshot<T>;
  /** Writes locally at once; replication sends it when it can. */
  save(doc: T): Promise<T>;
  subscribe(listener: () => void): () => void;
}

interface ListStore extends EntityStore<List> {
  /** A position after the last open list (Decision 7). */
  nextPosition(): string;
  /** A position between two lists, respacing every list when they collide. */
  positionBetween(before: List | null, after: List | null): { position: string; respaced: List[] };
}

interface SyncClient {
  /** Stops replication; `close` keeps the store, `destroy` deletes it (tests). */
  close(): Promise<void>;
  destroy(): Promise<void>;
  /** Sends and pulls now, giving up after `timeoutMs` (Decision 11). */
  flush(timeoutMs: number): Promise<void>;
  lists: ListStore;
  syncState: { getSnapshot(): SyncState; subscribe(listener: () => void): () => void };
  tasks: EntityStore<Task>;
}

interface SyncClientOptions {
  open: () => Promise<OfflineDatabase>;
  remotes: Remotes;
}

/** A local default list until the server's arrives; its epoch time loses to any pull. */
const EPOCH = new Date(0).toISOString();
const LOCAL_DEFAULT_LIST: List = {
  created_at: EPOCH,
  deleted_at: null,
  id: DEFAULT_LIST_ID,
  position: generateKeyBetween(null, null),
  server_updated_at: EPOCH,
  title: 'Tasks',
  updated_at: EPOCH,
  user_id: 'local',
};

function createStore<T extends { id: string }>(collection: Promise<RxCollection<T>>, onWrite: () => void) {
  let snapshot: Snapshot<T> = { loaded: false, rows: [] };
  const listeners = new Set<() => void>();
  const publish = (next: Snapshot<T>) => {
    snapshot = next;
    listeners.forEach((listener) => listener());
  };
  const subscription = collection.then((ready) =>
    ready.find().$.subscribe((docs) => publish({ loaded: true, rows: docs.map((doc) => doc.toMutableJSON() as T) })),
  );

  return {
    async close() {
      (await subscription).unsubscribe();
    },
    store: {
      getSnapshot: () => snapshot,
      async save(doc: T): Promise<T> {
        onWrite();
        await (await collection).upsert(doc as never);
        // Shown at once; the query's own emission follows with the same rows.
        publish({ ...snapshot, rows: [...snapshot.rows.filter((row) => row.id !== doc.id), doc] });
        return doc;
      },
      subscribe(listener: () => void) {
        listeners.add(listener);
        return () => listeners.delete(listener);
      },
    } satisfies EntityStore<T>,
  };
}

/**
 * The only module the sync path's hooks see (online-offline-modes Decisions 9
 * and 14): snapshots and saves over RxDB, with no RxDB or RxJS type leaving it.
 * Offline positions and the default list live here, not in hooks (Decision 7).
 */
function createSyncClient({ open, remotes }: SyncClientOptions): SyncClient {
  const tracker = createSyncStateTracker();
  const database = open().then(async (db) => {
    await db.lists.insertIfNotExists(LOCAL_DEFAULT_LIST);
    return db;
  });
  // Loaded on demand, like the database: RxDB stays out of the API path's bundle.
  const replication: Promise<Replication> = database.then(async (db) =>
    (await import('./replication')).startReplication(db, remotes, tracker),
  );
  const lists = createStore(
    database.then((db) => db.lists),
    () => tracker.localWrite(),
  );
  const tasks = createStore(
    database.then((db) => db.tasks),
    () => tracker.localWrite(),
  );

  async function stop(): Promise<OfflineDatabase> {
    await Promise.all([lists.close(), tasks.close()]);
    await (await replication).stop();
    return database;
  }

  return {
    async close() {
      await (await stop()).close();
    },
    async destroy() {
      await (await stop()).remove();
    },
    async flush(timeoutMs) {
      const running = await replication;
      running.reSync();
      await Promise.race([running.awaitInSync(), new Promise((resolve) => setTimeout(resolve, timeoutMs))]);
    },
    lists: {
      ...lists.store,
      nextPosition: () => nextPosition(lists.store.getSnapshot().rows),
      positionBetween: (before, after) => positionBetween(lists.store.getSnapshot().rows, before, after),
    },
    syncState: { getSnapshot: tracker.getState, subscribe: tracker.subscribe },
    tasks: tasks.store,
  };
}

let shared: SyncClient | undefined;

/** The device's Sync Client, opened on first use (only ever with Offline Mode on). */
function getSyncClient(): SyncClient {
  shared ??= createSyncClient({
    open: async () => (await import('./database')).openOfflineDatabase(),
    remotes,
  });
  return shared;
}

/** Stops syncing when Offline Mode turns off, keeping the store (Decision 11; Spec 4 gap). */
async function closeSyncClient(): Promise<void> {
  const closing = shared;
  shared = undefined;
  await closing?.close();
}

/** Replaces the shared client in tests; the one it replaces is destroyed. */
async function setSyncClientForTest(client: SyncClient | undefined): Promise<void> {
  const previous = shared;
  shared = client;
  if (previous && previous !== client) {
    await previous.destroy();
  }
}

export { closeSyncClient, createSyncClient, getSyncClient, setSyncClientForTest };
export type { EntityStore, ListStore, Snapshot, SyncClient };
