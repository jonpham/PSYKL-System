import type { RxJsonSchema } from 'rxdb';

import type { List, Task } from '../../api/client';

const id = { maxLength: 64, type: 'string' } as const;
const time = { type: 'string' } as const;
const maybeTime = { type: ['string', 'null'] } as const;

const listSchema: RxJsonSchema<List> = {
  primaryKey: 'id',
  properties: {
    created_at: time,
    deleted_at: maybeTime,
    id,
    position: { type: 'string' },
    server_updated_at: time,
    title: { type: 'string' },
    updated_at: time,
    user_id: { type: 'string' },
  },
  required: ['id', 'user_id', 'title', 'position', 'created_at', 'updated_at', 'server_updated_at', 'deleted_at'],
  type: 'object',
  version: 0,
};

const taskSchema: RxJsonSchema<Task> = {
  primaryKey: 'id',
  properties: {
    completed_at: maybeTime,
    created_at: time,
    deleted_at: maybeTime,
    id,
    list_id: { type: ['string', 'null'] },
    server_updated_at: time,
    title: { type: 'string' },
    updated_at: time,
    user_id: { type: 'string' },
  },
  required: [
    'id',
    'user_id',
    'title',
    'created_at',
    'completed_at',
    'updated_at',
    'server_updated_at',
    'deleted_at',
    'list_id',
  ],
  type: 'object',
  version: 0,
};

export { listSchema, taskSchema };
