import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';

import { SampleExperiment } from '../SampleExperiment';

const meta: Meta<typeof SampleExperiment> = {
  title: 'PSYKL/Experiment/SampleExperiment',
  component: SampleExperiment,
  parameters: { layout: 'centered' },
};

export default meta;

type Story = StoryObj<typeof SampleExperiment>;

export const DeveloperOpensTheSample: Story = {
  play: async ({ canvasElement }) => {
    // Arrange / Assert
    const canvas = within(canvasElement);
    await expect(canvas.getByText('A placeholder that keeps the experiment tools testable.')).toBeVisible();
  },
};
