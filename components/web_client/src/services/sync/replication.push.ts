import type { EntityApiResult } from '../../api/tasks.api-client';
import type { ServerRow } from './replication.pull';

interface SyncedRow extends ServerRow {
  deleted_at: string | null;
  updated_at: string;
}

type WithDeleted<T> = T & { _deleted: boolean };

interface PushRow<T> {
  assumedMasterState?: WithDeleted<T>;
  newDocumentState: WithDeleted<T>;
}

/** The server calls one collection's replication needs. */
interface EntityRemote<T> {
  create(doc: T, idempotencyKey: string): Promise<EntityApiResult<T>>;
  listAll(): Promise<T[]>;
  patch(id: string, changes: Partial<T> & { updated_at: string }, idempotencyKey: string): Promise<EntityApiResult<T>>;
  remove(doc: T, idempotencyKey: string): Promise<EntityApiResult<T>>;
  restore(id: string, idempotencyKey: string): Promise<EntityApiResult<T>>;
}

interface PushOptions<T> {
  /** Ids the server seeds itself (the default list, Decision 15), never POSTed. */
  neverCreate?: (id: string) => boolean;
  /** Fields an edit may change; only those that changed are sent. */
  patchFields: readonly (keyof T)[];
}

/** The server refused the change; what it holds now replaces it locally. */
class Refused extends Error {}

function withoutMeta<T extends SyncedRow>(doc: WithDeleted<T>): T {
  const copy: Partial<WithDeleted<T>> = { ...doc };
  delete copy._deleted;
  return copy as unknown as T;
}

async function send<T>(request: Promise<EntityApiResult<T>>): Promise<T> {
  const result = await request;
  if (result.status >= 500 || (result.status < 400 && result.data === undefined)) {
    throw new Error(`PSYKL answered ${result.status}`);
  }
  if (result.status >= 400) {
    throw new Refused();
  }
  return result.data as T;
}

function differs<T extends SyncedRow>(a: T, b: T): boolean {
  return (Object.keys(a) as (keyof T)[]).some((key) => key !== 'server_updated_at' && a[key] !== b[key]);
}

/**
 * Maps each changed document to today's endpoints (Spec 7, ruling S7-5):
 * new → POST, `deleted_at` set → DELETE, cleared → restore, otherwise PATCH.
 * The server keeps the newer `updated_at`, so its answer is the truth: when it
 * differs from what was sent, or the server refuses, it is returned as the
 * conflict and the local document takes it (ruling S7-7). A network failure or
 * a 5xx throws, and replication retries.
 */
function createPushHandler<T extends SyncedRow>(remote: EntityRemote<T>, options: PushOptions<T>) {
  async function pushOne({ assumedMasterState, newDocumentState }: PushRow<T>): Promise<WithDeleted<T> | null> {
    const wanted = withoutMeta(newDocumentState);
    const key = (change: string) => `${wanted.id}:${wanted.updated_at}:${change}`;
    if (!assumedMasterState && options.neverCreate?.(wanted.id)) {
      return null;
    }
    try {
      let server = assumedMasterState
        ? withoutMeta(assumedMasterState)
        : await send(remote.create(wanted, key('create')));
      if (server.deleted_at !== null && wanted.deleted_at === null) {
        server = await send(remote.restore(wanted.id, key('restore')));
      }
      const changed = options.patchFields.filter((field) => server[field] !== wanted[field]);
      if (changed.length > 0 && wanted.deleted_at === null) {
        const changes = Object.fromEntries(changed.map((field) => [field, wanted[field]]));
        server = await send(
          remote.patch(wanted.id, { ...changes, updated_at: wanted.updated_at } as never, key('patch')),
        );
      }
      if (server.deleted_at === null && wanted.deleted_at !== null) {
        server = await send(remote.remove(wanted, key('delete')));
      }
      return differs(server, wanted) ? { ...server, _deleted: false } : null;
    } catch (error) {
      if (!(error instanceof Refused)) {
        throw error;
      }
      const current = (await remote.listAll()).find((row) => row.id === wanted.id);
      return current ? { ...current, _deleted: false } : { ...newDocumentState, _deleted: true };
    }
  }

  return async (rows: PushRow<T>[]): Promise<WithDeleted<T>[]> => {
    const conflicts: WithDeleted<T>[] = [];
    for (const row of rows) {
      const conflict = await pushOne(row);
      if (conflict) {
        conflicts.push(conflict);
      }
    }
    return conflicts;
  };
}

export { createPushHandler };
export type { EntityRemote, PushRow, SyncedRow, WithDeleted };
