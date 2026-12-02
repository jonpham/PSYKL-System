import { vi } from 'vitest';

import type { List, Task } from '../../../api/client';
import type { EntityRemote } from '../replication.push';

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

/** A server that keeps rows in memory and stamps its own clock on each write. */
function fakeServer<T extends { id: string; server_updated_at: string }>(rows: T[]): EntityRemote<T> & { rows: T[] } {
  let clock = Date.parse('2026-12-02T00:00:00.000Z');
  const write = (row: T) => {
    clock += 1000;
    const stamped = { ...row, server_updated_at: new Date(clock).toISOString() };
    rows.splice(0, rows.length, ...rows.filter((r) => r.id !== row.id), stamped);
    return Promise.resolve({ data: stamped, status: 201 });
  };
  const find = (id: string) => rows.find((row) => row.id === id) as T;
  return {
    create: vi.fn((doc: T) => write(doc)),
    listAll: () => Promise.resolve([...rows]),
    patch: vi.fn((id: string, changes: Partial<T>) => write({ ...find(id), ...changes })),
    remove: vi.fn((doc: T) => write({ ...find(doc.id), deleted_at: (doc as { deleted_at?: string }).deleted_at })),
    restore: vi.fn((id: string) => write({ ...find(id), deleted_at: null })),
    rows,
  };
}

export { fakeServer, list, task };
