// Lumio Valedex - weighted grade and "what do I need" calculator.
// Everything stays in this browser: no network calls, no accounts.

import { standing, requiredFor, range, gpa, letterFor, creditsNeededFor, totalWeight, round } from './grades.js';
import { readStored, applyRestore } from './backup.js';
import { STORE_KEY, readWithMigration } from './store.js';

const el = (id) => document.getElementById(id);
let state = load();


function load() {
  return readStored(readWithMigration(localStorage));
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch (err) {
    console.warn('Save failed:', err);
  }
}

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
}

function applyTheme() {
  document.documentElement.dataset.theme = state.theme === 'light' ? 'light' : 'dark';
}

function coursePercent(course) {
  return standing(course.categories).percent;
}

function renderGpa() {
  const rows = state.courses.map((c) => ({ credits: c.credits, percent: coursePercent(c) }));
  const result = gpa(rows);
  el('gpaValue').textContent = result.gpa === null ? '-' : result.gpa.toFixed(2);
  el('gpaCredits').textContent = result.gpa === null ? 'no graded courses yet' : `${result.credits} credit hours graded`;
  const target = Number(state.gpaTarget) || 0;
  const needed = creditsNeededFor(target, result, 4);
  const box = el('gpaNeeded');
  if (result.gpa === null) box.textContent = `Enter some scores to plan toward ${target.toFixed(2)}.`;
  else if (needed === 0) box.textContent = `Already at or above ${target.toFixed(2)}.`;
  else if (needed === null) box.textContent = `Straight A work cannot reach ${target.toFixed(2)} from here.`;
  else box.textContent = `${needed} more credit${needed === 1 ? '' : 's'} of straight A to reach ${target.toFixed(2)}.`;
}

function updateWarning(course) {
  const box = document.querySelector(`[data-warn="${CSS.escape(String(course.id))}"]`);
  if (!box) return;
  const total = totalWeight(course.categories);
  if (Math.abs(total - 100) > 0.01) {
    box.textContent = `Weights add up to ${round(total)}%, not 100%. The maths still works, but check the syllabus.`;
    box.hidden = false;
  } else {
    box.textContent = '';
    box.hidden = true;
  }
}

function updateVerdict(courseId) {
  const course = state.courses.find((c) => c.id === courseId);
  const box = document.querySelector(`[data-verdict="${CSS.escape(String(courseId))}"]`);
  if (!course || !box) return;
  const s = standing(course.categories);
  const target = Number(course.target) || 0;
  const req = requiredFor(course.categories, target);
  const r = range(course.categories);
  const letter = s.percent === null ? null : letterFor(s.percent);

  box.textContent = '';
  box.classList.toggle('good', req.possible && req.required !== null);
  box.classList.toggle('bad', !req.possible);

  const line = document.createElement('div');
  if (s.percent === null) {
    line.textContent = `Nothing graded yet. ${req.message}`;
  } else {
    const strong = document.createElement('b');
    strong.textContent = `${round(s.percent)}%`;
    line.append('Currently ', strong, ` (${letter.letter}) from ${round(s.gradedWeight)}% of the course graded. `, req.message);
  }
  box.appendChild(line);

  const rangeLine = document.createElement('div');
  rangeLine.className = 'range-line';
  if (r.best !== null) {
    rangeLine.textContent = `Possible finish: ${round(r.worst)}% to ${round(r.best)}%. Target: ${round(target)}%.`;
  }
  box.appendChild(rangeLine);

  updateWarning(course);

  const meta = document.querySelector(`[data-meta="${CSS.escape(String(courseId))}"]`);
  if (meta) {
    meta.textContent = '';
    const parts = [`${course.credits} credit${course.credits === 1 ? '' : 's'}`, `${round(totalWeight(course.categories))}% weights entered`];
    if (s.percent !== null) parts.push(`${round(s.percent)}% now`);
    for (const part of parts) {
      const span = document.createElement('span');
      span.textContent = part;
      meta.appendChild(span);
    }
  }
}

