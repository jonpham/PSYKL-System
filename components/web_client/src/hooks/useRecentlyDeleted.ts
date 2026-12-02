import { useRecentlyDeletedApiClient } from './useRecentlyDeleted.api';
import type { DeletedItem } from './useRecentlyDeleted.items';
import { useRecentlyDeletedSyncClient } from './useRecentlyDeleted.sync';
import { useUserSettings } from './useUserSettings';

interface UseRecentlyDeletedResult {
  items: DeletedItem[];
  restore(item: DeletedItem): Promise<void>;
  /** Ids whose restore is with the server; a repeat restore of one sends nothing. */
  restoring: ReadonlySet<string>;
  /** Nothing to show because the server could not be read (API path only). */
  unreachable: boolean;
}

/**
 * The data-path seam for Recently Deleted (online-offline-modes DESIGN.md
 * Decision 1); see `useLists` for why branching between two hooks is safe.
 */
function useRecentlyDeleted(): UseRecentlyDeletedResult {
  const { offlineMode } = useUserSettings();
  return offlineMode ? useRecentlyDeletedSyncClient() : useRecentlyDeletedApiClient();
}

export { useRecentlyDeleted };
export type { DeletedItem, UseRecentlyDeletedResult };
