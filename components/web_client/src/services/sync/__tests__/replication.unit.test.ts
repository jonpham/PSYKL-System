import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { List, Task } from '../../../api/client';
import { fakeServer } from '../../../test/sync-client';
import { type OfflineDatabase, openOfflineDatabase } from '../database';
import { type Replication, startReplication } from '../replication';
import { createSyncStateTracker } from '../sync-state';
import { list, task } from './fixtures';

let database: OfflineDatabase | undefined;
let replication: Replication | undefined;

afterEach(async () => {
  await replication?.stop();
  await database?.remove();
  replication = undefined;
  database = undefined;
});

describe('startReplication (Unit)', () => {
  it('pulls what the server has, pushes a local task, and reports synced', async () => {
    // Given
    database = await openOfflineDatabase();
    const lists = fakeServer<List>([list()]);
    const tasks = fakeServer<Task>([]);
    const state = createSyncStateTracker();
    replication = startReplication(database, { lists, tasks }, state);
    await replication.awaitInSync();

    // When
    state.localWrite();
    await database.tasks.insert(task());
    await replication.awaitInSync();

    // Then
    expect((await database.lists.find().exec()).map((doc) => doc.title)).toEqual(['Groceries']);
    expect(tasks.create).toHaveBeenCalledTimes(1);
    expect(tasks.rows.map((row) => row.title)).toEqual(['post the letter']);
    await vi.waitFor(() => expect(state.getState()).toBe('synced'));
  });

  it("cannot reach PSYKL while the server's lists cannot be read", async () => {
    // Given
    database = await openOfflineDatabase();
    const lists = { ...fakeServer<List>([]), listAll: () => Promise.reject(new TypeError('Failed to fetch')) };
    const state = createSyncStateTracker();

    // When
    replication = startReplication(database, { lists, tasks: fakeServer<Task>([]) }, state);

    // Then
    await vi.waitFor(() => expect(state.getState()).toBe('unreachable'));
  });
});
