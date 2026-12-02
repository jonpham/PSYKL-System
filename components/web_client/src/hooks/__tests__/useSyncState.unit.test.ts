import 'fake-indexeddb/auto';

import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { startFakeSync, stopFakeSync } from '../../test/sync-client';
import { useSyncState } from '../useSyncState';

afterEach(async () => {
  await stopFakeSync();
});

describe('useSyncState (Unit)', () => {
  it("follows the Sync Client's state", async () => {
    // Arrange
    const { client, servers } = await startFakeSync();
    servers.tasks.listAll = () => Promise.reject(new TypeError('Failed to fetch'));
    const { result } = renderHook(() => useSyncState());
    expect(result.current).toBe('synced');

    // Act
    act(() => client.flush(50));

    // Assert
    await waitFor(() => expect(result.current).toBe('unreachable'));
  });
});
