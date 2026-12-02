import { describe, expect, it } from 'vitest';

import { createPullHandler } from '../replication.pull';
import { task } from './fixtures';

const older = task({ id: 'b', server_updated_at: '2026-12-01T09:00:01.000Z' });
const sameTimeLowerId = task({ id: 'a', server_updated_at: '2026-12-01T09:00:02.000Z' });
const sameTimeHigherId = task({ id: 'c', server_updated_at: '2026-12-01T09:00:02.000Z' });
const deleted = task({
  deleted_at: '2026-12-01T09:00:03.000Z',
  id: 'd',
  server_updated_at: '2026-12-01T09:00:03.000Z',
});

describe('createPullHandler (Unit)', () => {
  it('returns every row in server order, with the last one as the checkpoint, on the first pull', async () => {
    // Given
    const pull = createPullHandler(() => Promise.resolve([deleted, sameTimeHigherId, older, sameTimeLowerId]));

    // When
    const result = await pull(undefined, 10);

    // Then
    expect(result.documents.map((row) => row.id)).toEqual(['b', 'a', 'c', 'd']);
    expect(result.documents.every((row) => row._deleted === false)).toBe(true);
    expect(result.checkpoint).toEqual({ id: 'd', server_updated_at: '2026-12-01T09:00:03.000Z' });
  });

  it('returns only rows past the checkpoint, breaking time ties by id', async () => {
    // Given
    const pull = createPullHandler(() => Promise.resolve([older, sameTimeLowerId, sameTimeHigherId, deleted]));

    // When
    const result = await pull({ id: 'a', server_updated_at: '2026-12-01T09:00:02.000Z' }, 10);

    // Then
    expect(result.documents.map((row) => row.id)).toEqual(['c', 'd']);
  });

  it('returns at most one batch', async () => {
    // Given
    const pull = createPullHandler(() => Promise.resolve([older, sameTimeLowerId, sameTimeHigherId, deleted]));

    // When
    const result = await pull(undefined, 2);

    // Then
    expect(result.documents.map((row) => row.id)).toEqual(['b', 'a']);
    expect(result.checkpoint).toEqual({ id: 'a', server_updated_at: '2026-12-01T09:00:02.000Z' });
  });

  it('keeps the checkpoint when nothing is new', async () => {
    // Given
    const checkpoint = { id: 'd', server_updated_at: '2026-12-01T09:00:03.000Z' };
    const pull = createPullHandler(() => Promise.resolve([older, deleted]));

    // When
    const result = await pull(checkpoint, 10);

    // Then
    expect(result).toEqual({ checkpoint, documents: [] });
  });

  it('keeps a soft-deleted row as data, so Recently Deleted can show it', async () => {
    // Given
    const pull = createPullHandler(() => Promise.resolve([deleted]));

    // When
    const result = await pull(undefined, 10);

    // Then
    expect(result.documents[0]).toMatchObject({ _deleted: false, deleted_at: '2026-12-01T09:00:03.000Z' });
  });
});