function render() {
  const box = el('courses');
  box.textContent = '';
  for (const course of state.courses) box.appendChild(courseNode(course));
  el('empty').hidden = state.courses.length > 0;
  el('footCount').textContent = `${state.courses.length} course${state.courses.length === 1 ? '' : 's'}`;
  renderGpa();
  for (const course of state.courses) updateVerdict(course.id);
}

function courseNode(course) {
  const article = document.createElement('article');
  article.className = 'course';
  article.dataset.course = course.id;

  const head = document.createElement('div');
  head.className = 'course-head';

  const nameInput = document.createElement('input');
  nameInput.type = 'text';
  nameInput.value = course.name;
  nameInput.className = 'course-name';
  nameInput.maxLength = 60;
  nameInput.setAttribute('aria-label', 'Course name');
  nameInput.style.width = 'min(300px, 100%)';
  nameInput.addEventListener('input', () => { course.name = nameInput.value; save(); });

  const meta = document.createElement('div');
  meta.className = 'course-meta';
  meta.dataset.meta = course.id;

  const creditsLabel = document.createElement('label');
  creditsLabel.className = 'muted';
  creditsLabel.textContent = 'Credits ';
  const credits = document.createElement('input');
  credits.type = 'number';
  credits.min = '0';
  credits.max = '12';
  credits.step = '0.5';
  credits.value = course.credits;
  credits.style.width = '64px';
  credits.setAttribute('aria-label', 'Credit hours');
  credits.addEventListener('input', () => { course.credits = Number(credits.value) || 0; save(); renderGpa(); updateVerdict(course.id); });
  creditsLabel.appendChild(credits);

  const targetLabel = document.createElement('label');
  targetLabel.className = 'muted';
  targetLabel.textContent = 'Target % ';
  const target = document.createElement('input');
  target.type = 'number';
  target.min = '0';
  target.max = '100';
  target.step = '1';
  target.value = course.target;
  target.style.width = '70px';
  target.setAttribute('aria-label', 'Target percentage for this course');
  target.addEventListener('input', () => { course.target = Number(target.value) || 0; save(); updateVerdict(course.id); });
  targetLabel.appendChild(target);

  const actions = document.createElement('div');
  actions.className = 'course-actions';
  const addCat = document.createElement('button');
  addCat.className = 'ghost-btn small';
  addCat.type = 'button';
  addCat.textContent = 'Add category';
  addCat.addEventListener('click', () => {
    course.categories.push({ id: uid('cat'), name: 'New category', weight: 0, score: null });
    save();
    render();
  });
  const del = document.createElement('button');
  del.className = 'ghost-btn small danger';
  del.type = 'button';
  del.textContent = 'Delete course';
  del.addEventListener('click', () => {
    if (!window.confirm(`Delete ${course.name}?`)) return;
    state.courses = state.courses.filter((c) => c.id !== course.id);
    save();
    render();
  });
  actions.append(addCat, del);

  head.append(nameInput, creditsLabel, targetLabel, actions);

  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const headRow = document.createElement('tr');
  for (const label of ['Category', 'Weight %', 'Score %', '']) {
    const th = document.createElement('th');
    th.textContent = label;
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement('tbody');
  for (const cat of course.categories) {
    const tr = document.createElement('tr');
    tr.className = 'cat-row';

    const nameCell = document.createElement('td');
    const catName = document.createElement('input');
    catName.type = 'text';
    catName.value = cat.name;
    catName.maxLength = 40;
    catName.setAttribute('aria-label', 'Category name');
    catName.addEventListener('input', () => { cat.name = catName.value; save(); });
    nameCell.appendChild(catName);

    const weightCell = document.createElement('td');
    const weight = document.createElement('input');
    weight.type = 'number';
    weight.min = '0';
    weight.max = '100';
    weight.step = '1';
    weight.value = cat.weight;
    weight.setAttribute('aria-label', `Weight of ${cat.name}`);
    weight.addEventListener('input', () => {
      const raw = Number(weight.value);
      const clamped = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : 0;
      if (Number.isFinite(raw) && clamped !== raw) weight.value = String(clamped);
      cat.weight = clamped;
      save();
      updateVerdict(course.id);
    });
    weightCell.appendChild(weight);

    const scoreCell = document.createElement('td');
    const score = document.createElement('input');
    score.type = 'number';
    score.min = '0';
    score.max = '100';
    score.step = '0.5';
    score.value = cat.score === null || cat.score === undefined ? '' : cat.score;
    score.placeholder = 'blank';
    score.setAttribute('aria-label', `Score of ${cat.name}`);
    score.addEventListener('input', () => {
      if (score.value !== '') {
        const raw = Number(score.value);
        cat.score = Number.isFinite(raw) ? Math.max(0, Math.min(100, raw)) : null;
      } else {
        cat.score = null;
      }
      save();
      updateVerdict(course.id);
      renderGpa();
    });
    // The stored value is clamped while typing; the visible field is tidied up
    // when it loses focus, so a half-typed number is never rewritten.
    score.addEventListener('change', () => {
      const want = cat.score === null ? '' : String(cat.score);
      if (score.value !== want) score.value = want;
    });
    scoreCell.appendChild(score);

    const removeCell = document.createElement('td');
    const remove = document.createElement('button');
    remove.className = 'ghost-btn small remove';
    remove.type = 'button';
    remove.textContent = 'Remove';
    remove.setAttribute('aria-label', `Remove ${cat.name}`);
    remove.addEventListener('click', () => {
      course.categories = course.categories.filter((c) => c.id !== cat.id);
      save();
      render();
    });
    removeCell.appendChild(remove);

    tr.append(nameCell, weightCell, scoreCell, removeCell);
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);

  const verdict = document.createElement('div');
  verdict.className = 'verdict';
  verdict.dataset.verdict = course.id;

  const warn = document.createElement('p');
  warn.className = 'weight-warning';
  warn.dataset.warn = course.id;
  warn.hidden = true;
  article.append(head, meta, table, verdict, warn);
  return article;
}

function exportBackup() {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `valedex-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
  el('backupStatus').textContent = `Saved ${state.courses.length} course${state.courses.length === 1 ? '' : 's'}.`;
}

async function restore(file) {
  let parsed;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    el('backupStatus').textContent = 'Could not read that file.';
    return;
  }
  const decision = applyRestore(state, parsed);
  if (!decision.changed) {
    el('backupStatus').textContent = decision.message;
    return;
  }
  if (!window.confirm(`Replace the ${state.courses.length} courses in this browser with ${decision.state.courses.length} from the file?`)) return;
  state = decision.state;
  save();
  applyTheme();
  render();
  el('backupStatus').textContent = decision.message;
}

function wire() {
  el('addCourseForm').addEventListener('submit', (event) => {
    event.preventDefault();
    const name = el('newCourseName').value.trim();
    if (!name) return;
    const credits = Number(el('newCourseCredits').value) || 0;
    state.courses.push({
      id: uid('course'),
      name,
      credits,
      target: 80,
      categories: [
        { id: uid('cat'), name: 'Coursework', weight: 40, score: null },
        { id: uid('cat'), name: 'Final', weight: 60, score: null },
      ],
    });
    el('newCourseName').value = '';
    save();
    render();
  });

  el('themeBtn').addEventListener('click', () => {
    state.theme = state.theme === 'light' ? 'dark' : 'light';
    applyTheme();
    save();
  });
  el('printBtn').addEventListener('click', () => window.print());
  el('backupBtn').addEventListener('click', () => { el('backupStatus').textContent = ''; el('backupDialog').showModal(); });
  el('exportJson').addEventListener('click', exportBackup);
  el('restoreFile').addEventListener('change', (event) => {
    const file = event.target.files && event.target.files[0];
    if (file) restore(file);
    event.target.value = '';
  });
  el('gpaTarget').addEventListener('input', () => {
    state.gpaTarget = Number(el('gpaTarget').value) || 0;
    save();
    renderGpa();
  });
}

applyTheme();
el('gpaTarget').value = state.gpaTarget;
wire();
render();
