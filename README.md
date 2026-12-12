# Marginly

Marginly is a local-first pricing and quotation workspace for freelancers and independent consultants. It creates polished client quotes while revealing the projected profit, effective hourly rate, and gross margin behind each deal.

## Portfolio highlights

- Multi-quote library with duplicate and delete workflows
- Device-local client database with reusable contact details
- Hourly, fixed-fee, package, and retainer pricing modes
- Web developer, designer, consultant, and photographer templates
- Live profitability analysis with private cost estimates
- Risk buffer, discount, tax, deposit, and target-rate controls
- Device-local autosave with JSON backup import and export
- Print-friendly client quotation and browser PDF export
- Responsive, accessible interface with no account required
- Extracted pricing engine with automated edge-case tests

## Privacy model

Marginly has no account system, remote database, analytics, or external API. Quote and client data stay in the current browser's local storage. Backups are created as local JSON downloads and are imported only when the user chooses a file. Client records are included in the portable backup alongside quotes.

Public examples use placeholder identities and `.example` contact details. Never commit API keys, access tokens, credentials, `.env` files, or real client information.

## Technology

- React 19 and TypeScript
- Vinext, Vite, and Cloudflare Workers-compatible output
- Device-local persistence and portable JSON backups
- Node.js test runner for pricing and server-rendering tests
- OpenAI Sites deployment

## Local development

Prerequisite: Node.js 22.13 or newer.

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Validation

```bash
npm test
npm run lint
```

## Hosted app

[Open Marginly](https://marginly-static.arira.workers.dev/). The current release serves the static export through Cloudflare Workers Static Assets, without a runtime script, accounts, or cloud storage of client data. The export remains compatible with Cloudflare Pages. Live desktop/mobile import, restore and print-privacy checks passed on 2026-12-12.

## Cloudflare Pages deployment

Marginly can be exported as a static, device-local web app for Cloudflare Pages. Build and generate the Pages output before deploying it:

```bash
npm run build
npm run pages:export
npx wrangler pages deploy .pages-dist --project-name marginly
```

The generated `.pages-dist` directory is intentionally ignored by Git. No API keys, account credentials, or quote data are included in the deployment output.

## Product roadmap

- Custom branding and logo upload for exported quotations
- Client directory with reusable defaults
- Quote status tracking and conversion insights
- Optional encrypted cloud sync while keeping local-first as the default
- Optional paid tier for custom domains, branded templates, and team sharing
