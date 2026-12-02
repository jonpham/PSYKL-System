import 'fake-indexeddb/auto';

import { v7 as uuidv7 } from 'uuid';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { Task } from '../../src/api/client';
import { createListRemote } from '../../src/api/lists.api-client';
import { listTasksRemote } from '../../src/api/tasks.api-client';
import { openOfflineDatabase } from '../../src/services/sync/database';
import { remotes } from '../../src/services/sync/remotes';
import { createSyncClient, type SyncClient } from '../../src/services/sync/sync-client';

let client: SyncClient | undefined;

afterEach(async () => {
  await client?.destroy();
  client = undefined;
});

/**
 * The Sync Client, RxDB on IndexedDB, replication and the real API client,
 * against the in-memory server (src/test/msw-handlers.ts).
 *
 * Behaviour enforced by:
 * components/web_client/src/services/sync/replication.ts
 */
describe('offline sync', () => {
  it('pulls a list made elsewhere and sends a task saved on this device', async () => {
    // Given
    const now = new Date().toISOString();
    await createListRemote({ id: uuidv7(), position: 'a5', title: 'Groceries', updated_at: now }, uuidv7());
    client = createSyncClient({ open: openOfflineDatabase, remotes });

    // When
    await vi.waitFor(() => expect(client?.lists.getSnapshot().rows.map((row) => row.title)).toContain('Groceries'));
    const task: Task = {
      completed_at: null,
      created_at: now,
      deleted_at: null,
      id: uuidv7(),
      list_id: null,
      server_updated_at: now,
      title: 'oat milk',
      updated_at: now,
      user_id: 'local',
    };
    await client.tasks.save(task);
    await client.flush(5_000);

    // Then
    const onServer = await listTasksRemote();
    expect(onServer.data?.map((row) => row.title)).toContain('oat milk');
    await vi.waitFor(() => expect(client?.syncState.getSnapshot()).toBe('synced'));
  });
});
