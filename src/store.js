// Persistence keys and one-time migration from the pre-rename storage key.
// Standing rule: an existing user keeps their data after a rename.
export const STORE_KEY = 'valedex-v1';
export const LEGACY_STORE_KEY = 'lumio-gradewhat-v1';

// Read the current state string. If only the legacy key holds data, return it
// and copy it forward to the new key (migrate-then-write), so the next load
// reads the new key. The legacy key is left in place as a backup.
export function readWithMigration(storage) {
  const fresh = storage.getItem(STORE_KEY);
  if (fresh != null) return fresh;
  const legacy = storage.getItem(LEGACY_STORE_KEY);
  if (legacy != null) {
    try { storage.setItem(STORE_KEY, legacy); } catch {}
  }
  return legacy;
}
