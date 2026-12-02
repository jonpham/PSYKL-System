import 'fake-indexeddb/auto';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { canOpenIndexedDb, resetIndexedDbProbeForTest } from '../indexedDbAvailable';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  resetIndexedDbProbeForTest();
});

describe('canOpenIndexedDb (Unit)', () => {
  it('answers true where IndexedDB opens', async () => {
    // When / Then
    await expect(canOpenIndexedDb()).resolves.toBe(true);
  });

  it('answers false where the browser has no IndexedDB', async () => {
    // Given
    vi.stubGlobal('indexedDB', undefined);

    // When / Then
    await expect(canOpenIndexedDb()).resolves.toBe(false);
  });

  it('answers false where opening throws', async () => {
    // Given
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    // When / Then
    await expect(canOpenIndexedDb()).resolves.toBe(false);
  });

  it('answers false where opening fails later', async () => {
    // Given
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      const request = {} as IDBOpenDBRequest;
      queueMicrotask(() => request.onerror?.(new Event('error')));
      return request;
    });

    // When / Then
    await expect(canOpenIndexedDb()).resolves.toBe(false);
  });
});
