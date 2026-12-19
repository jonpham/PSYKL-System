import { useCallback, useEffect } from 'react';

import { setActiveListId, useActiveListId } from './useActiveList';
import { useDestination } from './useDestination';
import { useLists } from './useLists';

/** Opening a list: make it the active list and go to the list destination.
 * Shared by the sidebar and the Lists view. */
function useOpenList(): (listId: string) => void {
  const { goTo } = useDestination();
  return useCallback(
    (listId: string) => {
      void setActiveListId(listId);
      goTo('list');
    },
    [goTo],
  );
}

/** Opens the first list (the "Tasks" default list on first run) once one
 * exists, if no list has been chosen yet on this device. Call it once, from
 * the always-mounted shell. */
function useDefaultActiveList(): void {
  const activeListId = useActiveListId();
  const { lists } = useLists();

  useEffect(() => {
    const defaultList = lists[0];
    if (activeListId === null && defaultList) {
      void setActiveListId(defaultList.id);
    }
  }, [activeListId, lists]);
}

export { useDefaultActiveList, useOpenList };
