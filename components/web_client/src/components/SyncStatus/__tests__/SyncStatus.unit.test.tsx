import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { SyncStatus } from '../SyncStatus';

describe('SyncStatus', () => {
  it('reads as clear when every change is synced', () => {
    // Arrange
    render(<SyncStatus active={false} onOpen={vi.fn()} state="synced" />);

    // Assert
    expect(screen.getByRole('button', { name: 'Sync clear' })).toHaveAttribute('data-status', 'clear');
  });

  it.each(['waiting', 'unreachable'] as const)('asks for attention when %s', (state) => {
    // Arrange
    render(<SyncStatus active={false} onOpen={vi.fn()} state={state} />);

    // Assert
    expect(screen.getByRole('button', { name: 'Sync needs attention' })).toHaveAttribute('data-status', 'attention');
  });

  it('marks itself as the current destination while Sync is open', () => {
    // Arrange
    render(<SyncStatus active onOpen={vi.fn()} state="synced" />);

    // Assert
    expect(screen.getByRole('button', { name: 'Sync clear' })).toHaveAttribute('aria-current', 'page');
  });

  it('opens the Sync destination when pressed', async () => {
    // Arrange
    const user = userEvent.setup();
    const onOpen = vi.fn();
    render(<SyncStatus active={false} onOpen={onOpen} state="synced" />);

    // Act
    await user.click(screen.getByRole('button', { name: 'Sync clear' }));

    // Assert
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
});
