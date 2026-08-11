# Marginly

Marginly is a local-first pricing and quotation builder for freelancers and independent consultants. It helps users prepare a client-ready quote while checking the cost, effective hourly rate, projected profit, and gross margin behind the deal.

## Why this project exists

Freelancers often build quotes around a client-facing total without checking whether the scope, hidden costs, revisions, and discounts leave enough margin. Marginly keeps the quotation and the private profitability analysis in one workspace.

## MVP features

- Editable client, project, quote, currency, and validity details
- Service line items with hours, client rate, and private internal cost rate
- Configurable risk buffer, discount, tax, deposit, and target hourly rate
- Live quotation preview and profitability analysis
- Effective hourly rate and gross-margin warnings
- Automatic device-local draft storage
- Print-friendly quotation and PDF export through the browser
- Responsive layout for desktop and mobile

## Privacy

The current MVP has no account system, remote database, analytics, or external API. Quote drafts are saved only in the browser's local storage. Do not enter information on a shared device that you would not want another user of that device to access.

## Technology

- React 19
- TypeScript
- Vinext and Vite
- Cloudflare Workers-compatible output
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
npm run build
npm test
```

## Product roadmap

- Industry-specific quotation templates
- Import and export of encrypted local backups
- Optional quotation history and client library
- Optional cloud sync without changing the local-first default

## Security

Never commit API keys, access tokens, credentials, `.env` files, or personal client data. Use placeholder content in public screenshots and examples.
