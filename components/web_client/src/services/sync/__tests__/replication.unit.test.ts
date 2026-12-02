import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { List, Task } from '../../../api/client';
import { type OfflineDatabase, openOfflineDatabase } from '../database';
import { type Replication, startReplication } from '../replication';
import type { EntityRemote } from '../replication.push';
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
    restore: vi.fn((id: string) => write({ ...find(id), deleted_at: null })),
    rows,
  };
}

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
