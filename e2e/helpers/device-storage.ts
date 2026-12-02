import type { Page } from '@playwright/test';

/** A device-local preference as the app stored it in `localStorage` (`psykl:` + key). */
async function readDeviceValue(page: Page, key: string): Promise<unknown> {
  return page.evaluate((storageKey) => {
    const raw = localStorage.getItem(storageKey);
    return raw === null ? undefined : (JSON.parse(raw) as unknown);
  }, `psykl:${key}`);
}

/** Every device-local preference key the app has stored, without the `psykl:` prefix. */
async function listDeviceKeys(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    Object.keys(localStorage)
      .filter((key) => key.startsWith('psykl:'))
      .map((key) => key.slice('psykl:'.length)),
  );
}

export { listDeviceKeys, readDeviceValue };
