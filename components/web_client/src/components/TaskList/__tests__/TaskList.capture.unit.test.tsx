import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { TaskList } from '../TaskList';

const mockUseTasks = vi.hoisted(() => vi.fn());

vi.mock('../../../hooks/useTasks', () => ({ useTasks: mockUseTasks }));
vi.mock('../../../hooks/useCompletedVisibility', () => ({
  useCompletedVisibility: () => ({ setShowCompleted: () => {}, showCompleted: true }),
}));

describe('TaskList capture (Unit)', () => {
  beforeEach(() => {
    mockUseTasks.mockReturnValue({ createTask: vi.fn(), error: null, loading: false, tasks: [] });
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
});
