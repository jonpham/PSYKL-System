import type { List, Task } from '../../api/client';
import { listDeletedRemote } from '../../api/deleted.api-client';
import {
  createListRemote,
  deleteListRemote,
  listListsRemote,
  patchListRemote,
  restoreListRemote,
} from '../../api/lists.api-client';
import {
  createTaskRemote,
  deleteTaskRemote,
  type EntityApiResult,
  listTasksRemote,
  patchTaskRemote,
  restoreTaskRemote,
} from '../../api/tasks.api-client';
import type { Remotes } from './replication';

async function rows<T>(request: Promise<EntityApiResult<T>>): Promise<T> {
  const result = await request;
  if (result.status >= 400 || result.data === undefined) {
    throw new Error(`PSYKL answered ${result.status}`);
  }
  return result.data;
}

/** Today's endpoints, shaped for replication (Spec 7, ruling S7-5). */
const remotes: Remotes = {
  lists: {
    create: (doc, key) =>
      createListRemote({ id: doc.id, position: doc.position, title: doc.title, updated_at: doc.updated_at }, key),
    async listAll(): Promise<List[]> {
      const [live, deleted] = await Promise.all([rows(listListsRemote()), rows(listDeletedRemote())]);
      return [...live, ...deleted.lists];
    },
    patch: (id, changes, key) => patchListRemote(id, changes, key),
    remove: (doc, key) => deleteListRemote(doc.id, { deleted_at: doc.deleted_at ?? doc.updated_at }, key),
    restore: (doc, key) => restoreListRemote(doc.id, key, doc.updated_at),
  },
  tasks: {
    create: (doc, key) =>
      createTaskRemote({ id: doc.id, list_id: doc.list_id, title: doc.title, updated_at: doc.updated_at }, key),
    listAll: (): Promise<Task[]> => rows(listTasksRemote()),
    patch: (id, changes, key) => patchTaskRemote(id, changes, key),
    remove: (doc, key) =>
      deleteTaskRemote(doc.id, { deleted_at: doc.deleted_at ?? doc.updated_at, updated_at: doc.updated_at }, key),
    restore: (doc, key) => restoreTaskRemote(doc.id, key, doc.updated_at),
  },
};

export { remotes };
