import { expect, test } from '@e2e/helpers/isolated-test';
import { createList, createTask, openList } from '@e2e/helpers/selection';

test.describe('offline sync', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test('a user who turns Offline Mode on sees the lists and tasks already on the server', async ({ page }) => {
    const title = `oat milk ${Date.now()}`;
    await page.goto('/');
    await createList(page, 'Groceries');
    await openList(page, 'Groceries');
    await createTask(page, title);

    await page.goto('/settings');
    await page.getByRole('switch', { name: 'Offline Mode' }).click();
    await expect(page.getByRole('switch', { name: 'Offline Mode' })).toHaveAttribute('aria-checked', 'true');

    await page.goto('/');
    await openList(page, 'Groceries');
    await expect(page.getByRole('listitem', { name: title })).toBeVisible();
  });

  test.describe('with Offline Mode on', () => {
    test.use({ offlineMode: true });

    test("a user's change in one tab appears in their other tab", async ({ context, page }) => {
      const title = `post the letter ${Date.now()}`;
      await page.goto('/');
      const other = await context.newPage();
      await other.goto('/');
      await expect(other.getByRole('heading', { name: 'Tasks' })).toBeVisible();

      await createTask(page, title);

      await expect(other.getByRole('listitem', { name: title })).toBeVisible();
    });
  });
});
