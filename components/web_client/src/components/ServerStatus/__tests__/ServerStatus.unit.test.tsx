import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ServerStatus } from '../ServerStatus';

let answers: Array<'fail' | 'ok'> = [];
const read = vi.fn(async () => {
  const next = answers.shift() ?? 'ok';
  if (next === 'fail') {
    throw new Error('unreachable');
  }
  return 'tasks';
});

function Reader() {
  useQuery({ queryFn: read, queryKey: ['tasks'] });
  return null;
}

function renderStatus() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <Reader />
      <ServerStatus />
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  answers = [];
  read.mockClear();
});

describe('ServerStatus (Unit)', () => {
  it('shows nothing while the server answers', async () => {
    // Arrange
    answers = ['ok'];

    // Act
    renderStatus();

    // Assert
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(1));
    expect(screen.queryByRole('button', { name: "Can't reach PSYKL. Retry" })).not.toBeInTheDocument();
  });

  it('says PSYKL cannot be reached once a read fails', async () => {
    // Arrange
    answers = ['fail'];

    // Act
    renderStatus();

    // Assert
    expect(await screen.findByRole('button', { name: "Can't reach PSYKL. Retry" })).toBeInTheDocument();
  });

  it('retries when tapped, and steps aside once the server answers', async () => {
    // Arrange
    answers = ['fail', 'ok'];
    const user = userEvent.setup();
    renderStatus();
    const status = await screen.findByRole('button', { name: "Can't reach PSYKL. Retry" });

    // Act
    await user.click(status);

    // Assert
    await vi.waitFor(() => expect(read).toHaveBeenCalledTimes(2));
    await vi.waitFor(() =>
      expect(screen.queryByRole('button', { name: "Can't reach PSYKL. Retry" })).not.toBeInTheDocument(),
    );
  });
});
