import test from 'node:test';
import assert from 'node:assert/strict';
import { letterFor, totalWeight, standing, requiredFor, range, gpa, creditsNeededFor } from '../src/grades.js';

const course = (rows) => rows.map(([name, weight, score]) => ({ name, weight, score }));

test('letter scale maps percentages to letters and points', () => {
  assert.deepEqual(letterFor(93), { letter: 'A', points: 4 });
  assert.deepEqual(letterFor(85), { letter: 'A-', points: 3.7 });
  assert.deepEqual(letterFor(72), { letter: 'B-', points: 2.7 });
  assert.deepEqual(letterFor(49), { letter: 'F', points: 0 });
});

test('total weight adds up the categories', () => {
  assert.equal(totalWeight(course([['Labs', 30, null], ['Final', 70, null]])), 100);
});

test('standing weights only the graded categories', () => {
  const s = standing(course([['Labs', 30, 80], ['Midterm', 20, 60], ['Final', 50, null]]));
  assert.equal(s.gradedWeight, 50);
  assert.equal(s.remainingWeight, 50);
  assert.equal(s.percent, 72);
  assert.equal(s.complete, false);
});

test('standing with nothing graded returns null percent', () => {
  const s = standing(course([['Final', 100, null]]));
  assert.equal(s.percent, null);
  assert.equal(s.remainingWeight, 100);
});

test('standing when everything is graded marks the course complete', () => {
  const s = standing(course([['A', 50, 90], ['B', 50, 70]]));
  assert.equal(s.complete, true);
  assert.equal(s.percent, 80);
});

test('required score for a target on one remaining exam', () => {
  const r = requiredFor(course([['Coursework', 40, 75], ['Final', 60, null]]), 80);
  assert.equal(r.possible, true);
  assert.equal(Math.round(r.required * 10) / 10, 83.3);
});

test('a target already secured needs nothing on the rest', () => {
  const r = requiredFor(course([['Coursework', 60, 95], ['Final', 40, null]]), 55);
  assert.equal(r.possible, true);
  assert.equal(r.required, 0);
  assert.match(r.message, /Locked in/);
});

test('an unreachable target says so and gives the number anyway', () => {
  const r = requiredFor(course([['Coursework', 70, 40], ['Final', 30, null]]), 90);
  assert.equal(r.possible, false);
  assert.ok(r.required > 100);
  assert.match(r.message, /Not reachable/);
});

test('required score across several remaining categories uses their combined weight', () => {
  const r = requiredFor(course([['Labs', 20, 90], ['Quiz', 20, null], ['Final', 60, null]]), 85);
  // 0.2*90 = 18 earned; need 85 total; remaining 80 weight must supply 67
  assert.equal(Math.round(r.required * 10) / 10, 83.8);
});

test('a finished course reports the final percentage instead of a required score', () => {
  const r = requiredFor(course([['A', 100, 88]]), 80);
  assert.equal(r.required, null);
  assert.equal(r.possible, true);
  assert.match(r.message, /Already at 88%/);
});

test('range gives the best and worst possible final percentage', () => {
  const r = range(course([['Coursework', 50, 70], ['Final', 50, null]]));
  assert.equal(r.worst, 35);
  assert.equal(r.best, 85);
});

test('gpa is weighted by credit hours and skips ungraded courses', () => {
  const result = gpa([
    { credits: 3, percent: 95 },
    { credits: 3, percent: 85 },
    { credits: 4, percent: 72 },
    { credits: 3, percent: null },
  ]);
  assert.equal(result.credits, 10);
  assert.equal(Math.round(result.gpa * 100) / 100, 3.39);
});

test('gpa with no graded courses is null rather than zero', () => {
  assert.deepEqual(gpa([{ credits: 3, percent: null }]), { credits: 0, gpa: null });
});

test('credits needed to lift a gpa', () => {
  const current = { credits: 30, gpa: 3.0 };
  const needed = creditsNeededFor(3.3, current, 4.0);
  assert.equal(needed, 13);
});

test('credits needed is zero when the target is already met', () => {
  assert.equal(creditsNeededFor(3.0, { credits: 30, gpa: 3.4 }, 4.0), 0);
});

test('credits needed is null when even straight A work cannot reach the target', () => {
  assert.equal(creditsNeededFor(4.0, { credits: 30, gpa: 3.0 }, 3.8), null);
});

test('an exact boundary does not get pushed up by float error', () => {
  assert.equal(creditsNeededFor(3.6, { gpa: 3.2, credits: 10 }, 4), 10);
  assert.equal(creditsNeededFor(3.5, { gpa: 3.0, credits: 6 }, 4), 6);
});
