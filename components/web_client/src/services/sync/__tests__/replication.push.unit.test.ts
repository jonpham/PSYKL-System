import { describe, expect, it, vi } from 'vitest';

import type { Task } from '../../../api/client';
import type { EntityRemote } from '../replication.push';
import { createPushHandler, idempotencyKey } from '../replication.push';
import { task } from './fixtures';

function remote(overrides: Partial<EntityRemote<Task>> = {}) {
  const answer = (doc: Task) => Promise.resolve({ data: doc, status: 200 });
  return {
    // The server creates with the title, list and time only (TaskInput).
    create: vi.fn((doc: Task) => answer({ ...doc, completed_at: null, deleted_at: null })),
    listAll: vi.fn(() => Promise.resolve([] as Task[])),
    patch: vi.fn((id: string, changes: Partial<Task>) => answer(task({ id, ...changes }))),
    remove: vi.fn((doc: Task) => answer(doc)),
    restore: vi.fn((doc: Task) => answer({ ...doc, deleted_at: null })),
    ...overrides,
  };
}

const saved = { ...task(), _deleted: false };
const patchFields = ['title', 'completed_at', 'list_id'] as const;

describe('createPushHandler (Unit)', () => {
  it('keys each change with a UUID v7 the server accepts, the same on every retry', () => {
    // When
    const key = idempotencyKey('task-1', '2026-12-01T09:00:00.000Z', 'create');

    // Then
    expect(key).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(idempotencyKey('task-1', '2026-12-01T09:00:00.000Z', 'create')).toBe(key);
    expect(idempotencyKey('task-1', '2026-12-01T09:00:00.000Z', 'patch')).not.toBe(key);
    expect(idempotencyKey('task-2', '2026-12-01T09:00:00.000Z', 'create')).not.toBe(key);
  });

  it('creates a document the server has not seen, keyed by id, time and change', async () => {
    // Given
    const api = remote();
    const push = createPushHandler(api, { patchFields });

    // When
    const conflicts = await push([{ newDocumentState: saved }]);

    // Then
    expect(api.create).toHaveBeenCalledWith(task(), idempotencyKey('task-1', '2026-12-01T09:00:00.000Z', 'create'));
    expect(conflicts).toEqual([]);
  });

  it('sends only the changed fields of an edit', async () => {
    // Given
    const api = remote();
    const push = createPushHandler(api, { patchFields });
    const edited = { ...saved, title: 'post both letters', updated_at: '2026-12-01T10:00:00.000Z' };

    // When
    await push([{ assumedMasterState: saved, newDocumentState: edited }]);

    // Then
    expect(api.patch).toHaveBeenCalledWith(
      'task-1',
      { title: 'post both letters', updated_at: '2026-12-01T10:00:00.000Z' },
      idempotencyKey('task-1', '2026-12-01T10:00:00.000Z', 'patch'),
    );
  });

  it('deletes a document whose deleted_at was set, and restores one whose deleted_at was cleared', async () => {
    // Given
    const api = remote();
    const push = createPushHandler(api, { patchFields });
    const gone = { ...saved, deleted_at: '2026-12-01T10:00:00.000Z', updated_at: '2026-12-01T10:00:00.000Z' };
    const back = { ...saved, updated_at: '2026-12-01T11:00:00.000Z' };

    // When
    await push([{ assumedMasterState: saved, newDocumentState: gone }]);
    await push([{ assumedMasterState: gone, newDocumentState: back }]);

    // Then
    expect(api.remove).toHaveBeenCalledWith(
      task({ deleted_at: gone.deleted_at, updated_at: gone.updated_at }),
      idempotencyKey('task-1', '2026-12-01T10:00:00.000Z', 'delete'),
    );
    expect(api.restore).toHaveBeenCalledWith(
      task({ updated_at: '2026-12-01T11:00:00.000Z' }),
      idempotencyKey('task-1', '2026-12-01T11:00:00.000Z', 'restore'),
    );
    expect(api.patch).not.toHaveBeenCalled();
  });

  it('creates and then completes a task that was made and completed before it was sent', async () => {
    // Given
    const api = remote();
    const push = createPushHandler(api, { patchFields });
    const completed = { ...saved, completed_at: '2026-12-01T09:30:00.000Z' };

    // When
    await push([{ newDocumentState: completed }]);

    // Then
    expect(api.create).toHaveBeenCalledTimes(1);
    expect(api.patch).toHaveBeenCalledWith(
      'task-1',
      { completed_at: '2026-12-01T09:30:00.000Z', updated_at: '2026-12-01T09:00:00.000Z' },
      idempotencyKey('task-1', '2026-12-01T09:00:00.000Z', 'patch'),
    );
  });

  it("returns the server's row as a conflict when the server kept something else", async () => {
    // Given — another device's newer title won
    const theirs = task({ title: 'Call the dentist back', updated_at: '2026-12-01T12:00:00.000Z' });
    const api = remote({ patch: vi.fn(() => Promise.resolve({ data: theirs, status: 200 })) });
    const push = createPushHandler(api, { patchFields });

    // When
    const conflicts = await push([{ assumedMasterState: saved, newDocumentState: { ...saved, title: 'mine' } }]);

    // Then
    expect(conflicts).toEqual([{ ...theirs, _deleted: false }]);
  });

  it("returns the server's current row when the server refuses the change", async () => {
    // Given
    const current = task({ title: 'as the server has it' });
    const api = remote({
      listAll: vi.fn(() => Promise.resolve([current])),
      remove: vi.fn(() => Promise.resolve({ error: { message: 'no' }, status: 409 })),
    });
    const push = createPushHandler(api, { patchFields });

    // When
    const conflicts = await push([
      { assumedMasterState: saved, newDocumentState: { ...saved, deleted_at: '2026-12-01T10:00:00.000Z' } },
    ]);

    // Then
    expect(conflicts).toEqual([{ ...current, _deleted: false }]);
  });

  it('drops a refused document the server does not have', async () => {
    // Given
    const api = remote({ create: vi.fn(() => Promise.resolve({ error: { message: 'bad' }, status: 422 })) });
    const push = createPushHandler(api, { patchFields });

    // When
    const conflicts = await push([{ newDocumentState: saved }]);

    // Then
    expect(conflicts).toEqual([{ ...saved, _deleted: true }]);
  });

  it.each([
    ['the network fails', () => Promise.reject(new TypeError('Failed to fetch'))],
    ['the server errors', () => Promise.resolve({ error: { message: 'down' }, status: 503 })],
  ])('throws when %s, so replication retries later', async (_, create) => {
    // Given
    const push = createPushHandler(remote({ create: vi.fn(create) }), { patchFields });

    // When / Then
    await expect(push([{ newDocumentState: saved }])).rejects.toThrow();
  });

  it('never creates a document the server seeds itself', async () => {
    // Given
    const api = remote();
    const push = createPushHandler(api, { neverCreate: (id) => id === 'task-1', patchFields });

    // When
    const conflicts = await push([{ newDocumentState: saved }]);

    // Then
    expect(api.create).not.toHaveBeenCalled();
    expect(conflicts).toEqual([]);
  });
});
