import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import type { UseRecentlyDeletedResult } from '../../../hooks/useRecentlyDeleted';
import { RecentlyDeletedView } from '../RecentlyDeletedView';

const mockUseRecentlyDeleted = vi.hoisted(() => vi.fn<() => UseRecentlyDeletedResult>());
vi.mock('../../../hooks/useRecentlyDeleted', () => ({ useRecentlyDeleted: mockUseRecentlyDeleted }));

const milk = {
  daysRemaining: 30,
  deletedAt: new Date().toISOString(),
  id: 'milk',
  title: 'Milk',
  type: 'task' as const,
};

function result(overrides: Partial<UseRecentlyDeletedResult>): UseRecentlyDeletedResult {
  return { items: [], restore: vi.fn(), restoring: new Set(), unreachable: false, ...overrides };
}

afterEach(() => {
  mockUseRecentlyDeleted.mockReset();
});

describe('RecentlyDeletedView on the online path (Unit)', () => {
  it('says PSYKL cannot be reached instead of claiming nothing was deleted', () => {
    // Arrange
    mockUseRecentlyDeleted.mockReturnValue(result({ unreachable: true }));

    // Act
    render(<RecentlyDeletedView />);

    // Assert
    expect(screen.getByText("Can't reach PSYKL.")).toBeInTheDocument();
    expect(screen.queryByText('Nothing deleted in the last 30 days.')).not.toBeInTheDocument();
  });

  it('disables Restore while that item is with the server', () => {
    // Arrange
    mockUseRecentlyDeleted.mockReturnValue(result({ items: [milk], restoring: new Set(['milk']) }));

    // Act
    render(<RecentlyDeletedView />);

    // Assert
    expect(screen.getByRole('button', { name: 'Restore Milk' })).toBeDisabled();
  });
});
