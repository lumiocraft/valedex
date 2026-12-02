// Grade maths for the course planner. Pure functions, no DOM.

export const LETTER_SCALE = [
  { min: 90, letter: 'A', points: 4.0 },
  { min: 85, letter: 'A-', points: 3.7 },
  { min: 80, letter: 'B+', points: 3.3 },
  { min: 75, letter: 'B', points: 3.0 },
  { min: 70, letter: 'B-', points: 2.7 },
  { min: 65, letter: 'C+', points: 2.3 },
  { min: 60, letter: 'C', points: 2.0 },
  { min: 55, letter: 'C-', points: 1.7 },
  { min: 50, letter: 'D', points: 1.0 },
  { min: 0, letter: 'F', points: 0.0 },
];

/** Letter and grade points for a percentage. */
export function letterFor(percent) {
  const value = Number(percent);
  for (const row of LETTER_SCALE) {
    if (value >= row.min) return { letter: row.letter, points: row.points };
  }
  return { letter: 'F', points: 0 };
}

/** Total weight of the categories, as a percentage of the course. */
export function totalWeight(categories) {
  return categories.reduce((sum, c) => sum + (Number(c.weight) || 0), 0);
}

/**
 * Weighted standing so far.
 * Returns { gradedWeight, remainingWeight, percent, earned, complete }.
 * `percent` is the weighted average over the categories that already have a score.
 */
export function standing(categories) {
  let gradedWeight = 0;
  let earned = 0;
  let remainingWeight = 0;
  for (const c of categories) {
    const weight = Number(c.weight) || 0;
    if (c.score === null || c.score === undefined || c.score === '') {
      remainingWeight += weight;
    } else {
      gradedWeight += weight;
      earned += weight * (Number(c.score) || 0);
    }
  }
  return {
    gradedWeight,
    remainingWeight,
    earned: earned / 100,
    percent: gradedWeight > 0 ? earned / gradedWeight : null,
    complete: remainingWeight === 0,
  };
}

/**
 * The average score needed on the work that is left to finish the course at `target`.
 * Returns { possible, required, message }.
 */
export function requiredFor(categories, target) {
  const t = Number(target);
  const s = standing(categories);
  if (s.complete) {
    const final = s.percent;
    return {
      possible: final !== null && final >= t,
      required: null,
      message: final === null
        ? 'No scores entered yet.'
        : final >= t
          ? `Already at ${round(final)}%. Nothing left to submit.`
          : `Already at ${round(final)}%, which is below ${round(t)}%. Nothing left to submit.`,
    };
  }
  const required = ((t * (s.gradedWeight + s.remainingWeight)) - (s.percent || 0) * s.gradedWeight) / s.remainingWeight;
  if (required <= 0) {
    return { possible: true, required: 0, message: `Locked in: even 0% on what is left keeps you at or above ${round(t)}%.` };
  }
  if (required > 100) {
    return { possible: false, required, message: `Not reachable: it would take ${round(required)}% on the remaining work to hit ${round(t)}%.` };
  }
  return { possible: true, required, message: `You need ${round(required)}% on the remaining work to finish at ${round(t)}%.` };
}

/** Best and worst final percentage if everything left is 100% or 0%. */
export function range(categories) {
  const s = standing(categories);
  const base = (s.percent || 0) * s.gradedWeight;
  const total = s.gradedWeight + s.remainingWeight;
  if (total === 0) return { best: null, worst: null, current: null };
  return {
    worst: base / total,
    best: (base + s.remainingWeight * 100) / total,
    current: s.complete ? base / total : s.percent,
  };
}

/** Credit-weighted GPA over courses: [{ credits, percent }]. */
export function gpa(courses) {
  let credits = 0;
  let points = 0;
  for (const c of courses) {
    const credit = Number(c.credits) || 0;
    if (credit <= 0) continue;
    if (c.percent === null || c.percent === undefined || c.percent === '') continue;
    credits += credit;
    points += credit * letterFor(c.percent).points;
  }
  return { credits, gpa: credits > 0 ? points / credits : null };
}

/**
 * Credits needed at a given average to lift a GPA to `target`.
 * Returns null when the target is already met or impossible.
 */
export function creditsNeededFor(targetGpa, current, additionalAverage = 4) {
  const target = Number(targetGpa);
  const now = Number(current.gpa);
  if (now === null || Number.isNaN(now)) return null;
  if (now >= target) return 0;
  if (additionalAverage <= target) return null;
  const needed = (target * current.credits - now * current.credits) / (additionalAverage - target);
  // The epsilon keeps an exact boundary from being pushed up by float error:
  // 3.6 and 3.2 over 10 credits give 10.000000000000002 instead of 10.
  return Math.max(0, Math.ceil(needed - 1e-9));
}

export function round(value, digits = 1) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
