# Add Taiwan dollar (TWD) currency

Approved plan from https://github.com/oat9002/currency-converter/issues/3 (base cd0c173).

## Goal

Taiwan dollar (`TWD`) can be chosen on either side of the converter, converts with live rates, and is shown in whole dollars. Its interface language is the existing Traditional Chinese (`zh-Hant`), now labelled `繁體中文`. A camera scan reads amounts printed as `NT$380`.

It works when: choosing THB → TWD and typing 500 fills in a whole number of TWD, the language list shows `繁體中文`, and `parseMoneyCandidateLocal('NT$380')` returns `380`.

## How it works now

- `app-config.js:4` holds the `currencies` registry (`precision`, `language`) and `app-config.js:16` the `languages` registry. HKD is `{ precision: 2, language: 'zh-Hant' }`; `zh-Hant` is `{ name: '繁體中文（香港）', locale: 'zh-HK', ocr: 'chi_tra' }`.
- Everything else derives from that registry:
  - `script.js:6` builds `CURRENCY_CODES`; both currency menus, `normalizeRates` and `getDisplayPrecision` follow it. The hard-coded options in `index.html` are only a fallback.
  - `i18n.js:4` builds the offered languages, without duplicates.
  - `ocr-worker.js:9` picks the OCR model, and `ocr-worker.js:72` builds the currency codes that may surround an amount.
- `i18n.js:14` already resolves `zh-TW` and `zh-Hant-TW` to `zh-Hant`, and `tests/i18n.test.cjs` covers it.
- `parseMoneyCandidateLocal` (`ocr-worker.js:76`) strips currency codes, then symbols such as `$`, then validates the whole token. The letters `NT` are neither, so `NT$380` is rejected today. The keyword list already has the Traditional words for a total (`合計`, `總計`, `總額`, `應付`).
- The rates data has `thb.twd`: 0.97291823 in the 2026-12-26 release of the `@fawazahmed0/currency-api` npm package, the dataset behind the URL in `script.js:2`. The live URL itself could not be reached while planning.

## Decisions

- **Reuse `zh-Hant`** instead of adding a Taiwan variant. `AGENTS.md` says to reuse a language when appropriate, and Taiwan browsers already get this one. No new dictionary, font or OCR model.
- **Relabel it `繁體中文`**, because "(Hong Kong)" would be wrong for TWD. Keep the `zh-Hant` key, so saved preferences still work, and keep `locale: 'zh-HK'`.
- **Precision 0**, matching everyday cash prices and the existing JPY, KRW, IDR and VND entries. ISO 4217 formally gives TWD 2 decimals.
- **Support `NT$`**, the usual way prices are written in Taiwan. Only `NT` directly before `$` is accepted, so an ID such as `NT380` is still rejected.
- **Place `twd` after `hkd`** in the registry. That is also its place in the menus.

## Tasks

### Task 1: Add TWD, with tests and version bump

One developer, one change.

**`app-config.js`**
- After the `hkd` entry add `twd: { precision: 0, language: 'zh-Hant' },`
- Change the `zh-Hant` name from `繁體中文（香港）` to `繁體中文`. Leave `locale` and `ocr` alone.

**`ocr-worker.js`**
- Change `LEADING_CURRENCY` (line 73) to:

  ```js
  const LEADING_CURRENCY = new RegExp(`^(?:${CURRENCY_PATTERN}|nt(?=\\$))\\s*`, 'i');
  ```

  The lookahead removes only `NT`; the existing symbol step then removes `$` and any space after it. `normalizeDigits` has already turned a full-width `＄` into `$`.

**`version.json` and `sw.js`**
- Raise both together by one patch version from whatever `main` has when you build. At the planned commit that is `1.0.33` → `1.0.34`, in `version.json` and in `CACHE_NAME` (`sw.js:2`). The deploy workflow raises it once more; that is expected.

**`.agents/skills/add-currency-language/SKILL.md`**
- In step 3, replace "HKD uses Traditional Chinese for Hong Kong" with "HKD and TWD share Traditional Chinese (`zh-Hant`)".

**No change needed** in `script.js`, `i18n.js`, `translations.js`, `index.html`, `style.css` or `tailwind.css`.

**Edge cases**
- Rates cached before this release have no `twd`. `normalizeRates` gives `null`, so TWD shows the existing "rate unavailable" text until the next successful fetch. Do not add a migration.
- Saved HKD selections and a saved `zh-Hant` language must keep working.
- `NT$` alone, `NT380` and `NT$1,23,45` must return `null`.

**Tests**
- `tests/ocr.test.cjs`
  - In "every currency maps to the intended receipt OCR model", add `twd: 'eng+chi_tra'`.
  - New test: `NT$380` → 380, `NT$ 1,280` → 1280, `nt$380` → 380, `NT＄380` → 380, `TWD 380` → 380, `380 TWD` → 380; and `NT380`, `NT$`, `NT$1,23,45` → `null`.
- `tests/i18n.test.cjs`
  - New test: `hkd` and `twd` both use `zh-Hant`, `zh-Hant` appears once in `supportedLanguages`, and its name is `繁體中文`.
- `tests/converter.test.cjs`
  - New test: with source THB, target TWD and `applyRates({ twd: 0.97291823 })`, 500 gives `486`; entering 380 on the TWD side gives `390.58` THB.
  - The existing all-pairs test covers TWD without changes.

**Proof**: `npm test` passes with the three new tests, and the new `NT$` cases fail if the `ocr-worker.js` line is reverted.

## Final checks

- `npm test`: 0 failures. There are 57 tests at the planned commit, so expect 60.
- `npm install`, then `npm run build`: succeeds. With Tailwind 4.3.3, `tailwind.css` stays byte-identical, so it should not be in the diff.
- In a browser at 390 px and 320 px wide, with the rates request answered by a stub if the network is blocked:
  - THB → TWD, 500 gives a whole number, and both rate lines name TWD
  - the language list shows `繁體中文` once, and choosing it translates the page
  - there is no sideways scrolling of the page
- `git diff --stat` lists only the files named in Task 1.

## Risks

- Pushing to `main` deploys to production, so merge only when it is ready to go live.
- The live rates URL was not checked directly. If TWD shows "rate unavailable" with a fresh connection, check that URL for `thb.twd` first.
- In the narrow currency menu, the text `TWD` sits very close to the arrow. The menu has a set width and this change does not alter it.

## Out of scope

- A separate Taiwan dictionary, `zh-TW` locale or Noto Sans TC font.
- Reading `380元`, `RMB` or Simplified Chinese total words in scans.
- `HK$` and other letter-plus-`$` prefixes.
