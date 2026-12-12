# Marginly Repository Agent Router (`AGENTS.md`)

Thin router for autonomous and assisted development in `marginly`. Keep this file short and link to canonical docs rather than duplicating rules.

## Session Start Reads

1. `AGENTS.md` (this file)
2. `LESSONS.md` — mistake notebook and `Done right:` patterns
3. `BUSINESS_RULES.md` — monetization scope, red lines, and reality checks
4. `README.md` — architecture, privacy model, and Cloudflare Pages export flow

## Architectural Invariants (Locked)

- **Local-first & zero-backend:** No sign-up, no remote database, no analytics trackers, and no external API calls in client code (`tests/rendered-html.test.mjs` enforces no `fetch(` or token patterns in `app/page.tsx`).
- **Private margin boundary:** Internal hourly cost, projected profit, gross margin, and effective hourly rate must remain inside `.no-print` containers so printed/PDF client quotes never leak internal margins.
- **Portable JSON workspace:** Backups and curated template packs (`{ quotes: [...], clients?: [...] }`) must round-trip cleanly across both non-destructive append (`Import templates`) and full replace (`Restore backup`).
- **Cross-platform tooling:** Scripts must run cleanly on both Windows and Linux CI (Node 22+) with zero extra dependencies.

## Mandatory Verification Gates (Before Merge or Release)

1. **Full-Green CI on Exact Head:** Wait for `.github/workflows/ci.yml` (`npm ci`, `npm run lint`, `npm test`, `npm run pages:export`) to pass on the exact commit SHA; cancelled runs do not count.
2. **Red/Break Check:** Reproduce the bug or intentionally break the guarded behavior to prove the new test fails for the right reason before marking complete.
3. **Real-Surface Check:** Verify rendered HTML/print output or static `.pages-dist` export, not unit mocks alone.
4. **Explicit `Not run:` Disclosure:** Always list checks that were not executed; never omit them.
5. **Exact-Head Safe Merge:** Verify `HEAD` SHA matches the reviewed SHA before merging.
6. **Hard Business & Safety Gate:** Pause for owner approval before deploying to production, changing billing/pricing strategy, committing secrets, or reversing locked invariants.
