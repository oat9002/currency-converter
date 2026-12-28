# Check HTML, lint and tests on every pull request

Issue: #5

Approved plan from https://github.com/oat9002/currency-converter/issues/5 (base 4278d32).

## Goal

A pull request targeting `main` gets a check named `HTML, lint and tests`. It is green on today's code and red when HTML is invalid, lint fails, a test fails or the build fails. The same checks run locally with `npm run lint` and `npm test`.

## How it works now

- `.github/workflows/firebase-deploy.yml:3` is the only workflow. It runs on pushes to `main`: install, `npm test`, `npm run build`, version bump, deploy. Pull requests get no checks.
- `.github/workflows/firebase-deploy.yml:34` (step "Bump version") commits `version.json` and `sw.js` and pushes directly to `main` with `GITHUB_TOKEN`.
- `package.json` has `test` and `build`, but no linter or HTML validator.
- `main` has no branch protection and no rulesets.
- The browser scripts are classic scripts, not modules. They share `CurrencyConverterConfig`, `CurrencyConverterMessages` and `CurrencyConverterI18n` through `globalThis`. `ocr-worker.js` also gets `Tesseract` from `importScripts`.

## Decisions

- **`html-validate` with the `html-validate:standard` preset.** It runs offline from npm. On the planned commit, `index.html` and the three `tests/*.html` pages pass unchanged. The `recommended` preset reports 18 errors, all style or preference rules.
- **ESLint with `js.configs.recommended`**, flat config, no formatter and no style rules.
- **Worker files get only worker globals.** `document` or `CurrencyConverterI18n` in `sw.js` or `ocr-worker.js` would crash at runtime, so lint must report it.
- **A separate workflow**, so that pull requests never run in the workflow that has the Firebase token. Use `pull_request`, never `pull_request_target`, with `contents: read` and no secrets.
- **One job.** Later steps use `if: ${{ !cancelled() }}`, so one run shows every failure.
- **Not enforced by branch protection**, because a required check would reject the direct push by the deploy's bump step.
- **No manual version bump.** The deploy raises `version.json` and `sw.js` itself.

## Tasks

### Task 1: Add the checks and make the code pass

One developer, one change.

**`package.json` and `package-lock.json`**

- Run `npm install -D html-validate@^11.30.0 eslint@^10.17.0 @eslint/js@^10.0.1 globals@^17.15.1`. Commit the lockfile.
- Add to `scripts`:

```json
"lint:html": "html-validate index.html \"tests/*.html\"",
"lint:js": "eslint .",
"lint": "npm run lint:html && npm run lint:js"
```

**`.htmlvalidate.json`** (new)

```json
{
  "root": true,
  "extends": ["html-validate:standard"]
}
```

**`eslint.config.mjs`** (new)

```js
import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['changes/**', 'node_modules/**'] },
  js.configs.recommended,
  { files: ['**/*.js'], languageOptions: { sourceType: 'script' } },
  // Workers have no page globals, so they get their own lists below.
  { files: ['**/*.js'], ignores: ['sw.js', 'ocr-worker.js'], languageOptions: { globals: {
    ...globals.browser,
    CurrencyConverterConfig: 'readonly',
    CurrencyConverterMessages: 'readonly',
    CurrencyConverterI18n: 'readonly',
  } } },
  { files: ['sw.js'], languageOptions: { globals: { ...globals.serviceworker } } },
  { files: ['ocr-worker.js'], languageOptions: { globals: {
    ...globals.worker,
    CurrencyConverterConfig: 'readonly',
    Tesseract: 'readonly',
  } } },
  { files: ['tests/**/*.cjs'], languageOptions: { sourceType: 'commonjs', globals: { ...globals.node } } },
];
```

**`.github/workflows/pr-checks.yml`** (new; the action versions match the deploy workflow)

```yaml
name: Pull request checks

on:
  pull_request:
    branches:
      - main

permissions:
  contents: read

concurrency:
  group: pr-checks-${{ github.event.pull_request.number }}
  cancel-in-progress: true

jobs:
  checks:
    name: HTML, lint and tests
    runs-on: ubuntu-latest
    timeout-minutes: 10

    steps:
      - name: Checkout repository
        uses: actions/checkout@v4

      - name: Setup Node.js
        uses: actions/setup-node@v4
        with:
          node-version: "24"
          cache: npm

      - name: Install dependencies
        run: npm ci

      - name: Validate HTML
        run: npm run lint:html

      - name: Lint JavaScript
        if: ${{ !cancelled() }}
        run: npm run lint:js

      - name: Test site
        if: ${{ !cancelled() }}
        run: npm test

      - name: Build site
        if: ${{ !cancelled() }}
        run: npm run build
```

**`firebase.json`**

- Add `"eslint.config.mjs"` to `hosting.ignore`. The site is served from the repo root, so it would be published otherwise. `.htmlvalidate.json` is already covered by `**/.*`.

**Lint fixes, with no change in behavior**

- `script.js:358`: `} catch (error) {` becomes `} catch {`. The variable is unused.
- `sw.js:69`: `catch (error) { /* Keep the network result. */ }` becomes `catch { /* Keep the network result. */ }`.
- `ocr-worker.js:131`: `[/:\-]` becomes `[/:-]`. A hyphen at the end of a class needs no escape, so the regex matches the same text.

**Edge cases**

- If `npm ci` fails, the later steps also run and fail. That is acceptable: the job is red either way, and the first failure is the cause.
- A new push to the same pull request cancels the older run.
- Pull requests from forks work, because no secrets are used.
- `changes/**` is not checked: it holds plan records, not the site.
- Don't turn off a rule or add a disable comment to get green. If something new fails, fix the code or report it.

**Tests**

- No new test files: the checks are the feature. The existing 60 tests cover the three edited scripts and must still pass.

**Proof**: on a scratch copy, not in a commit, run each case and see it fail, then restore the file:

- delete one `</div>` from `index.html`: `npm run lint:html` exits 1 with `close-order`
- add `const x = missingThing;` to a new `.js` file: `npm run lint:js` exits 1 with `no-undef`
- use `document` in `sw.js` and in `ocr-worker.js`: `npm run lint:js` exits 1 with `no-undef` for both

## Final checks

- `npm ci` succeeds with the committed lockfile.
- `npm run lint` exits 0.
- `npm test`: 60 tests, 0 failures.
- `npm run build` succeeds and `git diff --exit-code tailwind.css` shows no change. Tailwind scans text files, so a changed file here means that words in a new file became CSS rules.
- After the pull request is opened, the check `HTML, lint and tests` runs on it and is green.

All of these except `npm ci` with the final lockfile and the run on GitHub were tried on a scratch copy while planning, and passed.

## Risks

- Merging pushes to `main`, which deploys to production, as every merge does.
- `html-validate` 11 needs Node 22.22 or later, or 24.8 or later. The workflow's Node 24 resolves to a recent release; an old local Node may warn or fail.
- Commits pushed directly to `main` skip these checks. The deploy still runs the tests and the build, but not lint.

## Out of scope

- Branch protection, and changing how the deploy bumps the version.
- Linting CSS, and linting the scripts embedded in `index.html`.
- Code formatting, such as Prettier.
- Browser tests in CI.

