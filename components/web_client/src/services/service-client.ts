import { v7 as uuidv7 } from 'uuid';

import type { EntityApiResult } from '../api/tasks.api-client';

interface EntityApiClient<TEntity, TInput, TPatchInput, TDeleteInput> {
  create(input: TInput, idempotencyKey: string): Promise<EntityApiResult<TEntity>>;
  delete(id: string, input: TDeleteInput, idempotencyKey: string): Promise<EntityApiResult<TEntity>>;
  list(): Promise<EntityApiResult<TEntity[]>>;
  patch(id: string, input: TPatchInput, idempotencyKey: string): Promise<EntityApiResult<TEntity>>;
  restore(id: string, idempotencyKey: string): Promise<EntityApiResult<TEntity>>;
}

/**
 * The API path's client for one entity: each call goes to the server and
 * waits for it. The sync path does not use it; it reads and writes through
 * the Sync Client (online-offline-modes Spec 7).
 */
interface ServiceClientConfig<TEntity, TInput, TPatchInput, TDeleteInput> {
  apiClient: EntityApiClient<TEntity, TInput, TPatchInput, TDeleteInput>;
}

interface ServiceClient<TEntity, TInput, TPatchInput, TDeleteInput> {
  create(entityId: string, body: TInput, optimistic: TEntity): Promise<TEntity>;
  delete(entityId: string, body: TDeleteInput, optimistic: TEntity): Promise<void>;
  list(): Promise<TEntity[]>;
  patch(entityId: string, body: TPatchInput, optimistic: TEntity): Promise<TEntity>;
  restore(entityId: string, body: unknown, optimistic: TEntity): Promise<TEntity>;
}

function createServiceClient<TEntity, TInput, TPatchInput, TDeleteInput>(
  config: ServiceClientConfig<TEntity, TInput, TPatchInput, TDeleteInput>,
): ServiceClient<TEntity, TInput, TPatchInput, TDeleteInput> {
  return {
    async create(_entityId, body) {
      return unwrap(await config.apiClient.create(body, uuidv7()), 'create');
    },
    async patch(entityId, body) {
      return unwrap(await config.apiClient.patch(entityId, body, uuidv7()), 'patch');
    },
    async delete(entityId, body) {
      unwrap(await config.apiClient.delete(entityId, body, uuidv7()), 'delete');
    },
    async restore(entityId) {
      return unwrap(await config.apiClient.restore(entityId, uuidv7()), 'restore');
    },
    async list() {
      return unwrap(await config.apiClient.list(), 'list');
    },
  };
}

function unwrap<T>(result: EntityApiResult<T>, op: string): T {
  if (result.error || !result.data) {
    throw new Error(`${op} failed: ${JSON.stringify(result.error)}`);
  }
  return result.data;
}

export { createServiceClient };
export type { EntityApiClient, ServiceClient, ServiceClientConfig };
