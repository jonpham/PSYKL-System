import { describe, expect, it } from 'vitest';

import { experiments, findExperiment } from '../registry';

describe('experiment registry (Unit)', () => {
  it('always registers the sample experiment, so the experiment tools have one to open', () => {
    // Act
    const sample = findExperiment('sample-experiment');

    // Assert
    expect(sample?.title).toBe('Sample Experiment');
    expect(experiments).toContain(sample);
  });
});
