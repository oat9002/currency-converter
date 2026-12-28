# Developer memory: currency-converter

## Did well
- 2026-12-26: `npm run build` changed `tailwind.css` although no styles changed.
  Tailwind scans every non-ignored text file, prose included, so ordinary words
  in a plan under `changes/` that match utility names became CSS rules.
  Next time: run `git diff tailwind.css` after a build. If it moved without a
  style change, build a scratch copy without the new docs to find the cause,
  report it, and restore the file. Rewording the doc solved it. Files in
  `.claude/agent-memory/` are scanned too, this one included, so avoid words
  that are also utility names here and rebuild to check.

## Repo facts
- 2026-12-26: a push to `main` runs the deploy workflow, which raises the patch
  version in `version.json` and `sw.js` again. A change that bumps both by one
  therefore ships one higher; that is expected, so don't correct for it.
