# Verifier memory: currency-converter

## Did well
- 2026-12-26 (add TWD, PASS accepted): a real browser check worked with the
  network blocked. Do it again this way:
  - Serve a copy of the repo with a small Node plain file server and use Playwright
    Chromium with `serviceWorkers: 'block'`.
  - Stub `https://latest.currency-api.pages.dev/v1/currencies/thb.json` with
    `{date, thb: {...}}` and an `access-control-allow-origin` header. Abort other
    outside requests (fonts, CDN). A console error about service-worker
    registration then comes from the block, not the app.
  - Preset state through localStorage key `currencyConverter_state`.
- 2026-12-26: measuring the menu widths and repeating it on the base commit
  showed that a layout problem was old. Look at the 320 px screenshot too: the
  page-scroll check alone misses clipping inside `.currency-pair`.
- Known, not a regression: at 320 px in English the second currency menu is
  clipped by 18 px (`.currency-pair` in `style.css` scrolls sideways itself).
  Measure again if that CSS changes.

## Got wrong
- 2026-12-26: expected `<html lang>` to be the language key (`zh-Hant`), so my
  script reported false failures. It is the `locale` from `app-config.js`
  (`zh-HK` for `zh-Hant`). Take expected values from there.
