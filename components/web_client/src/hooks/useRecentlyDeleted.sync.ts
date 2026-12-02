import { useCallback, useMemo, useSyncExternalStore } from 'react';

import { getSyncClient } from '../services/sync/sync-client';
import type { UseRecentlyDeletedResult } from './useRecentlyDeleted';
import { cascadedWith, type DeletedItem, toDeletedItems } from './useRecentlyDeleted.items';

const NOTHING_RESTORING: ReadonlySet<string> = new Set();

/**
 * Recently Deleted on the sync path: soft-deleted rows in the Sync Client's
 * store, which replication keeps in step with the server. Restoring a list
 * restores the tasks deleted with it.
 */
function useRecentlyDeletedSyncClient(): UseRecentlyDeletedResult {
  const { lists, tasks } = getSyncClient();
  const listSnapshot = useSyncExternalStore(lists.subscribe, lists.getSnapshot);
  const taskSnapshot = useSyncExternalStore(tasks.subscribe, tasks.getSnapshot);
  const items = useMemo(
    () => toDeletedItems([...taskSnapshot.rows], [...listSnapshot.rows]),
    [listSnapshot, taskSnapshot],
  );

  const restore = useCallback(
    async (item: DeletedItem): Promise<void> => {
      const updated_at = new Date().toISOString();
      if (item.type === 'task') {
        const existing = taskSnapshot.rows.find((task) => task.id === item.id);
        if (existing) await tasks.save({ ...existing, deleted_at: null, updated_at });
        return;
      }
      const existing = listSnapshot.rows.find((list) => list.id === item.id);
      if (!existing) {
        return;
      }
      await lists.save({ ...existing, deleted_at: null, updated_at });
      for (const task of cascadedWith(existing, [...taskSnapshot.rows])) {
        await tasks.save({ ...task, deleted_at: null, updated_at });
      }
    },
    [listSnapshot, lists, taskSnapshot, tasks],
  );

  return { items, restore, restoring: NOTHING_RESTORING, unreachable: false };
}

export { useRecentlyDeletedSyncClient };
