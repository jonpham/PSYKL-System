import 'fake-indexeddb/auto';

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { List, Task } from '../../api/client';
import { serverDefaultList, startFakeSync, stopFakeSync } from '../../test/sync-client';
import { useRecentlyDeletedSyncClient } from '../useRecentlyDeleted.sync';

const deletedAt = new Date(Date.now() - 60_000).toISOString();
const groceries: List = { ...serverDefaultList, deleted_at: deletedAt, id: 'list-2', title: 'Groceries' };
const milk: Task = {
  completed_at: null,
  created_at: '2026-12-01T09:00:00.000Z',
  deleted_at: deletedAt,
  id: 'task-1',
  list_id: 'list-2',
  server_updated_at: '2026-12-01T09:00:01.000Z',
  title: 'milk',
  updated_at: deletedAt,
  user_id: 'local',
};

afterEach(async () => {
  await stopFakeSync();
});

describe('useRecentlyDeletedSyncClient (Unit)', () => {
  it('lists what was deleted, and restores a list with the tasks deleted with it', async () => {
    // Arrange
    const { client, servers } = await startFakeSync({ lists: [serverDefaultList, groceries], tasks: [milk] });
    const { result } = renderHook(() => useRecentlyDeletedSyncClient());
    await waitFor(() => expect(result.current.items.map((item) => item.title).sort()).toEqual(['Groceries', 'milk']));
    const item = result.current.items.find((each) => each.type === 'list');

    // Act
    await act(() => result.current.restore(item!));

    // Assert
    expect(result.current.items).toEqual([]);
    await client.flush(5_000);
    expect(servers.lists.rows.find((row) => row.id === 'list-2')?.deleted_at).toBeNull();
    expect(servers.tasks.rows.find((row) => row.id === 'task-1')?.deleted_at).toBeNull();
  });
});
