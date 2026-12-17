import '@testing-library/jest-dom/vitest';

import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ViewHeader } from '../ViewHeader';

describe('ViewHeader (Unit)', () => {
  it('shows the title as a heading', () => {
    // Arrange
    render(<ViewHeader destination="lists" title="Lists" />);

    // Assert
    expect(screen.getByRole('heading', { name: 'Lists' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rename Lists' })).not.toBeInTheDocument();
  });

  it('offers the title for renaming when the view allows it', () => {
    // Arrange
    render(<ViewHeader destination="list" onRenameTitle={() => undefined} title="Tasks" />);

    // Assert
    expect(screen.getByRole('button', { name: 'Rename Tasks' })).toBeInTheDocument();
  });

  it('places the view’s actions in the header', () => {
    // Arrange
    const { container } = render(
      <ViewHeader destination="lists" title="Lists">
        <button type="button">New List</button>
      </ViewHeader>,
    );

    // Assert
    const header = container.querySelector<HTMLElement>('.psykl-app-shell__content-header');
    expect(header).not.toBeNull();
    expect(within(header as HTMLElement).getByRole('button', { name: 'New List' })).toBeInTheDocument();
  });

  it('marks the header with its destination', () => {
    // Arrange
    const { container } = render(<ViewHeader destination="list" title="Tasks" />);

    // Assert
    expect(container.querySelector('[data-destination="list"]')).not.toBeNull();
  });
});
