import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { v7 as uuidv7 } from 'uuid';

import type { List } from '../api/client';
import { isDefaultList } from '../services/default-list';
import { getSyncClient } from '../services/sync/sync-client';
import type { UseListsResult } from './useLists';

/**
 * The sync path for Lists (Offline Mode on): open lists in position order from
 * the Sync Client's RxDB store. Offline positions and the default list are the
 * Sync Client's (Decision 7); every write shows at once and replication sends it.
 */
function useListsSyncClient(): UseListsResult {
  const { lists: store } = getSyncClient();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const lists = useMemo(
    () =>
      snapshot.rows
        .filter((list) => list.deleted_at === null)
        .sort((left, right) => (left.position < right.position ? -1 : left.position > right.position ? 1 : 0)),
    [snapshot],
  );

  const createList = useCallback(
    (title: string): Promise<List> => {
      const now = new Date().toISOString();
      return store.save({
        created_at: now,
        deleted_at: null,
        id: uuidv7(),
        position: store.nextPosition(),
        server_updated_at: now,
        title,
        updated_at: now,
        user_id: 'local',
      });
    },
    [store],
  );

  const canDeleteList = useCallback((id: string) => lists.length > 1 && !isDefaultList(id), [lists]);

  const deleteList = useCallback(
    async (id: string, deletedAt?: string): Promise<void> => {
      const existing = lists.find((list) => list.id === id);
      if (!existing || !canDeleteList(id)) {
        return;
      }
      const deleted_at = deletedAt ?? new Date().toISOString();
      await store.save({ ...existing, deleted_at, updated_at: deleted_at });
    },
    [canDeleteList, lists, store],
  );

  const moveList = useCallback(
    async (id: string, before: List | null, after: List | null): Promise<void> => {
      const existing = lists.find((list) => list.id === id);
      if (!existing) {
        return;
      }
      const updated_at = new Date().toISOString();
      const { position, respaced } = store.positionBetween(before, after);
      for (const list of respaced.filter((each) => each.id !== id)) {
        await store.save({ ...list, updated_at });
      }
      await store.save({ ...existing, position, updated_at });
    },
    [lists, store],
  );

  const renameList = useCallback(
    async (id: string, title: string): Promise<void> => {
      const existing = lists.find((list) => list.id === id);
      if (existing) {
        await store.save({ ...existing, title, updated_at: new Date().toISOString() });
      }
    },
    [lists, store],
  );

  return { canDeleteList, createList, deleteList, lists, moveList, renameList };
}

export { useListsSyncClient };
