import 'fake-indexeddb/auto';

import { openDB } from 'idb';
import { afterEach, describe, expect, it } from 'vitest';

import { type OfflineDatabase, openOfflineDatabase } from '../database';
import { list, task } from './fixtures';

let database: OfflineDatabase | undefined;

afterEach(async () => {
  await database?.remove();
  database = undefined;
});

async function databaseNames(): Promise<string[]> {
  return (await indexedDB.databases()).map((info) => info.name ?? '');
}

describe('openOfflineDatabase (Unit)', () => {
  it('deletes the old psykl database and keeps lists and tasks in psykl-offline', async () => {
    // Given
    const old = await openDB('psykl', 1, { upgrade: (db) => db.createObjectStore('tasks') });
    old.close();

    // When
    database = await openOfflineDatabase();
    await database.lists.insert(list());
    await database.tasks.insert(task());

    // Then
    expect(await databaseNames()).not.toContain('psykl');
    expect((await database.lists.find().exec()).map((doc) => doc.title)).toEqual(['Groceries']);
    expect((await database.tasks.find().exec()).map((doc) => doc.title)).toEqual(['post the letter']);
  });
});
