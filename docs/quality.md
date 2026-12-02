# Code quality

What the pipeline holds the code to, and how to work with it. One command runs
everything that does not need the test suite:

```bash
npm run quality        # format, lint, duplicates, dead code, versions, semgrep, private terms
npm run quality -- --tests   # the same, plus the suite with the coverage floor
npm run test:coverage  # the suite on its own
```

`npm run quality` is `scripts/quality-gate.mjs`. Every check runs even when an
earlier one fails, each writes to its own log, and the output is one line per
check (`PASS|name`, `FAIL|name|first error`, `SKIP|name|reason`) and a final
`GATE|PASS` or `GATE|FAIL`. `--json` prints that as one object; `--strict`
(also on when `CI` is set) turns a missing tool (semgrep) from a skip into a
failure.

`.github/workflows/ci.yml` runs the same on every pull request and on `main`.

## Formatting

Prettier formats the code (`npm run format`), and `npm run format:check` fails
when a file is not as Prettier would write it. The settings are four lines in
`.prettierrc.json`: single quotes, 140 columns, trailing commas, no parentheses
around a single arrow parameter. Left alone on purpose (`.prettierignore`):
the stylesheets, which are written one rule per line and read as text by a
dozen tests; Markdown, which keeps its author's line breaks; the embedded
fonts; and the semgrep fixtures.

Nobody argues about layout in a review, and a diff shows what changed.

The day the code was first formatted, the baseline was taken again: breaking
long lines made 35 functions and files longer than their limit that were under
it before (343 findings instead of 308, all of the difference in the two
length rules). That is the one time the baseline went up, and it went up
without a rule or a limit changing. Since then it only goes down.
The coverage floor for lines moved for the same reason, from 74 to 72: the
same tests cover the same code, counted over more lines.

One more way the total can rise without the code getting worse: splitting a
very long function. A component of several thousand lines is one finding for
its length and one for its branching, however much is in it. Moved out piece
by piece, each piece is measured on its own, and those over a limit each get
an entry. The first cut of the Gantt view did that (328 to 334). Such entries
are the list of what to split next, with tests first; they are not new debt.

## The baseline, and why the numbers only go down

The rules were switched on over an existing codebase. Fixing everything first
would have meant never switching them on, and switching them on as warnings
would have meant nobody reads them. So the findings that were there on that day
are recorded in `eslint-suppressions.json`, per file and rule, as a count:

- a file may have as many findings of a rule as the baseline says, no more;
- a suppression that is no longer needed fails the lint as well, so a fix is
  followed by `npm run lint:prune`, which lowers the count for good;
- new files start at zero.

Nothing in the baseline is approved of. It is a list of debts, and the file
with the longest entry is the one to split next.

## The limits

| What | Limit | Why |
|---|---|---|
| Cyclomatic complexity of a function | 15 | above that, the cases stop fitting in one head and one test |
| Nesting depth | 4 | deeper nesting is where an early return was not taken |
| Parameters | 7 | more is an object that has not been named yet |
| Function length | 80 lines (`.js`), 200 (`.jsx`) | a component carries its markup, a utility does not |
| File length | 800 lines | beyond that a file has more than one job |
| Duplicated code | 1.5 % of lines | measured by jscpd, clones of 8 lines or more |
| Coverage | lines 72 %, statements 69 %, functions 63 %, branches 60 % | a floor under the totals: it catches the suite sliding, not one untested change |

Correctness rules (ESLint's recommended set, `eqeqeq`, `no-unused-vars`,
`react-hooks/rules-of-hooks`, no duplicate imports or dictionary keys) apply to
tests too; the size limits do not, because a `describe` block is one long
function by nature. `src/i18n.jsx` and the embedded fonts are exempt from the
size limits: one is a dictionary, the other is data.

## Layers

`eslint.architecture.js` says which folder may import which (`src/utils` at the
bottom; `shared`, `modals` and `views` do not import each other upward or
sideways; `src/app` stays below the views; the Obsidian host goes through
`App`). They are lint rules on the syntax tree, so `import`, `export … from`
and `import()` are caught, with messages starting `Architecture:`. Tests are
exempt. The violations that existed on the day are in the baseline like every
other rule (mostly `buildMemberShortMap`, which lives in `App.jsx` and is used
by views and a modal: move it to `src/utils`, prune the baseline).
`eslintArchitecture.test.js` proves each rule fires and what is allowed passes.

## Commit messages and pull request titles

