import { beforeEach, describe, expect, it, vi } from 'vitest';

import { remotes } from '../remotes';
import { list, task } from './fixtures';

const api = vi.hoisted(() => ({
  restoreTaskRemote: vi.fn(),
  createListRemote: vi.fn(),
  createTaskRemote: vi.fn(),
  deleteListRemote: vi.fn(),
  deleteTaskRemote: vi.fn(),
  listDeletedRemote: vi.fn(),
  listListsRemote: vi.fn(),
  listTasksRemote: vi.fn(),
}));

vi.mock('../../../api/lists.api-client', () => api);
vi.mock('../../../api/tasks.api-client', () => api);
vi.mock('../../../api/deleted.api-client', () => api);

beforeEach(() => {
  vi.clearAllMocks();
});

describe('remotes (Unit)', () => {
  it('reads lists from the live and the recently deleted lists', async () => {
    // Given
    const gone = list({ deleted_at: '2026-12-01T10:00:00.000Z', id: 'list-2' });
    api.listListsRemote.mockResolvedValue({ data: [list()], status: 200 });
    api.listDeletedRemote.mockResolvedValue({ data: { lists: [gone], tasks: [] }, status: 200 });

    // When / Then
    await expect(remotes.lists.listAll()).resolves.toEqual([list(), gone]);
  });

  it('throws when the server cannot list, so the pull is retried', async () => {
    // Given
    api.listTasksRemote.mockResolvedValue({ error: { message: 'down' }, status: 503 });

    // When / Then
    await expect(remotes.tasks.listAll()).rejects.toThrow();
  });

  it('creates a task with the fields the server accepts', async () => {
    // Given
    api.createTaskRemote.mockResolvedValue({ data: task(), status: 201 });

    // When
    await remotes.tasks.create(task({ completed_at: '2026-12-01T09:30:00.000Z' }), 'key');

    // Then
    expect(api.createTaskRemote).toHaveBeenCalledWith(
      { id: 'task-1', list_id: 'list-1', title: 'post the letter', updated_at: '2026-12-01T09:00:00.000Z' },
      'key',
    );
  });

  it('deletes with the time the user deleted', async () => {
    // Given
    const gone = task({ deleted_at: '2026-12-01T10:00:00.000Z', updated_at: '2026-12-01T10:00:00.000Z' });
    api.deleteTaskRemote.mockResolvedValue({ data: gone, status: 200 });
    api.deleteListRemote.mockResolvedValue({ data: list(), status: 200 });

    // When
    await remotes.tasks.remove(gone, 'key');
    await remotes.lists.remove(list({ deleted_at: '2026-12-01T10:00:00.000Z' }), 'key');

    // Then
    expect(api.deleteTaskRemote).toHaveBeenCalledWith(
      'task-1',
      { deleted_at: '2026-12-01T10:00:00.000Z', updated_at: '2026-12-01T10:00:00.000Z' },
      'key',
    );
    expect(api.deleteListRemote).toHaveBeenCalledWith('list-1', { deleted_at: '2026-12-01T10:00:00.000Z' }, 'key');
  });

  it('restores with the time the user restored, so a retry sends the same request', async () => {
    // Given
    const back = task({ updated_at: '2026-12-01T11:00:00.000Z' });
    api.restoreTaskRemote.mockResolvedValue({ data: back, status: 200 });

    // When
    await remotes.tasks.restore(back, 'key');

    // Then
    expect(api.restoreTaskRemote).toHaveBeenCalledWith('task-1', 'key', '2026-12-01T11:00:00.000Z');
  });
});
