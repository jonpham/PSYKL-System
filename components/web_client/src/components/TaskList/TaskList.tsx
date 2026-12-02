import './task-list.css';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';

import { useCompletedVisibility } from '../../hooks/useCompletedVisibility';
import { useSyncDiscrepancy } from '../../hooks/useSyncDiscrepancy';
import { useTasks } from '../../hooks/useTasks';
import { useUserSettings } from '../../hooks/useUserSettings';
import { PlusGlyph } from '../AppShell/Glyphs';
import { CaptureRow } from './CaptureRow';
import { EmptyState } from './EmptyState';
import { MoveToListDrawer } from './MoveToListDrawer';
import { applyHandOrder } from './reorder';
import { SelectionBar } from './SelectionBar';
import { sortTasks } from './sortTasks';
import { TaskListSkeleton } from './TaskListSkeleton';
import { EditableTaskRow, SelectableTaskRow } from './TaskRow';
import { useHandOrder } from './useHandOrder';
import { useOpenRail } from './useOpenRail';
import { usePendingTaskIds } from './usePendingTaskIds';
import { useTaskSelection } from './useTaskSelection';

interface TaskListProps {
  /** The header's list menu needs this number, but it should not open a second
   * subscription to every task to get it — this list already has them. */
  onCompletedCountChange?: (count: number) => void;
  /** Called when a batch action has settled, so the shell can leave the mode
   * and show the user what their action did. */
  onExitSelection?: () => void;
  /** Selection mode: rows pool into a batch instead of editing one at a time. */
  selecting?: boolean;
}

export function TaskList({ onCompletedCountChange, onExitSelection, selecting = false }: TaskListProps = {}) {
  const { createTask, error, loading, tasks } = useTasks();
  const [capturing, setCapturing] = useState(false);
  // Past the offline write ceiling the device stops accepting new work rather
  // than piling up changes it may never be able to send. With Offline Mode off
  // nothing queues, so the queue is neither read nor a reason to refuse
  // (Premise 3). The branch is safe: switching mode remounts the tree.
  const { offlineMode } = useUserSettings();
  const atCeiling = offlineMode ? useSyncDiscrepancy().level === 'ceiling' : false;
  const { showCompleted } = useCompletedVisibility();
  const listRef = useRef<HTMLUListElement>(null);
  const { draggingId, handOrder, reorder, startDrag } = useHandOrder(listRef);
  const { openRailId, setOpenRailId } = useOpenRail(selecting);
  const pendingTaskIds = usePendingTaskIds(tasks);

  const completedCount = tasks.filter((task) => task.completed_at !== null).length;
  useEffect(() => {
    onCompletedCountChange?.(completedCount);
  }, [completedCount, onCompletedCountChange]);

  const ordered = useMemo(() => {
    const sorted = sortTasks(tasks);
    const open = applyHandOrder(
      sorted.filter((task) => task.completed_at === null),
      handOrder,
    );
    const completed = sorted.filter((task) => task.completed_at !== null);
    return [...open, ...completed].filter((entry) => showCompleted || entry.completed_at === null);
  }, [handOrder, showCompleted, tasks]);

  const {
    busy,
    toggleSelectedCompletion,
    deleteSelected,
    moveSelected,
    moving,
    selected,
    selectedIds,
    setMoving,
    toggleSelected,
  } = useTaskSelection(ordered, selecting, onExitSelection);

  if (loading) {
    return <TaskListSkeleton />;
  }

  // A failed refresh over a list the device can already show is noise: the
  // tasks on screen are real, and the banner only says the network is down.
  // With nothing to show, one short line says why (Spec 6, S6-1).
  if (error && tasks.length === 0) {
    return <p role="alert">Can&apos;t reach PSYKL.</p>;
  }

  const captureRow = (
    <CaptureRow
      onCancel={() => setCapturing(false)}
      onCreate={async (title) => {
        await createTask(title);
      }}
    />
  );

  // Capture belongs at the end of the open tasks, not the end of the list — a
  // new task should never appear beneath the completed ones.
  const openCount = ordered.filter((task) => task.completed_at === null).length;

  return (
    <div className="psykl-task-list__body">
      {tasks.length === 0 && !capturing ? (
        <EmptyState />
      ) : (
        <ul className="psykl-task-list" ref={listRef}>
          {ordered.map((task, index) => (
            <Fragment key={task.id}>
              {selecting ? (
                <SelectableTaskRow
                  disabled={busy}
                  isDragging={draggingId === task.id}
                  isPending={pendingTaskIds.has(task.id)}
                  onDragStart={(event) => startDrag(task.id, event)}
                  onReorder={(delta) => reorder(task.id, delta)}
                  onToggleSelect={() => toggleSelected(task.id)}
                  selected={selectedIds.has(task.id)}
                  task={task}
                />
              ) : (
                <EditableTaskRow
                  isPending={pendingTaskIds.has(task.id)}
                  onRailOpenChange={(open) => setOpenRailId(open ? task.id : null)}
                  railOpen={openRailId === task.id}
                  task={task}
                />
              )}
              {capturing && index + 1 === openCount ? captureRow : null}
            </Fragment>
          ))}
          {capturing && openCount === 0 ? captureRow : null}
        </ul>
      )}

      {/* The stretch between the last row and the (+) starts a task, the way
       * tapping below the last reminder does in Reminders. Hidden from assistive
       * tech: the (+) is the one control for this, and a second invisible one
       * would only be a surprise. An open rail takes the tap to close instead. */}
      <div
        aria-hidden="true"
        className="psykl-task-list__empty-space"
        onClick={() => {
          if (openRailId !== null) setOpenRailId(null);
          else if (!selecting && !atCeiling) setCapturing(true);
        }}
      />

      <div className="psykl-task-list__capture-bar" data-mode={selecting ? 'selection' : 'capture'}>
        {selecting ? (
          <SelectionBar
            busy={busy}
            count={selected.length}
            onToggleCompletion={() => void toggleSelectedCompletion()}
            onDelete={() => void deleteSelected()}
            onMove={() => setMoving(true)}
          />
        ) : (
          <button
            aria-label={atCeiling ? 'Reconnect to keep adding.' : 'New Task'}
            className="psykl-task-list__capture"
            disabled={atCeiling}
            onClick={() => setCapturing(true)}
            type="button"
          >
            <PlusGlyph />
          </button>
        )}
      </div>

      {moving ? (
        <MoveToListDrawer onClose={() => setMoving(false)} onMove={(listId) => void moveSelected(listId)} />
      ) : null}
    </div>
  );
}
