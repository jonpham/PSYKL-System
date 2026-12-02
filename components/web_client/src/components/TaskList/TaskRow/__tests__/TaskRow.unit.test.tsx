import 'fake-indexeddb/auto';

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Task } from '../../../../api/client';
import { startFakeSync, stopFakeSync } from '../../../../test/sync-client';
import { EditableTaskRow } from '../EditableTaskRow';

// Replay is mocked to a no-op so the enqueued sync op stays in the queue for
// assertion; the real enqueue path still writes through IndexedDB.
const baseTask: Task = {
  id: '01940000-0000-7000-8000-0000000000a1',
  user_id: 'local',
  title: 'walk the dog',
  created_at: '2026-06-01T09:00:00.000Z',
  completed_at: null,
  updated_at: '2026-06-01T09:00:00.000Z',
  server_updated_at: '2026-06-01T09:00:00.500Z',
  deleted_at: null,
  list_id: null,
};

function renderRow(task: Task = baseTask) {
  return render(
    <ul>
      <EditableTaskRow task={task} />
    </ul>,
  );
}

let sync: Awaited<ReturnType<typeof startFakeSync>>;

beforeEach(async () => {
  sync = await startFakeSync({ tasks: [baseTask] });
});

afterEach(async () => {
  vi.useRealTimers();
  await stopFakeSync();
});

describe('TaskRow (Unit)', () => {
  it('shows no delete control in a task row', () => {
    renderRow();
    expect(screen.getByRole('checkbox', { name: /mark walk the dog complete/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /edit walk the dog/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /delete walk the dog/i })).not.toBeInTheDocument();
  });
  describe('inline title edit', () => {
    it('shows an editable input when the title is clicked', async () => {
      // Given
      const user = userEvent.setup();
      renderRow();

      // When
      await user.click(screen.getByRole('button', { name: /edit walk the dog/i }));

      // Then
      expect(screen.getByRole('textbox', { name: /edit title/i })).toHaveValue('walk the dog');
    });

    it('enqueues a patch with the new title and updated_at on Enter', async () => {
      // Given
      const user = userEvent.setup();
      renderRow();
      await user.click(screen.getByRole('button', { name: /edit walk the dog/i }));

      // When
      const input = screen.getByRole('textbox', { name: /edit title/i });
      await user.clear(input);
      await user.type(input, 'walk the cat{Enter}');

      // Then
      await waitFor(async () => {
        expect(sync.client.tasks.getSnapshot().rows).toEqual([expect.objectContaining({ title: 'walk the cat' })]);
      });
      await sync.client.flush(5_000);
      expect(sync.servers.tasks.patch).toHaveBeenCalledTimes(1);
      expect(sync.servers.tasks.patch).toHaveBeenCalledWith(
        baseTask.id,
        { title: 'walk the cat', updated_at: expect.not.stringMatching(baseTask.updated_at) },
        expect.any(String),
      );
    });

    it('saves the edited title on blur', async () => {
      // Given
      const user = userEvent.setup();
      renderRow();
      await user.click(screen.getByRole('button', { name: /edit walk the dog/i }));

      // When
      const input = screen.getByRole('textbox', { name: /edit title/i });
      await user.clear(input);
      await user.type(input, 'walk the fish');
      await user.tab();

      // Then
      await waitFor(async () => {
        expect(sync.client.tasks.getSnapshot().rows).toEqual([expect.objectContaining({ title: 'walk the fish' })]);
      });
    });

    it('cancels the edit and sends nothing on Escape', async () => {
      // Given
      const user = userEvent.setup();
      renderRow();
      await user.click(screen.getByRole('button', { name: /edit walk the dog/i }));

      // When
      const input = screen.getByRole('textbox', { name: /edit title/i });
      await user.clear(input);
      await user.type(input, 'discarded{Escape}');

      // Then
      expect(screen.getByRole('button', { name: /edit walk the dog/i })).toBeInTheDocument();
      await sync.client.flush(5_000);
      expect(sync.servers.tasks.patch).not.toHaveBeenCalled();
      expect(sync.client.tasks.getSnapshot().rows).toEqual([expect.objectContaining({ title: 'walk the dog' })]);
    });

    it('sends nothing when the title is unchanged', async () => {
      // Given
      const user = userEvent.setup();
      renderRow();
      await user.click(screen.getByRole('button', { name: /edit walk the dog/i }));

      // When
      await user.keyboard('{Enter}');

      // Then
      await sync.client.flush(5_000);
      expect(sync.servers.tasks.patch).not.toHaveBeenCalled();
    });
  });

  describe('complete toggle', () => {
    it('sends a patch setting completed_at when marked complete', async () => {
      // Given
      const user = userEvent.setup();
      renderRow();

      // When
      await user.click(screen.getByRole('checkbox', { name: /mark walk the dog complete/i }));

      // Then
      await sync.client.flush(5_000);
      expect(sync.servers.tasks.patch).toHaveBeenCalledWith(
        baseTask.id,
        { completed_at: expect.any(String), updated_at: expect.any(String) },
        expect.any(String),
      );
      await waitFor(async () => {
        expect(sync.client.tasks.getSnapshot().rows[0]?.completed_at).toEqual(expect.any(String));
      });
    });

    it('sends a patch clearing completed_at when a completed task is unmarked', async () => {
      // Given
      const completed: Task = {
        ...baseTask,
        completed_at: '2026-06-01T10:00:00.000Z',
      };
      await sync.client.tasks.save(completed);
      const user = userEvent.setup();
      renderRow(completed);

      // When
      await user.click(screen.getByRole('checkbox', { name: /mark walk the dog incomplete/i }));

      // Then
      await sync.client.flush(5_000);
      expect(sync.servers.tasks.patch).toHaveBeenLastCalledWith(
        baseTask.id,
        { completed_at: null, updated_at: expect.any(String) },
        expect.any(String),
      );
      await waitFor(async () => {
        expect(sync.client.tasks.getSnapshot().rows[0]?.completed_at).toBeNull();
      });
    });
  });
});
