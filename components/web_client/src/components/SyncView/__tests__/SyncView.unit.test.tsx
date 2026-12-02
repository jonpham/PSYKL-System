import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { SyncView } from '../SyncView';

describe('SyncView (Unit)', () => {
  it.each([
    ['synced', 'All changes synced.'],
    ['waiting', 'Changes waiting to sync.'],
    ['unreachable', "Can't reach PSYKL."],
  ] as const)('says in one line when the state is %s', (state, line) => {
    // Arrange
    render(<SyncView state={state} />);

    // Assert
    expect(screen.getByText(line)).toBeInTheDocument();
    expect(screen.queryAllByRole('region')).toHaveLength(0);
  });
});
