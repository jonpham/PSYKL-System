import type { Page } from '@playwright/test';

import { listLocalSyncQueue } from './helpers/idb-storage';
import { expect, test } from './helpers/isolated-test';
import { expectServerTaskVisible } from './helpers/multi-device';
import { createList, createTask, enterSelectionMode, openList, select } from './helpers/selection';
import { deleteServerTask, expectListDeletedOnServer, fetchServerLists } from './helpers/task-api';

test.describe('recently deleted', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test('a user sees how many days remain before a deleted task is purged, then restores it', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'New Task' }).click();
    await page.getByRole('textbox', { name: 'New task title' }).fill('Milk');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await expect(page.getByText('Milk')).toBeVisible();

    await expectSyncQueueEmpty(page);
    await deleteServerTask('local', 'Milk');
    await page.reload();
    await expect(page.getByText('Milk')).toHaveCount(0);

    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await page.getByRole('button', { name: 'Recently Deleted' }).click();
    await expect(page.getByRole('listitem', { name: 'Milk' })).toBeVisible();
    await expect(page.getByText('30d')).toBeVisible();

    await page.getByRole('button', { name: 'Restore Milk' }).click();
    await expect(page.getByText('Nothing deleted in the last 30 days.')).toBeVisible();

    // Leaving a destination is navigation, not dismissing a sheet.
    await page.goBack();
    await expect(page.getByText('Milk')).toBeVisible();
  });

  test('a user restores a deleted list and its tasks come back', async ({ page }) => {
    await page.goto('/lists');
    await page.getByRole('button', { name: 'New List' }).click();
    await page.getByLabel('New list name').fill('Groceries');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: 'Groceries', exact: true }).click();

    await page.getByRole('button', { name: 'New Task' }).click();
    await page.getByRole('textbox', { name: 'New task title' }).fill('Milk');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await expect(page.getByText('Milk')).toBeVisible();

    // Taking the items along is what makes the list one undoable unit here.
    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();
    await page.getByRole('button', { name: 'Delete With Items' }).click();

    // Recently Deleted is served by the back end, so the delete has to have
    // reached it before a full page load can show the list there.
    await expectListDeletedOnServer('local', 'Groceries');

    await page.goto('/recently-deleted');
    await expect(page.getByRole('listitem', { name: 'Groceries' })).toBeVisible();
    // The row says what it was and what pressing Restore brings back with it.
    await expect(page.getByText('list · 1 item')).toBeVisible();
    await page.getByRole('button', { name: 'Restore Groceries' }).click();

    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await page.getByRole('button', { name: 'Groceries', exact: true }).click();
    await expect(page.getByText('Milk')).toBeVisible();
  });
});

test.describe('recently deleted with Offline Mode off', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('psykl:offline-mode', 'false'));
  });

  test('a user deletes a task, finds it in Recently Deleted, and restores it', async ({ page }) => {
    await page.goto('/');
    await createTask(page, 'Milk');
    await enterSelectionMode(page);
    await select(page, 'Milk');
    await page.getByRole('button', { name: 'Delete selected tasks' }).click();
    await page.getByRole('button', { name: 'Confirm deleting 1 task' }).click();
    await expect(page.getByRole('listitem', { name: 'Milk' })).toHaveCount(0);

    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await page.getByRole('button', { name: 'Recently Deleted' }).click();
    await page.getByRole('button', { name: 'Restore Milk' }).click();
    await expect(page.getByText('Nothing deleted in the last 30 days.')).toBeVisible();

    await expectServerTaskVisible('local', 'Milk');
    await page.goBack();
    await expect(page.getByRole('listitem', { name: 'Milk' })).toBeVisible();
  });

  test('a user restores a deleted list and its tasks come back', async ({ page }) => {
    await createList(page, 'Groceries');
    await openList(page, 'Groceries');
    await createTask(page, 'Milk');

    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();
    await page.getByRole('button', { name: 'Delete With Items' }).click();

    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await page.getByRole('button', { name: 'Recently Deleted' }).click();
    await expect(page.getByText('list · 1 item')).toBeVisible();
    await page.getByRole('button', { name: 'Restore Groceries' }).click();

    await expect
      .poll(async () => (await fetchServerLists('local')).map((list) => list.title))
      .toEqual(['Tasks', 'Groceries']);
    await openList(page, 'Groceries');
    await expect(page.getByRole('listitem', { name: 'Milk' })).toBeVisible();
  });

  test('a user who taps Restore twice gets one restore', async ({ page }) => {
    await page.goto('/');
    await createTask(page, 'Milk');
    await enterSelectionMode(page);
    await select(page, 'Milk');
    await page.getByRole('button', { name: 'Delete selected tasks' }).click();
    await page.getByRole('button', { name: 'Confirm deleting 1 task' }).click();
    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await page.getByRole('button', { name: 'Recently Deleted' }).click();

    let restores = 0;
    await page.route('**/tasks/*/restore', async (route) => {
      restores += 1;
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    });
    // Two taps land before the screen can change between them.
    await page.getByRole('button', { name: 'Restore Milk' }).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });

    await expect(page.getByText('Nothing deleted in the last 30 days.')).toBeVisible();
    expect(restores).toBe(1);
    await expectServerTaskVisible('local', 'Milk');
  });

  test('a user restores a list and every task that can come back does, even when one cannot', async ({ page }) => {
    await createList(page, 'Groceries');
    await openList(page, 'Groceries');
    for (const title of ['Milk', 'Eggs', 'Bread']) {
      await createTask(page, title);
    }
    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();
    await page.getByRole('button', { name: 'Delete With Items' }).click();

    // The server refuses the first task restore it is asked for.
    let refused = false;
    await page.route('**/tasks/*/restore', async (route) => {
      if (!refused) {
        refused = true;
        await route.fulfill({ status: 404 });
        return;
      }
      await route.continue();
    });
    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await page.getByRole('button', { name: 'Recently Deleted' }).click();
    await page.getByRole('button', { name: 'Restore Groceries' }).click();

    // One task stays in Recently Deleted; the list and the other two are back.
    await expect(page.getByRole('button', { name: /^Restore (Milk|Eggs|Bread)$/ })).toHaveCount(1);
    await openList(page, 'Groceries');
    await expect(page.getByRole('listitem', { name: /^(Milk|Eggs|Bread)$/ })).toHaveCount(2);
  });
});

async function expectSyncQueueEmpty(page: Page): Promise<void> {
  await expect.poll(async () => listLocalSyncQueue({ page }), { timeout: 10_000 }).toEqual([]);
}
