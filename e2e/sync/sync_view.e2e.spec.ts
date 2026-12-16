import { expect, test } from '@e2e/helpers/isolated-test';
import { openDevice, setOffline, triggerQueuedReplay } from '@e2e/helpers/multi-device';

test.describe('sync view', () => {
  // Sync exists only on the sync path, so every journey here starts with Offline Mode on.
  test.use({ offlineMode: true });

  test('a user who adds a task offline is told PSYKL cannot be reached, then that all changes synced once back online', async ({
    browser,
  }) => {
    const device = await openDevice(browser);
    await setOffline(device, true);

    await device.page.getByRole('button', { name: 'New Task' }).click();
    await device.page.getByRole('textbox', { name: 'New task title' }).fill('post the letter');
    await device.page.keyboard.press('Enter');
    await device.page.keyboard.press('Escape');

    await device.page.getByRole('button', { name: 'Sync needs attention' }).click();
    await expect(device.page.getByRole('heading', { level: 2, name: 'Sync' })).toBeVisible();
    await expect(device.page.getByText("Can't reach PSYKL.")).toBeVisible();

    await setOffline(device, false);
    await triggerQueuedReplay(device);
    await expect(device.page.getByText('All changes synced.')).toBeVisible();
    await expect(device.page.getByRole('button', { name: 'Sync clear' })).toBeVisible();

    await device.context.close();
  });

  test('a user whose changes have all reached the server is told so', async ({ page }) => {
    await page.goto('/sync');

    await expect(page.getByText('All changes synced.')).toBeVisible();
  });
});
