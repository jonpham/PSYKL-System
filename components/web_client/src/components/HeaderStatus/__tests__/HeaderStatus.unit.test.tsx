import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import { writeOfflineMode } from '../../../preferences/offlineMode';
import { stopFakeSync } from '../../../test/sync-client';
import { AppProvider } from '../../AppProvider';
import { HeaderStatus } from '../HeaderStatus';

afterEach(async () => {
  localStorage.clear();
  window.history.pushState({}, '', '/');
  await stopFakeSync();
});

describe('HeaderStatus (Unit)', () => {
  it('shows the sync status with Offline Mode on, and opens Sync from it', async () => {
    // Arrange
    render(<HeaderStatus />);

    // Act
    await userEvent.click(await screen.findByRole('button', { name: 'Sync clear' }));

    // Assert
    expect(window.location.pathname).toBe('/sync');
  });

  it('shows the server status, not the sync status, with Offline Mode off', () => {
    // Arrange
    writeOfflineMode(false);

    // Act
    render(
      <AppProvider>
        <HeaderStatus />
      </AppProvider>,
    );

    // Assert
    expect(screen.queryByRole('button', { name: /^Sync/ })).not.toBeInTheDocument();
  });
});
