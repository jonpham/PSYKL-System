import { addRxPlugin, createRxDatabase, type RxCollection, type RxDatabase, type RxStorage } from 'rxdb';
import { getRxStorageDexie } from 'rxdb/plugins/storage-dexie';

import type { List, Task } from '../../api/client';
import { listSchema, taskSchema } from './schema';

interface OfflineCollections {
  lists: RxCollection<List>;
  tasks: RxCollection<Task>;
}

type OfflineDatabase = RxDatabase<OfflineCollections>;

/** Offline Mode's store; a different name from the old one (ruling S7-6). */
const DATABASE_NAME = 'psykl-offline';
/** The hand-rolled sync's database, discarded on first open (Decision 19). */
const OLD_DATABASE_NAME = 'psykl';

let devStorage: Promise<RxStorage<unknown, unknown>> | undefined;

/** Development builds check every document against its schema; production
 * builds load neither dev-mode nor the validator. */
function storage(): Promise<RxStorage<unknown, unknown>> {
  if (!import.meta.env.DEV) {
    return Promise.resolve(getRxStorageDexie());
  }
  devStorage ??= Promise.all([import('rxdb/plugins/dev-mode'), import('rxdb/plugins/validate-ajv')]).then(
    ([{ disableWarnings, RxDBDevModePlugin }, { wrappedValidateAjvStorage }]) => {
      disableWarnings();
      addRxPlugin(RxDBDevModePlugin);
      return wrappedValidateAjvStorage({ storage: getRxStorageDexie() });
    },
  );
  return devStorage;
}

/** Never waits on another tab still holding the old database open. */
function deleteOldDatabase(): Promise<void> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.deleteDatabase(OLD_DATABASE_NAME);
      request.onsuccess = () => resolve();
      request.onerror = () => resolve();
      request.onblocked = () => resolve();
    } catch {
      resolve();
    }
  });
}

async function openOfflineDatabase(): Promise<OfflineDatabase> {
  const [rxStorage] = await Promise.all([storage(), deleteOldDatabase()]);
  const database = await createRxDatabase<OfflineCollections>({
    multiInstance: true,
    name: DATABASE_NAME,
    storage: rxStorage,
  });
  await database.addCollections({ lists: { schema: listSchema }, tasks: { schema: taskSchema } });
  return database;
}

export { openOfflineDatabase };
export type { OfflineDatabase };
