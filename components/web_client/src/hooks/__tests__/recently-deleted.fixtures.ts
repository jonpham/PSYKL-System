import { renderHook } from '@testing-library/react';
import { http, HttpResponse } from 'msw';

import type { Task } from '../../api/client';
import type { ListRecord } from '../../db/idb.types';
import { DEFAULT_LIST_ID } from '../../services/default-list';
import { createApiPathWrapper } from '../../test/api-path-wrapper';
import { server } from '../../test/setup';
import { useRecentlyDeletedApiClient } from '../useRecentlyDeleted.api';

const now = new Date().toISOString();
const groceriesId = '0199eeee-0000-7000-8000-0000000000a1';

function task(id: string, title: string, extra: Partial<Task> = {}): Task {
  return {
    completed_at: null,
    created_at: now,
    deleted_at: now,
    id,
    list_id: DEFAULT_LIST_ID,
    server_updated_at: now,
    title,
    updated_at: now,
    user_id: 'local',
    ...extra,
  };
}

const groceries: ListRecord = {
  created_at: now,
  deleted_at: now,
  id: groceriesId,
  position: 'a1',
  server_updated_at: now,
  title: 'Groceries',
  updated_at: now,
  user_id: 'local',
};

/** A server whose Recently Deleted shrinks as rows are restored. */
function serverDeleted(initial: { lists?: ListRecord[]; tasks?: Task[] }) {
  const rows = { lists: [...(initial.lists ?? [])], tasks: [...(initial.tasks ?? [])] };
  const restored: string[] = [];
  server.use(
    http.get('*/deleted', () => HttpResponse.json(rows)),
    http.get('*/tasks', () => HttpResponse.json([])),
    http.post('*/tasks/:id/restore', ({ params }) => {
      const found = rows.tasks.find((row) => row.id === params['id']);
      rows.tasks = rows.tasks.filter((row) => row.id !== params['id']);
      restored.push(String(params['id']));
      return HttpResponse.json({ ...found, deleted_at: null });
    }),
    http.post('*/lists/:id/restore', ({ params }) => {
      const found = rows.lists.find((row) => row.id === params['id']);
      rows.lists = rows.lists.filter((row) => row.id !== params['id']);
      restored.push(String(params['id']));
      return HttpResponse.json({ ...found, deleted_at: null });
    }),
  );
  return { restored, rows };
}

async function renderDeleted() {
  const { result } = renderHook(() => useRecentlyDeletedApiClient(), { wrapper: createApiPathWrapper() });
  return result;
}

export { groceries, groceriesId, now, renderDeleted, serverDeleted, task };
