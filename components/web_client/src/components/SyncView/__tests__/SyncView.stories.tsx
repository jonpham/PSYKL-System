import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';

import { SyncView } from '../SyncView';

const meta: Meta<typeof SyncView> = {
  title: 'PSYKL/SyncView',
  component: SyncView,
};

export default meta;

type Story = StoryObj<typeof SyncView>;

export const Synced: Story = {
  args: { state: 'synced' },
  play: async ({ canvasElement }) => {
    // Assert
    await expect(within(canvasElement).getByText('All changes synced.')).toBeVisible();
  },
};

export const Waiting: Story = {
  args: { state: 'waiting' },
  play: async ({ canvasElement }) => {
    // Assert
    await expect(within(canvasElement).getByText('Changes waiting to sync.')).toBeVisible();
  },
};

export const Unreachable: Story = {
  args: { state: 'unreachable' },
  play: async ({ canvasElement }) => {
    // Assert
    await expect(within(canvasElement).getByText("Can't reach PSYKL.")).toBeVisible();
  },
};
