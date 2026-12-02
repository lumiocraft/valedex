import test from 'node:test';
import assert from 'node:assert/strict';
import { STORE_KEY, LEGACY_STORE_KEY, readWithMigration } from '../src/store.js';

const fakeStorage = (init = {}) => {
  const map = new Map(Object.entries(init));
  return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), _map: map };
};

test('returns null when nothing is stored', () => {
  assert.equal(readWithMigration(fakeStorage()), null);
});

test('reads the new key and leaves the legacy key alone', () => {
  const s = fakeStorage({ [STORE_KEY]: '{"courses":[]}', [LEGACY_STORE_KEY]: '{"old":true}' });
  assert.equal(readWithMigration(s), '{"courses":[]}');
  assert.equal(s._map.get(STORE_KEY), '{"courses":[]}');
});

test('migrates a legacy-only save: reads it and writes it to the new key', () => {
  const s = fakeStorage({ [LEGACY_STORE_KEY]: '{"courses":["Math"]}' });
  assert.equal(readWithMigration(s), '{"courses":["Math"]}');
  assert.equal(s._map.get(STORE_KEY), '{"courses":["Math"]}');
  assert.equal(s._map.get(LEGACY_STORE_KEY), '{"courses":["Math"]}');
});

test('still reads the legacy value when the migrate write fails', () => {
  const map = new Map([[LEGACY_STORE_KEY, '{"x":1}']]);
  const s = { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: () => { throw new Error('full'); } };
  assert.equal(readWithMigration(s), '{"x":1}');
});
