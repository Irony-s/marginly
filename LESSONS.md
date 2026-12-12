# Marginly Lessons Learned (`LESSONS.md`)

Append-only mistake notebook and proven `Done right:` patterns.

## Graduation Rule (`Seen 3×`)

When the same mistake recurs across **3 distinct dates**, promote it into a mandatory verification gate or automated test in `tests/`.

## Entries

**Never hardcode calendar dates in initial or newly created quote defaults**
- Incident: `app/page.tsx` hardcoded `validUntil: "2026-09-01"` in `initialQuote` and `freshQuote`, leaving quotes expired out of the box after September 2026.
- Fix: Extracted `defaultValidUntil` and `defaultQuoteNumber` into `lib/pricing.mjs`, used them in `app/page.tsx`, and guarded against regression in `tests/pricing.test.mjs` and `tests/rendered-html.test.mjs`.
- Done right: Compute default validity relative to a reference date (`defaultValidUntil(referenceDate, 14)`) so SSR, browser state, and deterministic unit tests all share one tested function.
- Seen 1× (2026-12-12).

**Avoid POSIX-only env prefixes in `package.json` and `pathToFileURL(url.pathname)` on `file:` URLs**
- Incident: `WRANGLER_LOG_PATH=... vinext build` failed on Windows `cmd.exe`, and `pathToFileURL(workerUrl.pathname)` in `scripts/export-pages.mjs` doubled the Windows drive prefix (`F:\F:\...`).
- Fix: Routed `dev`/`build`/`start` through `scripts/run-vinext.mjs` and passed `new URL(workerUrl.href)` directly in `scripts/export-pages.mjs`.
- Done right: Use Node built-ins (`spawnSync` with `env`, and `URL` objects directly) so local Windows runs and Linux GitHub Actions CI execute identically.
- Seen 1× (2026-12-12).
