import { describe, expect, it } from 'vitest';

import { createTaskRemote } from '../../api/tasks.api-client';
import { createTaskServiceClient } from '../task-service-client';

const taskId = '0196f0a4-8b5a-7000-8000-000000000001';
const idempotencyKey = '0196f0a4-8b5a-7000-8000-000000000002';
const nowIso = '2026-06-12T16:00:00.000Z';

describe('createTaskServiceClient — production wiring', () => {
  it('list() returns server tasks', async () => {
    // Given
    await createTaskRemote({ id: taskId, title: 'wash the car', updated_at: nowIso }, idempotencyKey);

    // When
    const result = await createTaskServiceClient().list();

    // Then
    expect(result).toEqual(expect.arrayContaining([expect.objectContaining({ id: taskId, title: 'wash the car' })]));
  });
});
