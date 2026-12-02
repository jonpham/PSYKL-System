import { describe, expect, it, vi } from 'vitest';

import type { EntityApiResult } from '../../api/tasks.api-client';
import { createServiceClient, type EntityApiClient } from '../service-client';

interface Widget {
  id: string;
  title: string;
}

const widget: Widget = { id: 'w1', title: 'Widget' };

function fakeApiClient(overrides: Partial<EntityApiClient<Widget, unknown, unknown, unknown>> = {}) {
  return {
    create: vi.fn(() => Promise.resolve<EntityApiResult<Widget>>({ data: widget, status: 201 })),
    delete: vi.fn(() => Promise.resolve<EntityApiResult<Widget>>({ data: widget, status: 200 })),
    list: vi.fn(() => Promise.resolve<EntityApiResult<Widget[]>>({ data: [widget], status: 200 })),
    patch: vi.fn(() => Promise.resolve<EntityApiResult<Widget>>({ data: widget, status: 200 })),
    restore: vi.fn(() => Promise.resolve<EntityApiResult<Widget>>({ data: widget, status: 200 })),
    ...overrides,
  };
}

describe('createServiceClient', () => {
  it('routes create/patch/delete/list directly to the api client and unwraps {data}', async () => {
    // Given
    const apiClient = fakeApiClient();
    const client = createServiceClient({ apiClient });

    // When
    const created = await client.create('w1', {}, widget);
    const patched = await client.patch('w1', {}, widget);
    await client.delete('w1', {}, widget);
    const restored = await client.restore('w1', {}, widget);
    const listed = await client.list();

    // Then
    expect(created).toEqual(widget);
    expect(patched).toEqual(widget);
    expect(restored).toEqual(widget);
    expect(listed).toEqual([widget]);
    expect(apiClient.create).toHaveBeenCalledWith({}, expect.any(String));
    expect(apiClient.patch).toHaveBeenCalledWith('w1', {}, expect.any(String));
    expect(apiClient.delete).toHaveBeenCalledWith('w1', {}, expect.any(String));
    expect(apiClient.restore).toHaveBeenCalledWith('w1', expect.any(String));
    expect(apiClient.list).toHaveBeenCalled();
  });

  it('throws when the api client returns an error instead of data', async () => {
    // Given
    const apiClient = fakeApiClient({
      create: vi.fn(() => Promise.resolve<EntityApiResult<Widget>>({ error: 'boom', status: 400 })),
    });
    const client = createServiceClient({ apiClient });

    // When / Then
    await expect(client.create('w1', {}, widget)).rejects.toThrow();
  });
});
