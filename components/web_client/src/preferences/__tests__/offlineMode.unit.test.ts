import { afterEach, describe, expect, it, vi } from 'vitest';

import { readOfflineMode, writeOfflineMode } from '../offlineMode';

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('offlineMode preference', () => {
  it('reads as off when storage throws, so the app starts on the path that needs no local storage', () => {
    // Given
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });

    // When / Then
    expect(readOfflineMode()).toBe(false);
  });

  it('swallows a write that storage refuses', () => {
    // Given
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });

    // When / Then
    expect(() => writeOfflineMode(false)).not.toThrow();
  });

  it('reads as off when nothing is stored', () => {
    // When / Then
    expect(readOfflineMode()).toBe(false);
  });

  it.each(['on', '1', 'True', ''])('reads an unrecognised stored value %j as off', (stored) => {
    // Given
    localStorage.setItem('psykl:offline-mode', stored);

    // When / Then
    expect(readOfflineMode()).toBe(false);
  });

  it('reads the exact string "true" as on', () => {
    // Given
    writeOfflineMode(true);

    // When / Then
    expect(readOfflineMode()).toBe(true);
  });

  it('reads the exact string "false" as off', () => {
    // Given
    writeOfflineMode(false);

    // When / Then
    expect(readOfflineMode()).toBe(false);
  });
});
