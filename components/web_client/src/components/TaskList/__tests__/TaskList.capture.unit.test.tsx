import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { UserSettingsContext } from '../../../hooks/useUserSettings';
import { TaskList } from '../TaskList';

const mockUseTasks = vi.hoisted(() => vi.fn());
const mockUseSyncDiscrepancy = vi.hoisted(() => vi.fn());

vi.mock('../../../hooks/useTasks', () => ({ useTasks: mockUseTasks }));
vi.mock('../../../hooks/useCompletedVisibility', () => ({
  useCompletedVisibility: () => ({ setShowCompleted: () => {}, showCompleted: true }),
}));
vi.mock('../../../hooks/useSyncDiscrepancy', () => ({ useSyncDiscrepancy: mockUseSyncDiscrepancy }));

describe('TaskList capture (Unit)', () => {
  beforeEach(() => {
    mockUseTasks.mockReturnValue({ createTask: vi.fn(), error: null, loading: false, tasks: [] });
    mockUseSyncDiscrepancy.mockReturnValue({ count: 0, level: 'ok' });
  });

  it('opens a capture row from the add control', async () => {
    // Arrange
    const user = userEvent.setup();
    render(<TaskList />);

    // Act
    await user.click(screen.getByRole('button', { name: 'New Task' }));

    // Assert
    expect(screen.getByRole('textbox', { name: 'New task title' })).toBeInTheDocument();
  });

  it('offers New Task however many changes wait to sync', () => {
    // Arrange — the old queue's ceiling is retired (Spec 7, ruling S7-2)
    mockUseSyncDiscrepancy.mockReturnValue({ count: 100, level: 'ceiling' });

    // Act
    render(<TaskList />);

    // Assert
    expect(screen.getByRole('button', { name: 'New Task' })).toBeEnabled();
  });

  it('keeps capture open with Offline Mode off, however many changes wait in the sync queue', () => {
    // Arrange — changes left queued from before switching off; this path never queues
    mockUseSyncDiscrepancy.mockClear().mockReturnValue({ count: 100, level: 'ceiling' });

    // Act
    render(
      <UserSettingsContext.Provider value={{ offlineMode: false, sendingChanges: false, setOfflineMode: () => {} }}>
        <TaskList />
      </UserSettingsContext.Provider>,
    );

    // Assert
    expect(screen.getByRole('button', { name: 'New Task' })).toBeEnabled();
    expect(mockUseSyncDiscrepancy).not.toHaveBeenCalled();
  });
});
