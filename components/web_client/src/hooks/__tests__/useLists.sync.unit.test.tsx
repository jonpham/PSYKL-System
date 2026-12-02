import 'fake-indexeddb/auto';

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import type { List } from '../../api/client';
import { DEFAULT_LIST_ID } from '../../services/default-list';
import { serverDefaultList, startFakeSync, stopFakeSync } from '../../test/sync-client';
import { useListsSyncClient } from '../useLists.sync';

function list(overrides: Partial<List>): List {
  return { ...serverDefaultList, id: 'list-2', position: 'a1', title: 'Groceries', ...overrides };
}

afterEach(async () => {
  await stopFakeSync();
});

describe('useListsSyncClient (Unit)', () => {
  it('shows open lists in position order', async () => {
    // Arrange
    await startFakeSync({
      lists: [list({ id: 'list-3', position: 'a2', title: 'Errands' }), serverDefaultList, list({})],
    });

    // Act
    const { result } = renderHook(() => useListsSyncClient());

    // Assert
    await waitFor(() =>
      expect(result.current.lists.map((each) => each.title)).toEqual(['Tasks', 'Groceries', 'Errands']),
    );
  });

  it('adds a list after the last one, and sends it', async () => {
    // Arrange
    const { client, servers } = await startFakeSync();
    const { result } = renderHook(() => useListsSyncClient());
    await waitFor(() => expect(result.current.lists).toHaveLength(1));

    // Act
    await act(() => result.current.createList('Groceries'));

    // Assert
    expect(result.current.lists.map((each) => [each.title, each.position])).toEqual([
      ['Tasks', 'a0'],
      ['Groceries', 'a1'],
    ]);
    await client.flush(5_000);
    expect(servers.lists.rows.map((row) => row.title)).toEqual(['Tasks', 'Groceries']);
  });

  it('renames, moves and deletes a list, but never deletes Tasks', async () => {
    // Arrange
    await startFakeSync({ lists: [serverDefaultList, list({})] });
    const { result } = renderHook(() => useListsSyncClient());
    await waitFor(() => expect(result.current.lists).toHaveLength(2));
    const [tasks, groceries] = result.current.lists as [List, List];

    // Act
    await act(() => result.current.renameList(groceries.id, 'Shopping'));
    await act(() => result.current.moveList(groceries.id, null, tasks));

    // Assert
    expect(result.current.lists.map((each) => each.title)).toEqual(['Shopping', 'Tasks']);
    expect(result.current.canDeleteList(DEFAULT_LIST_ID)).toBe(false);

    // Act
    await act(() => result.current.deleteList(DEFAULT_LIST_ID));
    await act(() => result.current.deleteList(groceries.id));

    // Assert
    expect(result.current.lists.map((each) => each.title)).toEqual(['Tasks']);
  });

  it('re-orders even when two lists already share a position', async () => {
    // Arrange
    await startFakeSync({
      lists: [serverDefaultList, list({ position: 'a1' }), list({ id: 'list-3', position: 'a1', title: 'Errands' })],
    });
    const { result } = renderHook(() => useListsSyncClient());
    await waitFor(() => expect(result.current.lists).toHaveLength(3));
    const [tasks, first, second] = result.current.lists as [List, List, List];

    // Act — between two lists with the same position, no key fits without respacing
    await act(() => result.current.moveList(tasks.id, first, second));

    // Assert
    expect(result.current.lists.map((each) => each.id)).toEqual([first.id, tasks.id, second.id]);
    expect(new Set(result.current.lists.map((each) => each.position)).size).toBe(3);
  });
});
