import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import type { List } from '../../../api/client';
import { resetActiveListForTest, setActiveListId } from '../../../hooks/useActiveList';
import { serverDefaultList, startFakeSync, stopFakeSync } from '../../../test/sync-client';
import { TasksView } from '../TasksView';

// Only a list other than the default one can be deleted.
const errands: List = { ...serverDefaultList, id: 'list-2', position: 'a1', title: 'Errands' };

afterEach(async () => {
  await stopFakeSync();
  localStorage.clear();
  resetActiveListForTest();
});

describe('TasksView delete question (Unit)', () => {
  it('drops an unanswered delete question when the list is left', async () => {
    // Arrange — the question belongs to one visit, not to a store that outlives it
    await startFakeSync({ lists: [serverDefaultList, errands] });
    await setActiveListId(errands.id);
    const { unmount } = render(<TasksView />);
    await userEvent.click(await screen.findByRole('button', { name: 'List options' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete List' }));
    expect(screen.getByRole('dialog', { name: 'Delete "Errands"?' })).toBeInTheDocument();

    // Act — the user leaves the list and comes back
    unmount();
    render(<TasksView />);

    // Assert
    expect(await screen.findByRole('heading', { name: 'Errands' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
