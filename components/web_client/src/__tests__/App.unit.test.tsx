import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';

import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';

import App from '../App';
import { stopFakeSync } from '../test/sync-client';

afterEach(async () => {
  window.history.pushState({}, '', '/');
  await stopFakeSync();
});

function sidebar() {
  return within(screen.getByRole('navigation', { name: 'PSYKL navigation' }));
}

describe('App shell', () => {
  it('renders the production navigation header', async () => {
    render(<App />);
    expect(screen.getByRole('button', { name: 'Open PSYKL navigation' })).toBeInTheDocument();
    expect(await screen.findByText(/nothing to do yet/i)).toBeInTheDocument();
  });

  it('reaches Recently Deleted from navigation', async () => {
    render(<App />);

    await userEvent.click(await screen.findByRole('button', { name: 'Recently Deleted' }));

    // A destination, not a sheet: leaving it is navigation, not a Close button.
    expect(await screen.findByRole('region', { name: 'Recently Deleted' })).toBeVisible();
  });

  it("shows only the open destination's view", async () => {
    // Arrange
    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeInTheDocument();

    // Act
    await userEvent.click(sidebar().getByRole('button', { name: 'Settings' }));

    // Assert — the list view is gone, not hidden: what it held ends with the visit
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { hidden: true, name: 'Tasks' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { hidden: true, name: 'List options' })).not.toBeInTheDocument();
  });
});
