type JsonValue = boolean | number | string | null | JsonValue[] | { [key: string]: JsonValue };

const LOCAL_PREFIX = 'psykl:';

/**
 * Device-local values (appearance, contrast, Show Completed, the open list)
 * live in `localStorage` on both data paths (online-offline-modes Spec 7,
 * ruling S7-3), so Offline Mode's database can be replaced without them.
 */
async function readDeviceValue(key: string): Promise<JsonValue | undefined> {
  try {
    const raw = localStorage.getItem(`${LOCAL_PREFIX}${key}`);
    return raw === null ? undefined : (JSON.parse(raw) as JsonValue);
  } catch {
    return undefined;
  }
}

async function writeDeviceValue(key: string, value: JsonValue): Promise<void> {
  try {
    localStorage.setItem(`${LOCAL_PREFIX}${key}`, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the value is not kept.
  }
}

export { readDeviceValue, writeDeviceValue };
