# PGD Gas Distributors — Invoicing System

**Live:** https://pgd-gass.vercel.app (Vercel project `pgd-gass`)

A branded invoicing system for **PGD Gas Distributors** (Joburg South LPG supply — pgdgas.co.za), matching the company website's blue / white / red identity.

## Features
- **Dashboard** — total invoiced, collected, outstanding, overdue, revenue chart, status breakdown
- **Invoices** — create/edit with LPG line items (9kg/14kg/19kg/48kg cylinders, exchanges, delivery, regulators), SA VAT (15%), discounts, partial payments, auto status (Draft → Sent → Partial → Paid / Overdue), invoice numbering (PGD-1001…)
- **Branded PDF invoices** — A4 print/PDF with PGD logo, company details, bank details, terms and LPG safety reminders
- **Send via WhatsApp** — invoice summary shared to WhatsApp (matches how PGD takes orders)
- **Customers** — homes, restaurants, caterers and trade, with per-customer outstanding balances
- **Products & Services** — priced catalogue with SKU, category and VAT flags
- **Payments log** — every payment across all invoices
- **Reports** — top customers, customer mix, overdue list
- **Import / Export** — full JSON backup, invoices/customers/products/payments CSV export, JSON + CSV import
- **Settings** — company profile, VAT rate/number, bank details, terms & footer (all printed on invoices)
- Data persists in the browser (localStorage) — no server or database needed. The system starts empty (no demo data); erase all data from Settings if needed.

## Run locally
Open `index.html` in a browser, or serve the folder:
```
npx serve .
```

## Deploy (Vercel)
This is a static site — deploy as-is:
```
vercel --prod
```
or import the repo at vercel.com (framework preset: Other, output: root).

## Company details used (from pgdgas.co.za)
PGD Gas Distributors · Houthamer Rd, Devland, Johannesburg South · 073 138 2268 · info@pgdgas.co.za / pgas200@yahoo.com · @pgd_gasdistributors

## Tests
`npm i jsdom && node tests/app.test.js` — end-to-end DOM tests (invoices, payments, status filters, bulk actions, follow-ups, chart drill-downs, import/export).
