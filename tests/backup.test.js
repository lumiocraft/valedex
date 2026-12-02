import test from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeState, sanitizeCourse, readStored, applyRestore, emptyState } from '../src/backup.js';

const good = () => ({
  courses: [{
    id: 'c1',
    name: 'Electrical Machines 1',
    credits: 3,
    target: 80,
    categories: [
      { id: 'k1', name: 'Coursework', weight: 40, score: 75 },
      { id: 'k2', name: 'Final', weight: 60, score: null },
    ],
  }],
});

test('a well formed backup survives untouched', () => {
  const result = sanitizeState(good());
  assert.equal(result.ok, true);
  assert.equal(result.rejected.length, 0);
  assert.deepEqual(result.state.courses, good().courses);
});

test('a course with no categories is dropped instead of breaking the page', () => {
  const result = sanitizeState({ courses: [{ id: 'c1', name: 'Broken', credits: 3, target: 80 }] });
  assert.equal(result.ok, true);
  assert.equal(result.state.courses.length, 0);
  assert.match(result.rejected[0], /no list of categories/);
});

test('categories that are not a list are dropped', () => {
  const result = sanitizeState({ courses: [{ id: 'c1', name: 'Broken', credits: 3, categories: 'nope' }] });
  assert.equal(result.state.courses.length, 0);
  assert.match(result.rejected[0], /no list of categories/);
});

test('a non numeric score is rejected, not counted as zero', () => {
  const bad = good();
  bad.courses[0].categories[0].score = 'abc';
  const result = sanitizeState(bad);
  assert.equal(result.state.courses.length, 0);
  assert.match(result.rejected[0], /score is not a number/);
});

test('a score outside 0 to 100 is rejected', () => {
  for (const score of [150, -20]) {
    const bad = good();
    bad.courses[0].categories[0].score = score;
    assert.equal(sanitizeState(bad).state.courses.length, 0, `score ${score}`);
  }
});

test('bad credits, target and weight are rejected, a bad name is repaired', () => {
  const badCredits = good(); badCredits.courses[0].credits = 'abc';
  assert.equal(sanitizeState(badCredits).state.courses.length, 0);
  const badTarget = good(); badTarget.courses[0].target = 400;
  assert.equal(sanitizeState(badTarget).state.courses.length, 0);
  const badWeight = good(); badWeight.courses[0].categories[1].weight = 'heavy';
  assert.equal(sanitizeState(badWeight).state.courses.length, 0);
  const noName = good(); noName.courses[0].name = 42;
  assert.equal(sanitizeState(noName).state.courses[0].name, 'Course 1');
});

test('good courses are kept while bad ones are dropped', () => {
  const mixed = { courses: [...good().courses, { id: 'c2', name: 'Broken' }, null] };
  const result = sanitizeState(mixed);
  assert.equal(result.state.courses.length, 1);
  assert.equal(result.rejected.length, 2);
});

test('a file that is not a backup at all is refused', () => {
  assert.equal(sanitizeState(null).ok, false);
  assert.equal(sanitizeState({}).ok, false);
  assert.equal(sanitizeState({ courses: 'nope' }).ok, false);
  assert.equal(sanitizeState([1, 2, 3]).ok, false);
});

test('theme and GPA target fall back to defaults', () => {
  const result = sanitizeState({ courses: [], theme: 'neon', gpaTarget: 99 });
  assert.equal(result.state.theme, 'dark');
  assert.equal(result.state.gpaTarget, 3.5);
  const light = sanitizeState({ courses: [], theme: 'light', gpaTarget: 3.8 });
  assert.equal(light.state.theme, 'light');
  assert.equal(light.state.gpaTarget, 3.8);
});

test('sanitizeCourse reports the course number in its message', () => {
  assert.match(sanitizeCourse({ name: 'x' }, 2).reason, /course 3/);
});

test('the load path goes through the same sanitizer as restore', () => {
  // The reviewer's bricking payload, arriving through localStorage instead of a file.
  const poisoned = JSON.stringify({ courses: [{ id: 'c1', name: 'Broken', credits: 3, target: 80 }] });
  const state = readStored(poisoned);
  assert.deepEqual(state.courses, []);
  assert.equal(state.gpaTarget, 3.5);
  assert.equal(state.theme, 'dark');

  assert.deepEqual(readStored(null), emptyState());
  assert.deepEqual(readStored(''), emptyState());
  assert.deepEqual(readStored('{not json'), emptyState());
  assert.deepEqual(readStored(JSON.stringify({ nope: true })), emptyState());

  const kept = readStored(JSON.stringify(good()));
  assert.equal(kept.courses.length, 1);
  assert.equal(kept.courses[0].name, 'Electrical Machines 1');
});

test('a backup with nothing usable restores nothing and leaves the current planner alone', () => {
  const current = sanitizeState(good()).state;
  const before = JSON.stringify(current);
  const decision = applyRestore(current, { courses: [{ id: 'c1', name: 'Broken', credits: 3 }] });
  assert.equal(decision.changed, false);
  assert.equal(decision.state, current, 'the same state object is returned');
  assert.equal(JSON.stringify(decision.state), before, 'nothing was wiped');
  assert.match(decision.message, /Nothing was restored/);

  const notABackup = applyRestore(current, { hello: 'world' });
  assert.equal(notABackup.changed, false);
  assert.equal(notABackup.state, current);
});

test('a partly bad backup restores the good courses and says what it skipped', () => {
  const current = emptyState();
  const decision = applyRestore(current, { courses: [...good().courses, { id: 'c2' }] });
  assert.equal(decision.changed, true);
  assert.equal(decision.state.courses.length, 1);
  assert.match(decision.message, /skipped 1 entry/);
});

test('a hostile course id is replaced, and the course is kept', () => {
  const hostile = good();
  hostile.courses[0].id = 'a"]b';
  const result = sanitizeState(hostile);
  assert.equal(result.state.courses.length, 1, 'the course survives');
  assert.equal(result.state.courses[0].name, 'Electrical Machines 1');
  assert.match(result.state.courses[0].id, /^[A-Za-z0-9_-]{1,64}$/);
  assert.notEqual(result.state.courses[0].id, 'a"]b');
});

test('ids that are not plain text are replaced too', () => {
  for (const id of ['', ' ', 'a b', 'x'.repeat(80), null, 42, {}, 'a[b]', "'; --"]) {
    const bad = good();
    bad.courses[0].id = id;
    const result = sanitizeState(bad);
    assert.equal(result.state.courses.length, 1, `id ${JSON.stringify(id)} keeps the course`);
    assert.match(result.state.courses[0].id, /^[A-Za-z0-9_-]{1,64}$/, `id ${JSON.stringify(id)}`);
  }
});

test('duplicate ids are made unique so every course keeps its verdict', () => {
  const dup = good();
  dup.courses = [
    { ...good().courses[0], id: 'same' },
    { ...good().courses[0], id: 'same', name: 'Second' },
  ];
  const result = sanitizeState(dup);
  assert.equal(result.state.courses.length, 2);
  const ids = result.state.courses.map((c) => c.id);
  assert.equal(new Set(ids).size, 2, 'ids are unique');
  assert.equal(ids[0], 'same', 'the first keeps its id');
  assert.equal(result.state.courses[1].name, 'Second');
});

test('duplicate category ids inside one course are made unique', () => {
  const dup = good();
  dup.courses[0].categories[1].id = 'k1';
  const result = sanitizeState(dup);
  const ids = result.state.courses[0].categories.map((c) => c.id);
  assert.equal(new Set(ids).size, 2);
});
