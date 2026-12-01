import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { writeOfflineMode } from '../../../preferences/offlineMode';
import { SettingsProvider } from '../../SettingsProvider';
import { SettingsView } from '../SettingsView';

const mockCanOpenIndexedDb = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('../../../preferences/indexedDbAvailable', () => ({ canOpenIndexedDb: mockCanOpenIndexedDb }));
vi.mock('../../../services/flush-sync-queue', () => ({ flushSyncQueue: () => Promise.resolve() }));

function renderSettings() {
  return render(
    <SettingsProvider>
      <SettingsView />
    </SettingsProvider>,
  );
}

afterEach(() => {
  localStorage.clear();
  mockCanOpenIndexedDb.mockReset();
});

describe('SettingsView — Offline Mode without IndexedDB (Unit)', () => {
  it('does not offer Offline Mode in a browser without IndexedDB', async () => {
    // Arrange
    mockCanOpenIndexedDb.mockResolvedValue(false);

    // Act
    renderSettings();

    // Assert
    expect(await screen.findByText('Not available in this browser.')).toBeInTheDocument();
    expect(screen.getByRole('switch', { name: 'Offline Mode' })).toBeDisabled();
  });

  it('offers Offline Mode where IndexedDB works', async () => {
    // Arrange
    mockCanOpenIndexedDb.mockResolvedValue(true);

    // Act
    renderSettings();

    // Assert
    await vi.waitFor(() => expect(mockCanOpenIndexedDb).toHaveBeenCalled());
    expect(screen.getByRole('switch', { name: 'Offline Mode' })).toBeEnabled();
    expect(screen.getByText('Keep a copy on this device and sync when online.')).toBeInTheDocument();
  });

  it('still lets a device already using Offline Mode turn it off', async () => {
    // Arrange
    writeOfflineMode(true);
    mockCanOpenIndexedDb.mockResolvedValue(false);

    // Act
    renderSettings();

    // Assert
    await vi.waitFor(() => expect(mockCanOpenIndexedDb).toHaveBeenCalled());
    expect(screen.getByRole('switch', { name: 'Offline Mode' })).toBeEnabled();
  });
});
