import type { Experiment } from './registry.types';
import { SampleExperiment } from './sample-experiment';

/** Every experiment reachable at `/exp/{slug}`. Adding one is a single entry
 * here plus a folder alongside this file; removing one is deleting both.
 *
 * The sample experiment is permanent: it keeps the experiment tools and their
 * End-to-End tests working while no real prototype is registered. */
const experiments: Experiment[] = [
  {
    Component: SampleExperiment,
    slug: 'sample-experiment',
    summary: 'A placeholder that keeps the experiment tools testable.',
    title: 'Sample Experiment',
  },
];

function findExperiment(slug: string, registry: Experiment[] = experiments): Experiment | null {
  return registry.find((experiment) => experiment.slug === slug) ?? null;
}

export { experiments, findExperiment };
