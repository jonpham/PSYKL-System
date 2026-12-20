import type { ReactNode } from 'react';

import type { Destination } from '../../../hooks/useDestination';
import { EditableTitle } from './EditableTitle';

interface ViewHeaderProps {
  /** The view's header actions. */
  children?: ReactNode;
  destination: Destination;
  /** Present only where the title is the user's to change, which today means
   * a list in selection mode; otherwise the title is a plain heading. */
  onRenameTitle?: (title: string) => void;
  title: string;
}

/** The header a view renders first: its title, then its own actions. */
export function ViewHeader({ children, destination, onRenameTitle, title }: ViewHeaderProps) {
  return (
    <div className="psykl-app-shell__content-header" data-destination={destination}>
      {onRenameTitle ? <EditableTitle onRename={onRenameTitle} title={title} /> : <h2>{title}</h2>}
      {children}
    </div>
  );
}
