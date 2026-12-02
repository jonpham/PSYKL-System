import { afterEach, describe, expect, it, vi } from 'vitest';

const { mockFlush } = vi.hoisted(() => ({ mockFlush: vi.fn() }));
vi.mock('../sync/sync-client', () => ({ getSyncClient: () => ({ flush: mockFlush }) }));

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
});
