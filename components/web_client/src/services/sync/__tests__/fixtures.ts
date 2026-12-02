import type { List, Task } from '../../../api/client';

function task(overrides: Partial<Task> = {}): Task {
  return {
    completed_at: null,
    created_at: '2026-12-01T09:00:00.000Z',
    deleted_at: null,
    id: 'task-1',
    list_id: 'list-1',
    server_updated_at: '2026-12-01T09:00:01.000Z',
    title: 'post the letter',
    updated_at: '2026-12-01T09:00:00.000Z',
    user_id: 'local',
    ...overrides,
  };
}

function list(overrides: Partial<List> = {}): List {
  return {
    created_at: '2026-12-01T09:00:00.000Z',
    deleted_at: null,
    id: 'list-1',
    position: 'a0',
    server_updated_at: '2026-12-01T09:00:01.000Z',
    title: 'Groceries',
    updated_at: '2026-12-01T09:00:00.000Z',
    user_id: 'local',
    ...overrides,
  };
}

export { list, task };
