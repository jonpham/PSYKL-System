import 'fake-indexeddb/auto';

import { deleteDB } from 'idb';
import { afterEach, describe, expect, it } from 'vitest';

import type { List } from '../../api/client';
import type { EntityApiResult } from '../../api/tasks.api-client';
import { enqueueSyncOp, listSyncQueue } from '../../db/idb';
import { createSyncClient } from '../sync-client';

const databaseName = 'psykl';

afterEach(async () => {
  await deleteDB(databaseName);
});

describe('SyncClient with many queued changes', () => {
  it('still accepts a new write when 100 changes already wait', async () => {
    // Given 100 queued changes
    for (let index = 0; index < 100; index += 1) {
      await enqueueSyncOp({
        id: `seed-${index}`,
        entity_type: 'list',
        entity_id: `list-${index}`,
        op: 'create',
        body: {},
        idempotency_key: `idem-${index}`,
        attempts: 0,
        next_attempt_at: new Date().toISOString(),
        created_at: new Date().toISOString(),
      });
    }
    const client = createSyncClient({
      entityType: 'list',
      listLocal: () => Promise.resolve([]),
      listRemote: () => Promise.resolve({ data: [], status: 200 }) as Promise<EntityApiResult<List[]>>,
      put: () => Promise.resolve(),
    });

    // When creating one more
    const attempt = client.create('list-new', {}, { id: 'list-new' } as unknown as List);

    // Then it is queued like any other
    await expect(attempt).resolves.not.toThrow();
    await expect(listSyncQueue()).resolves.toHaveLength(101);
  });
});
