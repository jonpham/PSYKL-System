import { act, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { getActiveListId, resetActiveListForTest, setActiveListId } from '../useActiveList';
import { useDefaultActiveList, useOpenList } from '../useListNavigation';

const lists = [
  { id: 'list-1', position: 'a0', title: 'Tasks' },
  { id: 'list-2', position: 'a1', title: 'Groceries' },
];

vi.mock('../useLists', () => ({
  useLists: () => ({ lists }),
}));

afterEach(() => {
  localStorage.clear();
  resetActiveListForTest();
  window.history.pushState({}, '', '/');
});

describe('useOpenList', () => {
  it('opens the chosen list and takes the user to it', () => {
    // Arrange
    window.history.pushState({}, '', '/lists');
    const { result } = renderHook(() => useOpenList());

    // Act
    act(() => result.current('list-2'));

    // Assert
    expect(getActiveListId()).toBe('list-2');
    expect(window.location.pathname).toBe('/');
  });
});

describe('useDefaultActiveList', () => {
  it('opens the first list when no list has been chosen on this device', async () => {
    // Arrange / Act
    renderHook(() => useDefaultActiveList());

    // Assert
    await waitFor(() => expect(getActiveListId()).toBe('list-1'));
  });

  it('leaves a list the user already chose open', async () => {
    // Arrange
    await setActiveListId('list-2');

    // Act
    renderHook(() => useDefaultActiveList());

    // Assert
    await act(async () => {
      await Promise.resolve();
    });
    expect(getActiveListId()).toBe('list-2');
  });
});
