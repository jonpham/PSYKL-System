import { describe, expect, it, vi } from 'vitest';

import { createSyncStateTracker } from '../sync-state';

describe('createSyncStateTracker (Unit)', () => {
  it('starts synced', () => {
    // When / Then
    expect(createSyncStateTracker().getState()).toBe('synced');
  });

  it('waits after a local write, and is synced again once replication is in sync', () => {
    // Given
    const tracker = createSyncStateTracker();

    // When
    tracker.localWrite();

    // Then
    expect(tracker.getState()).toBe('waiting');

    // When
    tracker.inSync();

    // Then
    expect(tracker.getState()).toBe('synced');
  });

  it('cannot reach PSYKL after an error, until the next time it is in sync', () => {
    // Given
    const tracker = createSyncStateTracker();
    tracker.localWrite();

    // When
    tracker.error();

    // Then
    expect(tracker.getState()).toBe('unreachable');

    // When
    tracker.inSync();

    // Then
    expect(tracker.getState()).toBe('synced');
  });

  it('tells subscribers when the state changes, and only then', () => {
    // Given
    const tracker = createSyncStateTracker();
    const listener = vi.fn();
    const unsubscribe = tracker.subscribe(listener);

    // When
    tracker.localWrite();
    tracker.localWrite();
    unsubscribe();
    tracker.inSync();

    // Then
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
