import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { List, Task } from '../../../api/client';
import { fakeServer } from '../../../test/sync-client';
import { DEFAULT_LIST_ID } from '../../default-list';
import { openOfflineDatabase } from '../database';
import {
  closeSyncClient,
  createSyncClient,
  getSyncClient,
  setSyncClientForTest,
  type SyncClient,
} from '../sync-client';
import { list, task } from './fixtures';

let client: SyncClient | undefined;

afterEach(async () => {
  await client?.destroy();
  client = undefined;
});

function start(lists: List[] = [], tasks: Task[] = []) {
  const servers = { lists: fakeServer<List>(lists), tasks: fakeServer<Task>(tasks) };
  client = createSyncClient({ open: openOfflineDatabase, remotes: servers });
  return { client, servers };
}

const defaultList = list({ id: DEFAULT_LIST_ID, position: 'a0', title: 'Tasks' });

describe('createSyncClient (Unit)', () => {
  it('shows what the server has once it has loaded', async () => {
    // Given
    const { client } = start([defaultList], [task({ list_id: DEFAULT_LIST_ID })]);

    // Then
    expect(client.tasks.getSnapshot().loaded).toBe(false);
    await vi.waitFor(() =>
      expect(client.tasks.getSnapshot().rows.map((row) => row.title)).toEqual(['post the letter']),
    );
    expect(client.tasks.getSnapshot().loaded).toBe(true);
    expect(client.lists.getSnapshot().rows.map((row) => row.title)).toEqual(['Tasks']);
  });

  it('shows a saved task at once, sends it, and is synced afterwards', async () => {
    // Given
    const { client, servers } = start([defaultList]);
    const listener = vi.fn();
    client.tasks.subscribe(listener);

    // When
    await client.tasks.save(task({ title: 'buy stamps' }));

    // Then
    expect(client.tasks.getSnapshot().rows.map((row) => row.title)).toContain('buy stamps');
    expect(listener).toHaveBeenCalled();
    await client.flush(5_000);
    expect(servers.tasks.rows.map((row) => row.title)).toEqual(['buy stamps']);
    await vi.waitFor(() => expect(client.syncState.getSnapshot()).toBe('synced'));
  });

  it('places a new list after the last one', async () => {
    // Given
    const { client } = start([defaultList, list({ id: 'list-2', position: 'a1' })]);
    await vi.waitFor(() => expect(client.lists.getSnapshot().rows).toHaveLength(2));

    // When / Then
    expect(client.lists.nextPosition()).toBe('a2');
  });

  it('keeps a default list offline, and takes the server one once it can', async () => {
    // Given — the server cannot be reached
    const servers = { lists: fakeServer<List>([]), tasks: fakeServer<Task>([]) };
    const listAll = servers.lists.listAll;
    servers.lists.listAll = () => Promise.reject(new TypeError('Failed to fetch'));
    client = createSyncClient({ open: openOfflineDatabase, remotes: servers });

    // Then
    await vi.waitFor(() => expect(client?.lists.getSnapshot().rows.map((row) => row.id)).toEqual([DEFAULT_LIST_ID]));
    await vi.waitFor(() => expect(client?.syncState.getSnapshot()).toBe('unreachable'));

    // When — it comes back with its own default list
    servers.lists.rows.push(defaultList);
    servers.lists.listAll = listAll;
    await client.flush(5_000);

    // Then
    await vi.waitFor(() => expect(client?.lists.getSnapshot().rows.map((row) => row.title)).toEqual(['Tasks']));
    expect(servers.lists.create).not.toHaveBeenCalled();
  });

  it('stops waiting on a flush the server never answers', async () => {
    // Given
    const { client, servers } = start();
    servers.tasks.listAll = () => new Promise(() => {});

    // When / Then
    await expect(client.flush(50)).resolves.toBeUndefined();
  });

  it('keeps what it stored when closed, and opens again on next use', async () => {
    // Given
    const { client } = start([defaultList]);
    await setSyncClientForTest(client);
    await client.tasks.save(task({ title: 'kept' }));

    // When
    await closeSyncClient();
    const reopened = getSyncClient();

    // Then
    expect(reopened).not.toBe(client);
    await vi.waitFor(() => expect(reopened.tasks.getSnapshot().rows.map((row) => row.title)).toContain('kept'));
    await setSyncClientForTest(undefined);
  });
});
