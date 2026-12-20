import { useState } from 'react';

import { DoneSelectingButton } from '../../components/AppShell/DoneSelectingButton';
import { ViewHeader } from '../../components/AppShell/ViewHeader';
import { DeleteListDialog } from '../../components/DeleteListDialog';
import { HeaderStatus } from '../../components/HeaderStatus';
import { ListMenu } from '../../components/ListMenu';
import { TaskList } from '../../components/TaskList';
import { useActiveListId } from '../../hooks/useActiveList';
import { useCompletedVisibility } from '../../hooks/useCompletedVisibility';
import { useListDeletion } from '../../hooks/useListDeletion';
import { useLists } from '../../hooks/useLists';

/**
 * The list destination (the default view): the active list's tasks, its
 * options, and selection mode. Selection and the delete question belong to
 * this list visit; leaving the view unmounts it, which retires both.
 */
export function TasksView() {
  const activeListId = useActiveListId();
  const { canDeleteList, lists, renameList } = useLists();
  const { activeListItemCount, deleteActiveList } = useListDeletion();
  const { setShowCompleted, showCompleted } = useCompletedVisibility();
  const [completedCount, setCompletedCount] = useState(0);
  const [selecting, setSelecting] = useState(false);
  const [deletingList, setDeletingList] = useState(false);

  const activeList = lists.find((list) => list.id === activeListId) ?? lists[0] ?? null;

  return (
    <>
      <ViewHeader
        destination="list"
        onRenameTitle={selecting && activeList ? (next) => void renameList(activeList.id, next) : undefined}
        title={activeList?.title ?? 'Tasks'}
      >
        {selecting ? (
          // Selection mode owns the header: the way out is the only control
          // there, so the status steps aside until the user leaves the mode.
          <DoneSelectingButton onClick={() => setSelecting(false)} />
        ) : (
          <>
            <HeaderStatus />
            <ListMenu
              canDelete={activeList !== null && canDeleteList(activeList.id)}
              completedCount={completedCount}
              onRequestDeleteList={() => setDeletingList(true)}
              onSelectItems={() => setSelecting(true)}
              onToggleCompleted={setShowCompleted}
              showCompleted={showCompleted}
            />
          </>
        )}
      </ViewHeader>
      <TaskList
        onCompletedCountChange={setCompletedCount}
        onExitSelection={() => setSelecting(false)}
        selecting={selecting}
      />
      {deletingList && activeList ? (
        <DeleteListDialog
          itemCount={activeListItemCount}
          listTitle={activeList.title}
          onCancel={() => setDeletingList(false)}
          onDelete={(mode) => {
            setDeletingList(false);
            void deleteActiveList(mode);
          }}
        />
      ) : null}
    </>
  );
}
