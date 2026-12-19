import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { stopFakeSync } from '../../../test/sync-client';
import { SyncView } from '../SyncView';

afterEach(async () => {
  await stopFakeSync();
});

describe('SyncView (Unit)', () => {
  it('shows its own header with the sync status, then the state in one line', async () => {
    // Arrange / Act
    render(<SyncView />);

    // Assert
    expect(screen.getByRole('heading', { name: 'Sync' })).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Sync clear' })).toBeInTheDocument();
    expect(await screen.findByText('All changes synced.')).toBeInTheDocument();
  });
});
