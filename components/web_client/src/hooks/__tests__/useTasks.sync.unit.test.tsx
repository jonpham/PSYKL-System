import 'fake-indexeddb/auto';

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { Task } from '../../api/client';
import { DEFAULT_LIST_ID } from '../../services/default-list';
import { startFakeSync, stopFakeSync } from '../../test/sync-client';
import { resetActiveListForTest, setActiveListId } from '../useActiveList';
import { useTasksSyncClient } from '../useTasks.sync';

function task(overrides: Partial<Task>): Task {
  return {
    completed_at: null,
    created_at: '2026-12-01T09:00:00.000Z',
    deleted_at: null,
    id: 'task-1',
    list_id: DEFAULT_LIST_ID,
    server_updated_at: '2026-12-01T09:00:01.000Z',
    title: 'post the letter',
    updated_at: '2026-12-01T09:00:00.000Z',
    user_id: 'local',
    ...overrides,
  };
}

afterEach(async () => {
  resetActiveListForTest();
  localStorage.clear();
  await stopFakeSync();
});

describe('useTasksSyncClient (Unit)', () => {
  it("shows the open list's tasks, newest first, without deleted ones", async () => {
    // Arrange
    await startFakeSync({
      tasks: [
        task({ created_at: '2026-12-01T08:00:00.000Z', id: 'older', title: 'older' }),
        task({ id: 'newer', title: 'newer' }),
        task({ id: 'elsewhere', list_id: 'list-2', title: 'elsewhere' }),
        task({ deleted_at: '2026-12-01T10:00:00.000Z', id: 'gone', title: 'gone' }),
      ],
    });
    await setActiveListId(DEFAULT_LIST_ID);

    // Act
    const { result } = renderHook(() => useTasksSyncClient());

    // Assert
    await waitFor(() => expect(result.current.tasks.map((each) => each.title)).toEqual(['newer', 'older']));
    expect(result.current.loading).toBe(false);
  });

  it('adds a task to the open list at once, and sends it', async () => {
    // Arrange
    const { client, servers } = await startFakeSync();
    await setActiveListId(DEFAULT_LIST_ID);
    const { result } = renderHook(() => useTasksSyncClient());

    // Act
    await act(() => result.current.createTask('buy stamps'));

    // Assert
    expect(result.current.tasks.map((each) => each.title)).toEqual(['buy stamps']);
    expect(result.current.tasks[0]?.list_id).toBe(DEFAULT_LIST_ID);
    await client.flush(5_000);
    expect(servers.tasks.rows.map((row) => row.title)).toEqual(['buy stamps']);
  });

  it('completes and deletes a task', async () => {
    // Arrange
    const seeded = task({});
    await startFakeSync({ tasks: [seeded] });
    await setActiveListId(DEFAULT_LIST_ID);
    const { result } = renderHook(() => useTasksSyncClient());
    await waitFor(() => expect(result.current.tasks).toHaveLength(1));

    // Act
    const completed_at = '2026-12-01T11:00:00.000Z';
    await act(() =>
      result.current.patchTask(seeded.id, { completed_at, updated_at: completed_at }, { ...seeded, completed_at }),
    );

    // Assert
    expect(result.current.tasks[0]?.completed_at).toBe(completed_at);

    // Act
    const deleted_at = '2026-12-01T12:00:00.000Z';
    await act(() =>
      result.current.deleteTask(seeded.id, { deleted_at, updated_at: deleted_at }, { ...seeded, deleted_at }),
    );

    // Assert
    expect(result.current.tasks).toEqual([]);
  });

  it('puts a task captured before any list is open into Tasks', async () => {
    // Arrange
    await startFakeSync();
    const { result } = renderHook(() => useTasksSyncClient());

    // Act
    const created = await act(() => result.current.createTask('water the plants'));

    // Assert
    expect(created.list_id).toBe(DEFAULT_LIST_ID);
  });
});
