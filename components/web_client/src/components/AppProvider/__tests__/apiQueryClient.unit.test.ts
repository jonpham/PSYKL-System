import type { Query } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { createApiQueryClient } from '../apiQueryClient';

function intervalFor(status: 'error' | 'pending' | 'success'): unknown {
  const refetchInterval = createApiQueryClient().getDefaultOptions().queries?.refetchInterval;
  if (typeof refetchInterval !== 'function') {
    return refetchInterval;
  }
  return refetchInterval({ state: { status } } as Query);
}

describe('createApiQueryClient (Unit)', () => {
  it('reads a failing query again every 30 seconds', () => {
    // When / Then
    expect(intervalFor('error')).toBe(30_000);
  });

  it('does not poll a query the server answered', () => {
    // When / Then
    expect(intervalFor('success')).toBe(false);
    expect(intervalFor('pending')).toBe(false);
  });
});
