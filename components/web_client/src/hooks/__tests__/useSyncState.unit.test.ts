import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { useSyncState } from '../useSyncState';

const discrepancy = vi.hoisted(() => ({ count: 0 }));

vi.mock('../useSyncDiscrepancy', () => ({
  useSyncDiscrepancy: () => ({ count: discrepancy.count, level: 'ok' }),
}));

function goOffline(offline: boolean): void {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(!offline);
  act(() => {
    window.dispatchEvent(new Event(offline ? 'offline' : 'online'));
  });
}

beforeEach(() => {
  discrepancy.count = 0;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useSyncState (Unit)', () => {
  it('is synced when nothing waits to be sent', () => {
    // Act
    const { result } = renderHook(() => useSyncState());

    // Assert
    expect(result.current).toBe('synced');
  });

  it('is waiting while changes wait to be sent', () => {
    // Arrange
    discrepancy.count = 2;

    // Act
    const { result } = renderHook(() => useSyncState());

    // Assert
    expect(result.current).toBe('waiting');
  });

  it('cannot reach PSYKL while changes wait and the browser is offline, and waits again once online', () => {
    // Arrange
    discrepancy.count = 1;
    const { result } = renderHook(() => useSyncState());

    // Act
    goOffline(true);

    // Assert
    expect(result.current).toBe('unreachable');

    // Act
    goOffline(false);

    // Assert
    expect(result.current).toBe('waiting');
  });
});
