import type { List, ListDeleteInput, ListInput, ListPatchInput } from '../api/client';
import {
  createListRemote,
  deleteListRemote,
  listListsRemote,
  patchListRemote,
  restoreListRemote,
} from '../api/lists.api-client';
import { createServiceClient, type EntityApiClient, type ServiceClient } from './service-client';

const listApiClient: EntityApiClient<List, ListInput, ListPatchInput, ListDeleteInput> = {
  create: createListRemote,
  delete: deleteListRemote,
  list: listListsRemote,
  patch: patchListRemote,
  restore: restoreListRemote,
};

type ListServiceClient = ServiceClient<List, ListInput, ListPatchInput, ListDeleteInput>;

/** The inner clients above are the singletons; this shim is rebuilt per
 * Offline Mode (DESIGN.md Decision 6). */
function createListServiceClient(): ListServiceClient {
  return createServiceClient({ apiClient: listApiClient });
}

export { createListServiceClient };
export type { ListServiceClient };
