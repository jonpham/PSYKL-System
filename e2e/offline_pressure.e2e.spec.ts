import { seedSyncQueue } from './helpers/idb-storage';
import { expect, test } from './helpers/isolated-test';
import { openDevice, setOffline, triggerQueuedReplay } from './helpers/multi-device';

test.describe('Offline sync pressure', () => {
  test('a user offline with 100 queued changes cannot add a new task until they reconnect', async ({ browser }) => {
    const device = await openDevice(browser);
    await setOffline(device, true);

    await seedSyncQueue(device, 100);
    await triggerQueuedReplay(device);

    // Capture is refused at the control itself now, not inside a form field.
    await expect(device.page.getByRole('button', { name: 'Reconnect to keep adding.' })).toBeDisabled();
  });
});
