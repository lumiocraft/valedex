// Validation for anything that comes from outside the page: a restored backup
// file or the copy kept in localStorage. Pure functions, no DOM.
//
// A bad entry is dropped with a reason instead of being rendered, because a
// malformed course used to throw inside the render loop and leave the page
// stuck with no courses and a dead Add course button.

const LIMITS = { credits: [0, 12], target: [0, 100], weight: [0, 100], score: [0, 100], gpaTarget: [0, 4] };
const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

function numberIn(value, [min, max]) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < min || n > max) return null;
  return n;
}

/** An id ends up in CSS attribute selectors, so anything else gets a fresh one instead of being trusted. */
export function safeId(raw, prefix, index, used) {
  const candidate = typeof raw === 'string' && SAFE_ID.test(raw) ? raw : null;
  if (candidate && !used.has(candidate)) {
    used.add(candidate);
    return candidate;
  }
  let n = 0;
  let id = `${prefix}_restored_${index}`;
  while (used.has(id)) {
    n += 1;
    id = `${prefix}_restored_${index}_${n}`;
  }
  used.add(id);
  return id;
}

function text(value, max, fallback) {
  if (typeof value !== 'string') return fallback;
  const trimmed = value.trim();
  return trimmed ? trimmed.slice(0, max) : fallback;
}

export function sanitizeCategory(raw, index, used = new Set()) {
  if (!raw || typeof raw !== 'object') return { reason: 'a category is not an object' };
  const weight = numberIn(raw.weight, LIMITS.weight);
  if (weight === null) return { reason: 'a category weight is not a number between 0 and 100' };
  let score = null;
  if (raw.score !== null && raw.score !== undefined && raw.score !== '') {
    score = numberIn(raw.score, LIMITS.score);
    if (score === null) return { reason: 'a category score is not a number between 0 and 100' };
  }
  return {
    category: {
      id: safeId(raw.id, 'cat', index, used),
      name: text(raw.name, 40, `Category ${index + 1}`),
      weight,
      score,
    },
  };
}

export function sanitizeCourse(raw, index, used = new Set()) {
  if (!raw || typeof raw !== 'object') return { reason: `course ${index + 1} is not an object` };
  const credits = numberIn(raw.credits, LIMITS.credits);
  if (credits === null) return { reason: `course ${index + 1} has credits that are not a number between 0 and 12` };
  const target = numberIn(raw.target === undefined ? 80 : raw.target, LIMITS.target);
  if (target === null) return { reason: `course ${index + 1} has a target that is not a number between 0 and 100` };
  if (!Array.isArray(raw.categories)) return { reason: `course ${index + 1} has no list of categories` };
  const categories = [];
  for (let i = 0; i < raw.categories.length; i += 1) {
    const result = sanitizeCategory(raw.categories[i], i, used);
    if (!result.category) return { reason: `course ${index + 1}: ${result.reason}` };
    categories.push(result.category);
  }
  return {
    course: {
      id: safeId(raw.id, 'course', index, used),
      name: text(raw.name, 60, `Course ${index + 1}`),
      credits,
      target,
      categories,
    },
  };
}

/** Check a parsed backup (or stored state). Returns a state that is safe to render, plus what was dropped. */
export function sanitizeState(parsed) {
  if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.courses)) {
    return { ok: false, reason: 'that file is not a valedex backup' };
  }
  const courses = [];
  const rejected = [];
  const used = new Set();
  parsed.courses.forEach((raw, index) => {
    const result = sanitizeCourse(raw, index, used);
    if (result.course) courses.push(result.course);
    else rejected.push(result.reason);
  });
  const theme = parsed.theme === 'light' ? 'light' : 'dark';
  const gpaTarget = numberIn(parsed.gpaTarget === undefined ? 3.5 : parsed.gpaTarget, LIMITS.gpaTarget);
  return {
    ok: true,
    state: { courses, theme, gpaTarget: gpaTarget === null ? 3.5 : gpaTarget },
    rejected,
  };
}

export function emptyState() {
  return { courses: [], gpaTarget: 3.5, theme: 'dark' };
}

/** Read the copy kept in localStorage. Anything unreadable falls back to an empty planner. */
export function readStored(raw) {
  if (!raw) return emptyState();
  try {
    const checked = sanitizeState(JSON.parse(raw));
    return checked.ok ? checked.state : emptyState();
  } catch {
    return emptyState();
  }
}

/**
 * Decide what a restore should do without touching the live state.
 * A file with nothing usable leaves `current` exactly as it was.
 */
export function applyRestore(current, parsed) {
  const checked = sanitizeState(parsed);
  if (!checked.ok) {
    return { state: current, changed: false, message: 'That file is not a valedex backup.' };
  }
  if (checked.state.courses.length === 0) {
    const why = checked.rejected.length ? `: ${checked.rejected[0]}` : '';
    return { state: current, changed: false, message: `That backup has no usable courses${why}. Nothing was restored.` };
  }
  const count = checked.state.courses.length;
  const plural = count === 1 ? '' : 's';
  const message = checked.rejected.length
    ? `Restored ${count} course${plural} and skipped ${checked.rejected.length} entry that did not look right: ${checked.rejected[0]}.`
    : `Restored ${count} course${plural}.`;
  return { state: checked.state, changed: true, message };
}
