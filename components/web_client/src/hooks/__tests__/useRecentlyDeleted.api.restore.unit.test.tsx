import 'fake-indexeddb/auto';

import { act, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';

import { server } from '../../test/setup';
import { groceries, groceriesId, renderDeleted, serverDeleted, task } from './recently-deleted.fixtures';

describe('useRecentlyDeletedApiClient — unreachable and repeated restores', () => {
  it('says the server cannot be reached when Recently Deleted cannot be read', async () => {
    // Arrange
    server.use(http.get('*/deleted', () => new HttpResponse(null, { status: 503 })));

    // Act
    const result = await renderDeleted();

    // Assert
    await waitFor(() => expect(result.current.unreachable).toBe(true));
    expect(result.current.items).toEqual([]);
  });

  it('sends one restore however many times it is asked while the first is with the server', async () => {
    // Arrange
    const milk = task('0199eeee-0000-7000-8000-000000000001', 'Milk');
    const { restored } = serverDeleted({ tasks: [milk] });
    const result = await renderDeleted();
    await waitFor(() => expect(result.current.items).toHaveLength(1));
    const item = result.current.items[0]!;

    // Act
    await act(async () => {
      const first = result.current.restore(item);
      const second = result.current.restore(item);
      await Promise.all([first, second]);
    });

    // Assert
    expect(restored).toEqual([milk.id]);
  });

  it('marks an item as restoring until the server answers', async () => {
    // Arrange
    const milk = task('0199eeee-0000-7000-8000-000000000001', 'Milk');
    let answer: () => void = () => {};
    server.use(
      http.get('*/deleted', () => HttpResponse.json({ lists: [], tasks: [milk] })),
      http.post(
        '*/tasks/:id/restore',
        () =>
          new Promise<Response>((resolve) => {
            answer = () => resolve(HttpResponse.json({ ...milk, deleted_at: null }));
          }),
      ),
    );
    const result = await renderDeleted();
    await waitFor(() => expect(result.current.items).toHaveLength(1));

    // Act
    let pending: Promise<void> = Promise.resolve();
    act(() => {
      pending = result.current.restore(result.current.items[0]!);
    });

    // Assert
    await waitFor(() => expect(result.current.restoring.has(milk.id)).toBe(true));
    await act(async () => {
      answer();
      await pending;
    });
    expect(result.current.restoring.has(milk.id)).toBe(false);
  });

  it('restores every task of a list it can, even when the server refuses one', async () => {
    // Arrange
    const milk = task('0199eeee-0000-7000-8000-000000000002', 'Milk', { list_id: groceriesId });
    const eggs = task('0199eeee-0000-7000-8000-000000000003', 'Eggs', { list_id: groceriesId });
    const bread = task('0199eeee-0000-7000-8000-000000000005', 'Bread', { list_id: groceriesId });
    const { restored } = serverDeleted({ lists: [groceries], tasks: [milk, eggs, bread] });
    server.use(
      http.post('*/tasks/:id/restore', ({ params }) =>
        params['id'] === eggs.id
          ? new HttpResponse(null, { status: 404 })
          : (restored.push(String(params['id'])), HttpResponse.json({ deleted_at: null, id: params['id'] })),
      ),
    );
    const result = await renderDeleted();
    await waitFor(() => expect(result.current.items).toHaveLength(4));
    const list = result.current.items.find((item) => item.type === 'list')!;

    // Act
    await act(() => result.current.restore(list).catch(() => undefined));

    // Assert
    expect(restored).toEqual([groceriesId, milk.id, bread.id]);
  });
});
