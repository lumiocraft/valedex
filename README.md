# Lumio Valedex

A weighted grade calculator that answers the question students actually ask: **what do I need on the rest of this course?**

You put in the weights from the syllabus, type the scores you already have, and it tells you the score the remaining work has to hit. If that score is above 100, it says so plainly instead of showing a number you can't reach.

![Course view with two courses](docs/screenshot-main.png)

## Start here

1. Open https://lumiocraft.github.io/valedex/ in any browser. Nothing to install, no account, no uploads.
2. Add a course, then enter the categories and weights from your syllabus.
3. Type the scores you already have. The page shows the score the remaining work has to reach for your target, and says plainly when that target is out of reach.

Courses stay in this browser; **Back up** downloads them as JSON so you can move them to another machine.

## What it does

- **Per-course "what do I need"** - the required score on everything still ungraded, for your target (default 80%).
- **Reachable or not** - when the required score passes 100 it says the target is not reachable, and shows the best and worst finish you can still get.
- **GPA so far** - credit-weighted GPA over the courses that already have scores, plus how many credit hours of straight A you still need to reach your target GPA.
- **Weight check** - if your category weights don't add up to 100%, a warning appears under the course as you type.
- **Print** - a print stylesheet strips the buttons so the page prints clean.
- **Scores stay in range** - a score typed above 100 or below 0 is clamped to 100 or 0 when the field loses focus.
- **Backup / restore** - download every course as JSON and load it back on another machine. Restores are validated first: a course with missing categories, a score that is not a number, or credits outside 0-12 is skipped with a message instead of breaking the page, and a file with nothing usable restores nothing and leaves your current courses alone. The same check runs on the copy in `localStorage` at start-up.
- **Dark and light themes**, mobile layout, keyboard-reachable inputs.

## What it does not do

Honest limits, because they matter when you are planning a semester:

- **One letter scale.** Letter grades and grade points come from a fixed scale in `src/grades.js` (A 90 / A- 85 / B+ 80 / ... / F 0). If your university uses a different cut, the letter and GPA numbers will be off even though the percentages are right.
- **No per-assignment extra credit.** Categories are weighted buckets with a single score each. Extra credit that adds points on top of 100 is not modelled.
- **GPA uses that same scale only.** No per-course grade points, no pass/fail or transfer credits, no repeated-course rules.
- **No sync, no account.** Everything is stored in this browser's `localStorage`. Clearing site data or using another browser starts you over - use Backup first.
- **One score per category.** If your syllabus has five quizzes, either average them yourself or add them as five categories with their own weights.
- **Chrome, Edge, Firefox, Safari - current versions.** It is plain ES modules and CSS custom properties with no build step. Tested end to end in headless Chrome.

## The maths

For a course with categories that each carry a weight `w` (% of the final grade) and an optional score `s` (%):

- **Graded weight** `W_g` is the sum of weights whose score is filled in; **remaining weight** `W_r = 100 - W_g` (weights don't have to total 100, the same formulas apply).
- **Standing** is the weighted average over graded work: `sum(w * s) / W_g`.
- **Required score** to finish at target `T`:

  ```
  required = (T * (W_g + W_r) - sum(w * s)) / W_r
  ```

  With weights totalling 100 this reduces to `(T * 100 - earned) / W_r`.
- **Best possible finish** is `sum(w*s)` for graded work plus `100 * W_r`; **worst** is graded work plus `0 * W_r`.
- **GPA** is `sum(points * credits) / sum(credits)` over courses that have at least one graded category.

`tests/grades.test.js` covers each of these, including the unreachable case, a course with nothing graded, weights that don't total 100, and GPA with partial grading.

## Run it

No build step, no dependencies:

```bash
git clone https://github.com/lumiocraft/valedex.git && cd valedex
python3 -m http.server 8080
# open http://localhost:8080
```

`src/app.js` is an ES module, so open it through a server rather than `file://`.

## Tests

```bash
node --test tests/*.test.js
```

34 tests, Node 20+. CI runs the same command on Node 20, 22 and 24 and also checks that the app makes no network calls and that every file the page loads exists.

## Layout

```
index.html          markup and the add-course form
style.css           theme variables, layout, print styles
src/app.js          DOM rendering, storage, backup/restore
src/grades.js       pure grade maths (no DOM)
tests/              node:test suites for the maths
docs/               screenshots used in this README
```

## License

MIT - see [LICENSE](LICENSE).

---

Made by Lumiocraft - https://github.com/lumiocraft
