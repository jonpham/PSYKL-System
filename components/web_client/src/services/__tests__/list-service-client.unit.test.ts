import { describe, expect, it } from 'vitest';

import { createListRemote } from '../../api/lists.api-client';
import { createListServiceClient } from '../list-service-client';

const listId = '0196f0a4-8b5a-7000-8000-000000000010';
const idempotencyKey = '0196f0a4-8b5a-7000-8000-000000000011';
const nowIso = '2026-06-12T16:00:00.000Z';

describe('createListServiceClient — production wiring', () => {
  it('list() returns server lists', async () => {
    // Given
    await createListRemote({ id: listId, title: 'Groceries', position: 'a0', updated_at: nowIso }, idempotencyKey);

    // When
    const result = await createListServiceClient().list();

    // Then
    expect(result).toEqual(expect.arrayContaining([expect.objectContaining({ id: listId, title: 'Groceries' })]));
  });
});
