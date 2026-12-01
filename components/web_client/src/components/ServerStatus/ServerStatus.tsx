import './server-status.css';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * The API path's header signal (Spec 6): while any read the server should have
 * answered is failing, one quiet icon says PSYKL cannot be reached, and a tap
 * tries every read on screen again. Nothing shows while the server answers.
 * Mounted only with Offline Mode off, in the slot the sync control uses with it
 * on.
 */
export function ServerStatus() {
  const queryClient = useQueryClient();
  const unreachable = useServerUnreachable();

  if (!unreachable) {
    return null;
  }

  return (
    <button
      aria-label="Can't reach PSYKL. Retry"
      className="psykl-server-status"
      onClick={() => void queryClient.refetchQueries({ type: 'active' })}
      type="button"
    >
      <span aria-hidden="true" className="psykl-glyph psykl-server-status__glyph">
        <svg viewBox="0 0 24 24">
          <path d="M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 1 0 0-15M6.7 6.7l10.6 10.6" />
        </svg>
      </span>
    </button>
  );
}

/** True while any query in the cache is in error (S6-2: a down server counts, not only a lost network). */
function useServerUnreachable(): boolean {
  const cache = useQueryClient().getQueryCache();
  const subscribe = useCallback((onChange: () => void) => cache.subscribe(onChange), [cache]);
  const read = useCallback(() => cache.getAll().some((query) => query.state.status === 'error'), [cache]);
  return useSyncExternalStore(subscribe, read);
}
