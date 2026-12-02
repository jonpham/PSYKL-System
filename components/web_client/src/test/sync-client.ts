import { vi } from 'vitest';

import type { List, Task } from '../api/client';
import { DEFAULT_LIST_ID } from '../services/default-list';
import { openOfflineDatabase } from '../services/sync/database';
import type { EntityRemote } from '../services/sync/replication.push';
import { createSyncClient, setSyncClientForTest, type SyncClient } from '../services/sync/sync-client';

/** A server that keeps rows in memory and stamps its own clock on each write. */
function fakeServer<T extends { id: string; server_updated_at: string }>(rows: T[]): EntityRemote<T> & { rows: T[] } {
  let clock = Date.parse('2026-12-02T00:00:00.000Z');
  const write = (row: T) => {
    clock += 1000;
    const stamped = { ...row, server_updated_at: new Date(clock).toISOString() };
    rows.splice(0, rows.length, ...rows.filter((r) => r.id !== row.id), stamped);
    return Promise.resolve({ data: stamped, status: 201 });
  };
  const find = (id: string) => rows.find((row) => row.id === id) as T;
  return {
    create: vi.fn((doc: T) => write(doc)),
    listAll: () => Promise.resolve([...rows]),
    patch: vi.fn((id: string, changes: Partial<T>) => write({ ...find(id), ...changes })),
    remove: vi.fn((doc: T) => write({ ...find(doc.id), deleted_at: (doc as { deleted_at?: string }).deleted_at })),
    restore: vi.fn((doc: T) => write({ ...find(doc.id), deleted_at: null })),
    rows,
  };
}

/** The default list the server seeds (Decision 15). */
const serverDefaultList: List = {
  created_at: '2026-06-01T09:00:00.000Z',
  deleted_at: null,
  id: DEFAULT_LIST_ID,
  position: 'a0',
  server_updated_at: '2026-06-01T09:00:00.000Z',
  title: 'Tasks',
  updated_at: '2026-06-01T09:00:00.000Z',
  user_id: 'local',
};

interface FakeSync {
  client: SyncClient;
  servers: { lists: ReturnType<typeof fakeServer<List>>; tasks: ReturnType<typeof fakeServer<Task>> };
}

/**
 * Puts a Sync Client over a real RxDB store (fake-indexeddb) and an in-memory
 * server in place of the shared one, and waits until it has loaded.
 */
async function startFakeSync(seed: { lists?: List[]; tasks?: Task[] } = {}): Promise<FakeSync> {
  const servers = {
    lists: fakeServer<List>(seed.lists ?? [serverDefaultList]),
    tasks: fakeServer<Task>(seed.tasks ?? []),
  };
  const client = createSyncClient({ open: openOfflineDatabase, remotes: servers });
  await setSyncClientForTest(client);
  await vi.waitFor(() => {
    if (!client.tasks.getSnapshot().loaded || !client.lists.getSnapshot().loaded) throw new Error('loading');
  });
  await client.flush(5_000);
  return { client, servers };
}

async function stopFakeSync(): Promise<void> {
  await setSyncClientForTest(undefined);
}

export { fakeServer, serverDefaultList, startFakeSync, stopFakeSync };