Commits and the pull request title are Conventional Commits (`fix(files): …`),
checked by commitlint (`commitlint.config.js`) in the commit-msg hook and, for
the title, in the `pr-title` CI job. Subject case is not checked, so German
subjects pass. The version bump commit CI pushes onto a branch is not a
`pr-title` concern: only the title is checked there.

## Before CI: the hooks

`npm install` installs three git hooks (`scripts/install-hooks.mjs`, also
`npm run hooks`):

- **pre-commit** checks that the staged files are formatted, lints them and
  checks them for private terms;
- **commit-msg** runs commitlint and checks the message for private terms;
- **pre-push** runs `npm run quality`.

A hook of the same name that was already there and is not ours is left alone
and reported. `git commit --no-verify` skips them; CI does not.

## The other checks

- **Dead code** (`npm run deadcode`, knip): no file that nothing imports, no
  dependency nothing uses. `npm run deadcode:exports` lists exports nothing
  imports; that one is a report, because several are used by tests only.
- **Versions** (`npm run version:check`): `package.json`, `manifest.json` and
  `versions.json` agree.
- **Private terms** (`npm run private`): see
  [contributing.md](contributing.md#nothing-from-a-real-plan). It needs the
  owner's word list and checks nothing without it, so it is not part of CI.
- **Audit**: `npm audit --omit=dev --audit-level=high` on what ships.
- **Security** (`npm run security`, semgrep): the repository's own rules in
  `semgrep/planr.yml`, with no finding allowed. They say what Planr promises:
  nothing from a plan becomes code (`eval`, `new Function`), plan text reaches
  the page as text (no raw HTML), the app loads no code and sends nothing over
  a network, and a workflow pastes no contributor-controlled value into a
  shell and uses no action by a movable tag. The rules live in the repository
  so that the same commit is judged the same way tomorrow. A place that is
  not a violation gets a `nosemgrep: <rule id>` comment with the reason above
  it. Where semgrep is not installed the local check is skipped with a line
  saying so; CI installs a pinned version and fails without it.
  `npm run security:test` runs each rule against a line it must find and one
  it must not (the files beside the rules in `semgrep/`), so a rule cannot go quiet unnoticed.
- **Security, as advice** (`npm run security:advice`): semgrep's registry
  rules. They change upstream, so they run in CI without blocking.
- **Workflows**: every action is pinned to a commit, because a tag can be
  moved; `hooks.test.js` holds them to it and Dependabot keeps the pins fresh,
  a week behind publication. Values a contributor controls (a branch name)
  reach a workflow's shell as environment variables, never as text pasted
  into the script.

## In a real browser

The unit and App tests run in happy-dom, which cannot lay anything out, drag a
bar or compute a colour. `e2e/` holds Playwright tests that drive the built app
in Chromium, so a change is checked by a browser and not only by a person
trying it.

What they cover, each by what a user sees: every tab opens and shows its main
surface; a status change in the item dialog reaches the tree row and the
history, also when it counts from an earlier day; the side panel has the
dialog's tabs in the same order; a scenario (cut a person's capacity, compare,
leave) leaves the plan as it was; an earlier day shows the old name and today
the new one; the schedule draws one bar per task, a drag pins a bar and undo
takes the pin back; both themes keep text readable (contrast of at least 3 on
the tree and the dialog's controls); at 700 px wide nothing scrolls sideways
and the scenario and date switches work. Every test also fails on any
`pageerror` or `console.error`.

Run `npm run e2e` (it builds first) or `npm run e2e:only` against an existing
`dist/`. Chromium once: `npx playwright install chromium`. After each test a
full-page screenshot lands in `e2e/.output/shots/<name>.png`, and a failed test
leaves a trace in `e2e/.output/`. The shots are evidence to look at, not
images to compare. CI runs the same in the `e2e` job and uploads both.

There is no server. `npm run build` writes `dist/` with base `/planr/`; the
fixture answers requests for `http://planr.test/planr/**` from those files
through `context.route`, so nothing listens on a port and nothing can collide
with another run. The plan and the UI preferences are seeded into
`localStorage` before the first load. The seed (`e2e/seed.js`) is invented; a
real plan never belongs in a fixture or a screenshot. The File System Access
API is not available there, so saving to a file is not tested here. This is
not in `npm run quality` or the pre-push hook: it needs a browser and takes
longer.

The page is cut off from the network: a request to anywhere but the built
files fails the test that made it, and the display font ships with the app.

## Raising a limit, lowering the baseline

Lowering the baseline is ordinary work: fix, prune, commit. Raising a limit or
adding a suppression by hand needs a reason in the commit that does it. A new
`eslint-disable` comment carries its reason on the line above.
