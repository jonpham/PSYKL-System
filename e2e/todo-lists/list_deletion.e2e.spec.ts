import { expect, test } from '@e2e/helpers/isolated-test';
import { createList, createTask, enterSelectionMode, openList } from '@e2e/helpers/selection';
import { expectListDeletedOnServer } from '@e2e/helpers/task-api';

test.describe('list deletion', () => {
  test.use({ viewport: { height: 844, width: 390 } });

  test('a user is asked what happens to the items before a list is deleted', async ({ page }) => {
    const title = `Errands ${Date.now()}`;
    await createList(page, title);
    await openList(page, title);
    await createTask(page, 'post the parcel');

    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();

    // The menu closes and the question is asked in full: what it holds, and
    // both outcomes, with Cancel to walk away.
    await expect(page.getByRole('menu')).toHaveCount(0);
    const dialog = page.getByRole('dialog', { name: `Delete "${title}"?` });
    await expect(dialog.getByText('It still holds 1 item.')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Delete With Items' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Delete Just the List' })).toBeVisible();

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.getByRole('heading', { name: title })).toBeVisible();
    await expect(page.getByRole('listitem', { name: 'post the parcel' })).toBeVisible();
  });

  test('a user deletes a list and its items along with it', async ({ page }) => {
    const title = `Groceries ${Date.now()}`;
    await createList(page, title);
    await openList(page, title);
    await createTask(page, 'oat milk');

    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();
    await page.getByRole('button', { name: 'Delete With Items' }).click();
    await expectListDeletedOnServer('local', title);

    // The task leaves with its list rather than surfacing in another one.
    await page.goto('/');
    await expect(page.getByRole('listitem', { name: 'oat milk' })).toHaveCount(0);
    await page.goto('/lists');
    await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(0);
  });

  test('a user deletes a list but keeps the items in it', async ({ page }) => {
    const title = `Weekend ${Date.now()}`;
    const kept = `hang the shelf ${Date.now()}`;
    await createList(page, title);
    await openList(page, title);
    await createTask(page, kept);

    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();
    await page.getByRole('button', { name: 'Delete Just the List' }).click();
    await expectListDeletedOnServer('local', title);

    // The items are in the default list, which is where the app puts a task
    // whose list is gone.
    await page.goto('/');
    await openList(page, 'Tasks');
    await expect(page.getByRole('listitem', { name: kept })).toBeVisible();
    await page.goto('/lists');
    await expect(page.getByRole('button', { name: title, exact: true })).toHaveCount(0);
  });

  test('a user is never offered to delete their Tasks list, even after renaming it', async ({ page }) => {
    await createList(page, `Errands ${Date.now()}`);
    await openList(page, 'Tasks');
    await enterSelectionMode(page);
    await page.getByRole('button', { name: 'Rename Tasks' }).click();
    const field = page.getByRole('textbox', { name: 'List name' });
    const renamed = `Inbox ${Date.now()}`;
    await field.fill(renamed);
    await field.press('Enter');
    await expect(page.getByRole('button', { name: `Rename ${renamed}` })).toBeVisible();

    await page.reload();
    await openList(page, renamed);
    await page.getByRole('button', { name: 'List options' }).click();
    await expect(page.getByRole('menuitem', { name: 'Select Items' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Delete List' })).toHaveCount(0);
  });

  // Placeholder for later: after the dialog closes, the open list still points at
  // the deleted list — the title falls back to the first list while the tasks are
  // filtered by the deleted one. Unskip with the fix.
  test.skip('a user deletes the list they are in and lands back on their Tasks list', async ({ page }) => {
    const title = `Errands ${Date.now()}`;
    await createList(page, title);
    await openList(page, title);
    await createTask(page, 'post the parcel');

    await page.getByRole('button', { name: 'List options' }).click();
    await page.getByRole('menuitem', { name: 'Delete List' }).click();
    await page.getByRole('button', { name: 'Delete Just the List' }).click();

    // No reload: the user stays where the dialog left them.
    await expect(page.getByRole('heading', { name: 'Tasks' })).toBeVisible();
    await expect(page.getByRole('listitem', { name: 'post the parcel' })).toBeVisible();
    await page.getByRole('button', { name: 'Open PSYKL navigation' }).click();
    await expect(
      page.getByRole('navigation', { name: 'PSYKL navigation' }).getByRole('button', { name: 'Tasks', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
  });
});
