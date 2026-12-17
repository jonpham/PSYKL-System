import 'fake-indexeddb/auto';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { v7 as uuidv7 } from 'uuid';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { startFakeSync, stopFakeSync } from '../../../test/sync-client';
import { RecentlyDeletedView } from '../RecentlyDeletedView';

const dayMs = 24 * 60 * 60 * 1000;
let sync: Awaited<ReturnType<typeof startFakeSync>>;

beforeEach(async () => {
  sync = await startFakeSync();
});

afterEach(async () => {
  await stopFakeSync();
});

describe('RecentlyDeletedView', () => {
  it('shows its own header', () => {
    // Arrange / Act
    render(<RecentlyDeletedView />);

    // Assert
    expect(screen.getByRole('heading', { name: 'Recently Deleted' })).toBeInTheDocument();
  });

  it('shows "Nothing deleted in the last 30 days." when empty', async () => {
    // Arrange / Act
    render(<RecentlyDeletedView />);

    // Assert
    await waitFor(() => {
      expect(screen.getByText('Nothing deleted in the last 30 days.')).toBeVisible();
    });
  });

  it('shows a deleted Task with its remaining days and restores it', async () => {
    // Arrange
    const taskId = uuidv7();
    const deletedAt = new Date(Date.now() - 2 * dayMs).toISOString();
    await sync.client.tasks.save({
      id: taskId,
      user_id: 'local',
      title: 'Milk',
      created_at: deletedAt,
      completed_at: null,
      updated_at: deletedAt,
      server_updated_at: deletedAt,
      deleted_at: deletedAt,
      list_id: null,
    });
    render(<RecentlyDeletedView />);
    await waitFor(() => {
      expect(screen.getByRole('listitem', { name: 'Milk' })).toBeVisible();
    });
    expect(screen.getByText('28d')).toBeVisible();

    // Act
    await userEvent.click(screen.getByRole('button', { name: 'Restore Milk' }));

    // Assert
    await waitFor(() => {
      expect(screen.getByText('Nothing deleted in the last 30 days.')).toBeVisible();
    });
  });
});
