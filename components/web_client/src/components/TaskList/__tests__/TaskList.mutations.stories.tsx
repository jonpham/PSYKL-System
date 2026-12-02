import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { http, HttpResponse } from 'msw';

import type { Task } from '../../../api/client';
import App from '../../../App';
import { listHandlers } from '../../../test/msw-handlers.lists';
import { clearSentWrites, recordWrites, sentFor } from '../../../test/sent-writes';
import { TaskList } from '../TaskList';

const meta: Meta<typeof TaskList> = {
  title: 'PSYKL/TaskList Mutations',
  component: TaskList,
  parameters: {
    layout: 'centered',
  },
};

export default meta;

type Story = StoryObj<typeof TaskList>;

// Seed task used by every story below. The per-story `GET /tasks` handler
// returns it so `App` hydrates it through IndexedDB before the play function
// drives edit / complete / delete interactions.
const seedTask: Task = {
  id: '01940000-0000-7000-8000-0000000000c1',
  user_id: 'local',
  title: 'seed task',
  created_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  completed_at: null,
  updated_at: new Date('2026-06-01T09:00:00Z').toISOString(),
  server_updated_at: new Date('2026-06-01T09:00:00.500Z').toISOString(),
  deleted_at: null,
  list_id: null,
};

// `<App />` reads lists as well as tasks, so the list routes are answered too.
const seedListHandler = http.get('*/tasks', () => HttpResponse.json([seedTask]));
const appHandlers = [seedListHandler, ...listHandlers];

/**
 * Component-layer proof that the inline title edit shows at once and reaches
 * the server through RxDB replication. The `PATCH` handler records what it
 * received and answers 500, so the server never takes it.
 *
 * Mutation wiring enforced by:
 * components/web_client/src/components/TaskList/TaskRow/TaskRow.tsx
 */
export const EditTitleEnqueuesPatch: Story = {
  parameters: {
    msw: { handlers: [...appHandlers, recordWrites('patch', '*/tasks/:id')] },
  },
  render: () => <App />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    clearSentWrites();
    // Arrange
    await canvas.findByRole('button', { name: /edit seed task/i });

    // Act
    await userEvent.click(canvas.getByRole('button', { name: /edit seed task/i }));
    const input = await canvas.findByRole('textbox', { name: /edit title/i });
    await userEvent.clear(input);
    await userEvent.type(input, 'seed task edited{Enter}');

    // Assert — the edit went to the server through replication
    await waitFor(() => expect(sentFor(seedTask.id)[0]?.body).toMatchObject({ title: 'seed task edited' }));
    expect(await canvas.findByRole('button', { name: /edit seed task edited/i })).toBeInTheDocument();
  },
};

/**
 * Component-layer proof that the complete toggle enqueues a `patch` op setting
 * `completed_at`. `PATCH` returns 500 so the op remains queued for inspection.
 */
export const CompleteEnqueuesPatch: Story = {
  parameters: {
    msw: { handlers: [...appHandlers, recordWrites('patch', '*/tasks/:id')] },
  },
  render: () => <App />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    clearSentWrites();
    // Arrange
    await canvas.findByRole('checkbox', { name: /mark seed task complete/i });

    // Act
    await userEvent.click(canvas.getByRole('checkbox', { name: /mark seed task complete/i }));

    // Assert — the change went to the server through replication
    await waitFor(() => expect(sentFor(seedTask.id)[0]?.body).toMatchObject({ completed_at: expect.any(String) }));
    expect(await canvas.findByRole('checkbox', { name: /mark seed task incomplete/i })).toBeChecked();
  },
};

/**
 * Stale-write reconciliation: the user edits a task locally (optimistic), but
 * the server responds with a newer row. On successful replay the sync engine
 * overwrites the local edit with the server row (last-write-wins), and the
 * IndexedDB-driven rerender replaces the local title in the UI.
 *
 * Reconciliation enforced by:
 * components/web_client/src/services/sync/replication.push.ts
 */
export const StaleWriteReconciliation: Story = {
  parameters: {
    msw: {
      handlers: [
        ...appHandlers,
        http.patch('*/tasks/:id', () =>
          HttpResponse.json({
            ...seedTask,
            title: 'server wins',
            updated_at: new Date('2026-06-01T12:00:00Z').toISOString(),
            server_updated_at: new Date('2026-06-01T12:00:00.500Z').toISOString(),
          }),
        ),
      ],
    },
  },
  render: () => <App />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    clearSentWrites();
    // Arrange
    await canvas.findByRole('button', { name: /edit seed task/i });

    // Act
    await userEvent.click(canvas.getByRole('button', { name: /edit seed task/i }));
    const input = await canvas.findByRole('textbox', { name: /edit title/i });
    await userEvent.clear(input);
    await userEvent.type(input, 'local edit{Enter}');

    // Assert
    expect(await canvas.findByText('server wins')).toBeInTheDocument();
    expect(canvas.queryByText('local edit')).not.toBeInTheDocument();
  },
};
