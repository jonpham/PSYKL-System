const PROBE_DATABASE = 'psykl-probe';

let answer: Promise<boolean> | null = null;

/**
 * Whether this browser lets the app open IndexedDB, which Offline Mode needs
 * (Spec 6, DevTask 17). Private browsing and blocked site data can take it
 * away. Opens and removes a throwaway database once; later calls reuse the
 * answer. Never rejects.
 */
function canOpenIndexedDb(): Promise<boolean> {
  answer ??= probe();
  return answer;
}

function probe(): Promise<boolean> {
  return new Promise((resolve) => {
    try {
      if (typeof indexedDB === 'undefined' || indexedDB === null) {
        resolve(false);
        return;
      }
      const request = indexedDB.open(PROBE_DATABASE);
      request.onsuccess = () => {
        request.result.close();
        indexedDB.deleteDatabase(PROBE_DATABASE);
        resolve(true);
      };
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function resetIndexedDbProbeForTest(): void {
  answer = null;
}

export { canOpenIndexedDb, resetIndexedDbProbeForTest };
