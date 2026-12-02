import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { v7 as uuidv7 } from 'uuid';

import type { Task, TaskDeleteInput, TaskPatchInput } from '../api/client';
import { DEFAULT_LIST_ID } from '../services/default-list';
import { getSyncClient } from '../services/sync/sync-client';
import { useActiveListId } from './useActiveList';
import type { UseTasksResult } from './useTasks';

/**
 * The sync path for Tasks (Offline Mode on): open tasks of the active list,
 * newest first, read from the Sync Client's RxDB store. Every write shows at
 * once and replication sends it (online-offline-modes Decision 19). Same
 * result type as the API path (Decision 1).
 */
function useTasksSyncClient(): UseTasksResult {
  const { tasks: store } = getSyncClient();
  const snapshot = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const activeListId = useActiveListId();

  const tasks = useMemo(
    () =>
      snapshot.rows
        .filter((task) => task.deleted_at === null && isInList(task, activeListId))
        .sort((left, right) => right.created_at.localeCompare(left.created_at)),
    [snapshot, activeListId],
  );

  const createTask = useCallback(
    async (title: string): Promise<Task> => {
      const now = new Date().toISOString();
      return store.save({
        completed_at: null,
        created_at: now,
        deleted_at: null,
        id: uuidv7(),
        list_id: activeListId ?? DEFAULT_LIST_ID,
        server_updated_at: now,
        title,
        updated_at: now,
        user_id: 'local',
      });
    },
    [activeListId, store],
  );

  const patchTask = useCallback(
    (_id: string, body: TaskPatchInput, optimistic: Task) => store.save({ ...optimistic, ...body }),
    [store],
  );

  const deleteTask = useCallback(
    async (_id: string, body: TaskDeleteInput, optimistic: Task): Promise<void> => {
      await store.save({ ...optimistic, ...body });
    },
    [store],
  );

  return { createTask, deleteTask, error: null, loading: !snapshot.loaded, patchTask, tasks };
}

/** A list-less task (from before lists) belongs to Tasks, the default list. */
function isInList(task: Task, activeListId: string | null): boolean {
  if (activeListId === null || task.list_id === activeListId) {
    return true;
  }
  return task.list_id === null && activeListId === DEFAULT_LIST_ID;
}

export { useTasksSyncClient };
