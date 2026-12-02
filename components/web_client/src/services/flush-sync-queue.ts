import { closeSyncClient, getSyncClient } from './sync/sync-client';

const FLUSH_TIMEOUT_MS = 5_000;

/**
 * Sends every change waiting on this device before Offline Mode turns off
 * (online-offline-modes DESIGN.md Decision 11), waiting at most `timeoutMs`,
 * then stops syncing. It never rejects: whatever is not sent stays in the
 * offline store and goes out the next time Offline Mode is on. Lives in `services/` so Settings never
 * imports `services/sync/` (Premise 3).
 */
async function flushSyncQueue(timeoutMs = FLUSH_TIMEOUT_MS): Promise<void> {
  try {
    await getSyncClient().flush(timeoutMs);
  } catch (error: unknown) {
    console.warn('Could not send waiting changes before turning Offline Mode off', error);
  }
  try {
    await closeSyncClient();
  } catch {
    // Closing a store that failed to open has nothing to stop.
  }
}

export { FLUSH_TIMEOUT_MS, flushSyncQueue };
