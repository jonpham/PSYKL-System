import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { getActiveListId, resetActiveListForTest } from '../../../hooks/useActiveList';
import { ListsView } from '../ListsView';

const createList = vi.fn();
// Resolves, because the real `moveList` returns a promise and the page now
// attaches a rejection handler to it: a double that returns undefined makes
// the page throw where production would not.
const moveList = vi.fn().mockResolvedValue(undefined);
const lists = [
  { id: 'list-1', position: 'a0', title: 'Tasks' },
  { id: 'list-2', position: 'a1', title: 'Groceries' },
  { id: 'list-3', position: 'a2', title: 'Reading' },
];

vi.mock('../../../hooks/useLists', () => ({
  useLists: () => ({ createList, lists, moveList }),
}));

describe('ListsView', () => {
  beforeEach(() => {
    createList.mockClear();
    moveList.mockClear();
    moveList.mockResolvedValue(undefined);
  });

  afterEach(() => {
    localStorage.clear();
    resetActiveListForTest();
    window.history.pushState({}, '', '/');
  });

  it('shows its own header', () => {
    // Arrange / Act
    render(<ListsView />);

    // Assert
    expect(screen.getByRole('heading', { name: 'Lists' })).toBeInTheDocument();
  });

  it('creates a list when the name is committed with Return', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<ListsView />);
    await user.click(screen.getByRole('button', { name: 'New List' }));

    // Act
    await user.type(screen.getByLabelText('New list name'), 'Errands{Enter}');

    // Assert
    expect(createList).toHaveBeenCalledWith('Errands');
  });

  it('abandons the new list when the name is cancelled with Escape', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<ListsView />);
    await user.click(screen.getByRole('button', { name: 'New List' }));

    // Act
    await user.type(screen.getByLabelText('New list name'), 'Errands{Escape}');

    // Assert
    expect(createList).not.toHaveBeenCalled();
  });

  it('moves a list between the two neighbours it lands among', async () => {
    // Arrange — 'Reading' is last; moving it up puts it between 'Tasks' and 'Groceries'
    const user = userEvent.setup();
    render(<ListsView />);

    // Act
    await user.click(screen.getByRole('button', { name: 'Move Reading up' }));

    // Assert
    expect(moveList).toHaveBeenCalledWith('list-3', lists[0], lists[1]);
  });

  it('cannot move the first list up or the last list down', () => {
    // Arrange
    render(<ListsView />);

    // Assert
    expect(screen.getByRole('button', { name: 'Move Tasks up' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Move Reading down' })).toBeDisabled();
  });

  it('opens the list a user picks', async () => {
    // Arrange
    const user = userEvent.setup();
    window.history.pushState({}, '', '/lists');
    render(<ListsView />);

    // Act
    await user.click(screen.getByRole('button', { name: 'Groceries' }));

    // Assert
    expect(getActiveListId()).toBe('list-2');
    expect(window.location.pathname).toBe('/');
  });
});
