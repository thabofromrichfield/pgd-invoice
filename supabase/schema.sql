-- ─────────────────────────────────────────────────────────────────────────────
-- Visionaries Water — Invoice System · Supabase (Postgres) schema
-- Run this in the Supabase SQL editor to create the production tables.
-- The app currently runs on localStorage; this schema mirrors the same model
-- so the data layer can be swapped to Supabase without redesign.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists settings (
  id          int primary key default 1 check (id = 1),
  company_name text not null default 'Visionaries Water (Pty) Ltd',
  tagline      text default 'Trusted Water, Delivered & Invoiced — From Source to Client',
  reg_no       text, vat_no text, address text, phone text, email text, website text,
  bank_name    text, bank_account text,
  vat_rate     numeric(5,2) not null default 15,
  currency     text not null default 'R',
  invoice_prefix text not null default 'VW',
  payment_terms_days int not null default 14,
  default_delivery_fee numeric(12,2) not null default 350
);

create table if not exists suppliers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  type        text default 'Bulk Water Utility',
  contact     text, email text, phone text, address text,
  rate_per_kl numeric(12,2) default 0,
  account_no  text, notes text,
  created_at  timestamptz default now()
);

create table if not exists clients (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  type        text default 'Commercial',
  contact     text, email text, phone text, address text,
  account_no  text, notes text,
  created_at  timestamptz default now()
);

create table if not exists invoices (
  id            uuid primary key default gen_random_uuid(),
  number        text unique not null,
  client_id     uuid references clients(id) on delete set null,
  issue_date    date not null default current_date,
  due_date      date,
  status        text not null default 'draft'
                check (status in ('draft','sent','paid','overdue','cancelled')),
  discount_pct  numeric(5,2) default 0,
  delivery_fee  numeric(12,2) default 0,
  notes         text,
  created_at    timestamptz default now()
);

create table if not exists invoice_items (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references invoices(id) on delete cascade,
  name        text not null,
  unit        text default 'kL',
  qty         numeric(12,3) not null default 0,
  price       numeric(12,2) not null default 0,
  litres      numeric(12,2) default 1,   -- litres per unit, for stock tracking
  sort_order  int default 0
);

create table if not exists purchases (
  id           uuid primary key default gen_random_uuid(),
  ref          text,
  supplier_id  uuid references suppliers(id) on delete set null,
  date         date not null default current_date,
  product      text,
  volume_kl    numeric(12,3) not null default 0,
  cost_per_kl  numeric(12,2) not null default 0,
  delivery_fee numeric(12,2) default 0,
  status       text not null default 'received' check (status in ('received','pending','cancelled')),
  notes        text,
  created_at   timestamptz default now()
);

create table if not exists payments (
  id          uuid primary key default gen_random_uuid(),
  invoice_id  uuid not null references invoices(id) on delete cascade,
  date        date not null default current_date,
  amount      numeric(12,2) not null default 0,
  method      text default 'EFT',
  reference   text, notes text,
  created_at  timestamptz default now()
);

create table if not exists activity_log (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null default 'system',  -- invoice | payment | client | supplier | purchase | system
  message     text not null,
  created_at  timestamptz default now()
);

-- Helpful views ---------------------------------------------------------------

create or replace view invoice_totals as
select i.id, i.number, i.status,
  coalesce(sum(ii.qty * ii.price), 0) as subtotal,
  coalesce(sum(ii.qty * ii.litres), 0) as litres_sold
from invoices i left join invoice_items ii on ii.invoice_id = i.id
group by i.id, i.number, i.status;

create or replace view stock_position as
select
  coalesce((select sum(volume_kl) * 1000 from purchases where status = 'received'), 0) as litres_bought,
  coalesce((select sum(litres_sold) from invoice_totals where status <> 'cancelled'), 0) as litres_sold;

-- Row-level security (enable + add policies for your auth setup) ---------------
-- alter table invoices enable row level security;
-- create policy "authenticated full access" on invoices
--   for all to authenticated using (true) with check (true);
-- (repeat for each table, or use a single service-role key server-side)
