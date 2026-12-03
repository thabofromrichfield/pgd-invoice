# PGD — Invoice System

A complete invoicing platform for **PGD (Pty) Ltd**: raise invoices **and quotations**,
record client payments, buy stock & services from suppliers, track purchases and
inventory, and pull reports — all in one clean, glassmorphic workspace with light
and dark themes.

## Features

- **Dashboard** — total invoiced, collected, outstanding, stock on hand, revenue vs
  stock cost bar chart, interactive invoice-status donut, recent invoices, quick actions.
- **Invoices & Quotations** — one document list with type filters:
  - **Document type is chosen on the form** (Invoice ⇄ Quotation segmented toggle).
  - Quotations carry their own `QT-YYYY-###` number series and "Valid until" date,
    print with a QUOTATION header and validity note, and can be **converted to an
    invoice in one click** (new invoice number, due date re-derived from terms).
  - **Document numbers are editable** — every new document is pre-filled with the
    next suggested number (PGD-YYYY-### / QT-YYYY-###), and the user can type any
    number they want before saving. Duplicates/converts also number automatically.
  - Water line items, discounts, VAT (15%), delivery fees, statuses
    (draft → sent → paid / overdue / cancelled), bulk actions, CSV export, printing.
- **Document scanning** — "Scan document" on the invoice form: upload, drag or paste
  (Ctrl+V) a screenshot/photo of any invoice, quotation or delivery note. OCR runs
  entirely in the browser (tesseract.js) and extracts the document number, dates,
  client and line items. **Everything lands in a verification checklist** — the user
  ticks/edits each field before "Apply verified details" fills the form. Nothing is
  applied unchecked, and low-confidence scans can be rejected outright.
- **Clients** — profiles with invoiced/outstanding KPIs, statement of documents,
  click-a-row detail views with action bars.
- **Suppliers** — the companies PGD buys stock & services from, with default rates
  and full purchase history per supplier.
- **Purchases** — record stock bought (quantity × unit cost + delivery), mark
  received, and the **stock position** (bought / sold / available) updates live.
- **Payments** — record payments against invoices (amount, method, reference),
  full payment history and detail views.
- **Reports** — date-filtered revenue, collected, stock cost, gross margin, units
  sold, top clients, supplier spend and outstanding-balance aging charts + CSV export.
- **Settings** — company identity (name, tagline, registration & VAT numbers,
  banking details), invoice logo upload, invoice/quote **number prefixes**, VAT rate,
  payment terms, delivery fee, notifications preferences, light/dark theme.
- **System extras** — left side panel (collapsible, drawer on mobile), global search,
  notifications with preferences, activity log, profile & password, backup
  export/import, reset, print-only-the-open-document, glassmorphism UI.

## Tech

- **React 18 + Vite** — no backend required; data persists in `localStorage`.
- **Supabase-ready:** `supabase/schema.sql` contains the Postgres schema mirroring
  the app's data model for a future production deployment.
- **OCR:** tesseract.js (WASM, loaded on demand) — images never leave the browser.

## Design

- **Brand:** PGD mark — a rounded blue-gradient tile with the white PGD wordmark —
  used for the sidebar, sign-in, favicon, invoice default logo and faded sidebar
  watermark. Palette: white, black and blue gradients fading into lighter shades.
  - **Light mode:** white-dominated, black text, blue accents.
  - **Dark mode:** black-dominated, white text, blue accents.
- **Layout:** Plus Jakarta Sans; rounded app shell; left side panel that collapses
  to icons on desktop and slides out from the left on mobile.
- **Glassmorphism:** frosted, semi-transparent tiles floating over softly animated
  blue shapes; printed documents stay solid paper-white.
- **No "Actions" columns:** tables are click-through — open any document by clicking
  its row. Primary actions sit in a frosted pill ActionBar; secondary and destructive
  actions live in the **⋮ More** menu.

## Demo data

The app seeds itself with demo clients, suppliers, invoices, quotations, purchases
and payments on first run. **Settings → Danger zone → Reset** restores the demo data
at any time; Settings → Backup exports/imports the full dataset as JSON.

## Run it

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

Sign in with any name + email and a password of 4+ characters (demo build).
