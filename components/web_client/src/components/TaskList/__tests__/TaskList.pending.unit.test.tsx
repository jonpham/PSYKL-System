// TaskList only reads the pending queue where IndexedDB exists (TaskList.tsx),
// so the guard needs a real implementation present for this suite.
import 'fake-indexeddb/auto';

import { act, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Task } from '../../../api/client';
import { TaskList } from '../TaskList';

const mockUseTasks = vi.hoisted(() => vi.fn());
// Stable across renders: usePendingTaskIds' effect depends on the shim's
// identity, so a fresh object per render would re-run it on every render.
const mockServiceClients = vi.hoisted(() => ({ tasks: { listPending: vi.fn() } }));
const mockListPending = mockServiceClients.tasks.listPending;

vi.mock('../../../hooks/useTasks', () => ({ useTasks: mockUseTasks }));
vi.mock('../../../hooks/useServiceClients', () => ({
  useServiceClients: () => mockServiceClients,
}));
vi.mock('../../../hooks/useCompletedVisibility', () => ({
  useCompletedVisibility: () => ({ setShowCompleted: () => {}, showCompleted: true }),
}));
vi.mock('../../../hooks/useSyncDiscrepancy', () => ({
  useSyncDiscrepancy: () => ({ count: 0, level: 'ok' }),
}));

const queuedTaskId = '01940000-0000-7000-8000-000000000010';
const tasks: Task[] = [
  {
    id: queuedTaskId,
    user_id: 'local',
    title: 'queued task',
    created_at: '2026-05-27T12:00:00.000Z',
    completed_at: null,
    updated_at: '2026-05-27T12:00:00.000Z',
    server_updated_at: '2026-05-27T12:00:00.500Z',
    deleted_at: null,
    list_id: null,
  },
];

/** Pending-sync dots are retired (Spec 7, ruling S7-2): a row waiting to sync
 * looks like any other. */
describe('TaskList rows waiting to sync (Unit)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    mockUseTasks.mockReturnValue({ error: null, loading: false, tasks });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('never marks a row pending sync, even long after its change was queued', async () => {
    // Arrange
    mockListPending.mockResolvedValue([queuedTaskId]);

    // Act
    render(<TaskList />);
    const item = await screen.findByRole('listitem', { name: 'queued task' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5000);
    });

    // Assert
    expect(item).not.toHaveAttribute('data-pending', 'true');
    expect(within(item).queryByLabelText(/pending sync/i)).not.toBeInTheDocument();
  });
});
