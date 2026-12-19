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

  it('ends selection mode when the user leaves the list', async () => {
    // Arrange
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'List options' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Select Items' }));
    expect(screen.getByRole('button', { name: 'Done selecting' })).toBeInTheDocument();

    // Act
    await userEvent.click(sidebar().getByRole('button', { name: 'Settings' }));
    await userEvent.click(await sidebar().findByRole('button', { name: 'Tasks' }));

    // Assert
    expect(await screen.findByRole('button', { name: 'List options' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Done selecting' })).not.toBeInTheDocument();
  });

  it('drops an unanswered delete question when the user leaves the list', async () => {
    // Arrange — only a list other than the default one can be deleted
    render(<App />);
    await userEvent.click(await sidebar().findByRole('button', { name: 'Lists' }));
    await userEvent.click(await screen.findByRole('button', { name: 'New List' }));
    await userEvent.type(await screen.findByLabelText('New list name'), 'Errands{Enter}');
    await userEvent.click(await sidebar().findByRole('button', { name: 'Errands' }));
    await userEvent.click(await screen.findByRole('button', { name: 'List options' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Delete List' }));
    expect(screen.getByRole('dialog', { name: 'Delete "Errands"?' })).toBeInTheDocument();

    // Act
    await userEvent.click(sidebar().getByRole('button', { name: 'Settings' }));
    await userEvent.click(await sidebar().findByRole('button', { name: 'Errands' }));

    // Assert
    expect(await screen.findByRole('button', { name: 'List options' })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
