# Visionaries Water — Invoice System

A complete invoice system for **Visionaries Water (Pty) Ltd**, a water reseller:
it buys water from well-known, trusted supply companies (suppliers) and invoices
clients for all the water sold on to them.

> Originally cloned from `pgd-invoice` (which contained no application code — only a
> README) and built out as a full, working system rebranded for the water business.

## How the business works in the system

```
💧 Buy water from trusted suppliers   (Suppliers → Purchases)
   → 🚚 Store & distribute            (stock = bought − sold)
   → 🧾 Invoice clients for water sold (Invoices)
   → 💰 Get paid                       (Payments)
```

## Design

- **Platform brand:** the Visionaries "V" constellation logo belongs to the *system*
  (sidebar, sign-in screen, favicon, faded watermark at the foot of the side panel,
  "Powered by Visionaries" footer). Printed invoices carry the **water company's own**
  identity (company name + water-drop mark), not the platform logo.
- **Palette:** white, black and water-blue, matching the logo. Blue is applied as gradients
  that fade from deep blue (`#1D4ED8`) into lighter water tones (`#60A5FA` → `#E0F2FE`);
  metric/KPI cards step through progressively lighter shades.
  - **Light mode:** white-dominated, black text, blue accents.
  - **Dark mode:** black-dominated, white text, blue accents.
- **Layout:** Plus Jakarta Sans; rounded app shell; left side panel that collapses to
  icons on desktop and slides out from the left on mobile (toggle at top-left).
- **Dashboard:** deliberately minimal — 4 metric cards with sparklines, recent invoices
  (filterable), an interactive Revenue vs Water Cost **bar chart** (hover for tooltips, click
  to pin a month, click legend to toggle series) and an interactive Invoice Status donut
  (hover to highlight, click a slice/legend item to open those invoices).
- **Glassmorphism:** frosted, semi-transparent tiles (backdrop blur) floating over softly
  animated water-blue shapes; the invoice itself stays solid paper-white.
- **Printing:** while an invoice/statement is open, Print outputs only that document
  (A4, one page per invoice) with the company logo (Settings → Invoice logo; defaults to
  the Visionaries logo).
- **No "Actions" columns:** tables are click-through — open an invoice, client, supplier,
  purchase or payment by clicking its row (hover highlight + chevron). Once open, a frosted
  pill **ActionBar** holds the primary actions (Record payment, Edit, Print / PDF…) while
  secondary and destructive actions (Email, Duplicate, Delete…) live in the **⋮ More** menu;
  edit forms carry a ghost Delete link in their footer.
- **Sign-in brand:** the logo is cropped from the original artwork at full resolution
  (sharpened, rounded-corner alpha mask) above the letter-spaced "VISIONARIES" wordmark.
- Line-icon set throughout (no emoji), responsive down to mobile.

## Features

- **Dashboard** — total invoiced, collected, outstanding/overdue, water purchase
  cost, gross margin, revenue trend, water stock position, needs-attention list,
  recent activity, quick actions.
- **Invoices** — create/edit/duplicate/delete, water line items (bulk water per kL,
  tanker delivery, 20L refills, bottled cases…), discount, VAT (15%), delivery fee,
  statuses (draft → sent → paid / overdue / cancelled, auto-overdue), printable
  invoice document (Print / Save as PDF), email invoice (mailto), copy summary,
  log payment reminders, per-invoice activity timeline, record payments, CSV export,
  sortable columns, pagination, bulk select + bulk actions (mark sent / cancel / delete).
- **Clients** — who you sell water to, with outstanding balances, sortable/paginated
  table, and a full client detail view with statement (all invoices, paid, balance).
- **Suppliers** — trusted water supply companies you buy from (Rand Water,
  Joburg Water, eThekwini, City of Cape Town, City of Tshwane, AquaPure SA,
  PureFlow Distributors pre-seeded), with rates, spend, volume bought, and a
  supplier detail view with purchase history.
- **Purchases** — record water bought from suppliers (volume kL, cost/kL, delivery);
  received purchases build stock. Stock = bought − sold, with low-stock alerts.
- **Payments** — payments received per invoice, with methods & references; balances
  update automatically.
- **Reports** — revenue trend, top clients, supplier spend, outstanding aging,
  client statement summary, CSV export, print.
- **Activity Log** — audit trail of every create/update/delete/payment/status
  change, filterable by type, CSV export, clearable.
- **Notifications** — bell in the topbar with alerts for overdue invoices, invoices
  due soon, low water stock and pending supplier deliveries; mark read / mark all
  read; preferences in Settings.
- **Navigation & chrome** — collapsible sidebar (desktop), slide-in drawer on
  mobile, back button with page history, breadcrumbs, global search across
  invoices/clients/suppliers/purchases (**Ctrl+K**), user menu (profile, settings,
  help, sign out), dark mode, footer, **Esc** closes dialogs.
- **Profile** — edit name/email/role, change password, sign out.
- **Settings** — company profile & bank details printed on invoices, VAT rate,
  currency, invoice prefix, payment terms, delivery fee, notification preferences,
  low-stock threshold, full data backup (export/import JSON), reset to demo seed.
- **Login** — sign-in gate with validation (demo: any credentials work,
  password ≥ 4 characters).
- **Validation & feedback** — inline form errors, confirm dialogs, toasts, empty
  states on every list.

Data persists in the browser via `localStorage`. A matching production schema is in
[`supabase/schema.sql`](supabase/schema.sql).

## Run locally

```bash
npm install
npm run dev      # http://localhost:5173
```

## Build / deploy

```bash
npm run build    # outputs dist/ — deploy to Vercel/Netlify as a static site
```

## Project structure

```
src/
  App.jsx                  — shell, login, navigation
  index.css                — water-themed design system + print styles
  lib/
    store.jsx              — data layer (localStorage + derived totals/stock)
    seed.js                — demo suppliers, clients, invoices, purchases
    utils.js               — money/date formatting, invoice maths, CSV export
  components/ui.jsx        — logo, modal, toasts, charts, pills
  pages/                   — Dashboard, Invoices, InvoiceForm, Clients,
                             Suppliers, Purchases, Payments, Reports, Settings
supabase/schema.sql        — Postgres schema for production
```
