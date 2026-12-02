import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { TaskList } from '../TaskList';

vi.mock('../../../hooks/useTasks', () => ({
  useTasks: () => ({ createTask: vi.fn(), error: 'Failed to load tasks', loading: false, tasks: [] }),
}));
vi.mock('../../../hooks/useCompletedVisibility', () => ({
  useCompletedVisibility: () => ({ setShowCompleted: () => {}, showCompleted: true }),
}));

describe('TaskList load error (Unit)', () => {
  it('says PSYKL cannot be reached when there is nothing to show', () => {
    // Act
    render(<TaskList />);

    // Assert
    expect(screen.getByRole('alert')).toHaveTextContent("Can't reach PSYKL.");
  });
});
