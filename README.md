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

- **Brand:** Visionaries "V" constellation logo (`public/logo.png`, `public/logo-icon.png`,
  `public/favicon.png`) used in the sidebar, login screen, favicon and printed invoices.
- **Look & feel:** Plus Jakarta Sans; blue outer frame (`#2554D9`) with dot-matrix accents;
  rounded white app shell; dark sidebar (`#1B2331`) with orange (`#F7A928`) active item and
  tab notch; pastel metric cards (lavender / cream / peach / ice); soft chart cards.
- **Dashboard:** deliberately minimal — 4 metric cards with sparklines, recent invoices
  (filterable), Revenue vs Water Cost trend, and Invoice Status donut.
- Full dark mode, responsive down to mobile (slide-in drawer).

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
