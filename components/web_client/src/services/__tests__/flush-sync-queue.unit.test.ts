import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockClose, mockFlush } = vi.hoisted(() => ({ mockClose: vi.fn(), mockFlush: vi.fn() }));
vi.mock('../sync/sync-client', () => ({ closeSyncClient: mockClose, getSyncClient: () => ({ flush: mockFlush }) }));

import { FLUSH_TIMEOUT_MS, flushSyncQueue } from '../flush-sync-queue';

afterEach(() => {
  vi.clearAllMocks();
});

describe('flushSyncQueue', () => {
  it('asks the Sync Client to send everything, giving up after 5 seconds', async () => {
    // Given
    mockFlush.mockResolvedValue(undefined);

    // When
    await flushSyncQueue();

    // Then
    expect(FLUSH_TIMEOUT_MS).toBe(5_000);
    expect(mockFlush).toHaveBeenCalledWith(5_000);
  });

  it('resolves even when the flush throws', async () => {
    // Given
    mockFlush.mockRejectedValue(new Error('IndexedDB unavailable'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});

    // When / Then
    await expect(flushSyncQueue()).resolves.toBeUndefined();
  });

  it('stops syncing once the flush is over, so nothing is sent while Offline Mode is off', async () => {
    // Given
    mockFlush.mockResolvedValue(undefined);

    // When
    await flushSyncQueue();

    // Then
    expect(mockClose).toHaveBeenCalledTimes(1);
    expect(mockClose.mock.invocationCallOrder[0]).toBeGreaterThan(mockFlush.mock.invocationCallOrder[0]!);
  });
});
