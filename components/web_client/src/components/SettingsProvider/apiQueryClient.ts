import { QueryClient } from '@tanstack/react-query';

/** How often a read the server did not answer is tried again (Spec 6, S6-3). */
const RETRY_UNREACHABLE_MS = 30_000;

/**
 * The cache behind one Offline Mode off session. A failed read is retried once
 * at once, then every 30 seconds until the server answers; TanStack Query also
 * refetches on reconnect and on returning to the window. Reads the server
 * answered are never polled.
 */
function createApiQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        refetchInterval: (query) => (query.state.status === 'error' ? RETRY_UNREACHABLE_MS : false),
        retry: 1,
      },
    },
  });
}

export { createApiQueryClient };
