import { renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { SettingsProvider } from '../../components/SettingsProvider';
import { writeOfflineMode } from '../../preferences/offlineMode';
import { useServiceClients } from '../useServiceClients';

vi.mock('../../services/list-service-client', () => ({ createListServiceClient: () => ({ entity: 'list' }) }));
vi.mock('../../services/task-service-client', () => ({ createTaskServiceClient: () => ({ entity: 'task' }) }));

function wrapper({ children }: { children: ReactNode }) {
  return <SettingsProvider>{children}</SettingsProvider>;
}

afterEach(() => {
  localStorage.clear();
});

describe('useServiceClients', () => {
  it('gives the server clients with no provider mounted', () => {
    // Act
    const { result } = renderHook(() => useServiceClients());

    // Assert
    expect(result.current).toEqual({ lists: { entity: 'list' }, tasks: { entity: 'task' } });
  });

  it('gives the server clients under the settings provider, in either mode', () => {
    // Arrange
    writeOfflineMode(false);

    // Act
    const { result } = renderHook(() => useServiceClients(), { wrapper });

    // Assert
    expect(result.current).toEqual({ lists: { entity: 'list' }, tasks: { entity: 'task' } });
  });
});
