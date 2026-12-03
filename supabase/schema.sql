-- ─────────────────────────────────────────────────────────────────────────────
-- PGD Invoice System · Supabase (Postgres) schema
-- Run this in the Supabase SQL editor to create the production tables.
-- The app currently runs fully client-side on localStorage; these tables mirror
-- its data model for the future backend deployment.
-- ─────────────────────────────────────────────────────────────────────────────

create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text default 'Commercial',
  contact text,
  email text,
  phone text,
  address text,
  account_no text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  type text,
  contact text,
  email text,
  phone text,
  address text,
  default_rate numeric(12,2) default 0,
  account_no text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists settings (
  id int primary key default 1,
  company_name text not null default 'PGD (Pty) Ltd',
  tagline text,
  reg_no text,
  vat_no text,
  address text,
  phone text,
  email text,
  website text,
  bank_name text,
  bank_account text,
  vat_rate numeric(5,2) default 15,
  currency text default 'R',
  invoice_prefix text default 'PGD',
  quote_prefix text default 'QT',
  payment_terms_days int default 14,
  default_delivery_fee numeric(12,2) default 350,
  logo_url text
);

-- documents: invoices AND quotations (type column distinguishes them)
create table if not exists documents (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'invoice' check (type in ('invoice','quote')),
  number text not null,
  client_id uuid references clients(id),
  issue_date date not null,
  due_date date,
  status text not null default 'draft' check (status in ('draft','sent','paid','overdue','cancelled')),
  discount_pct numeric(5,2) default 0,
  delivery_fee numeric(12,2) default 0,
  notes text,
  created_at timestamptz default now(),
  unique (type, number)
);

create table if not exists document_items (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  name text not null,
  unit text default 'unit',
  qty numeric(12,2) not null default 1,
  price numeric(12,2) not null default 0
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  document_id uuid references documents(id) on delete cascade,
  date date not null,
  amount numeric(12,2) not null,
  method text default 'EFT',
  reference text,
  notes text,
  created_at timestamptz default now()
);

create table if not exists purchases (
  id uuid primary key default gen_random_uuid(),
  ref text,
  supplier_id uuid references suppliers(id),
  date date not null,
  product text,
  volume numeric(12,2) default 0,
  unit_cost numeric(12,2) default 0,
  delivery_fee numeric(12,2) default 0,
  status text not null default 'received' check (status in ('received','pending','cancelled')),
  notes text,
  created_at timestamptz default now()
);

create table if not exists activity (
  id uuid primary key default gen_random_uuid(),
  at timestamptz default now(),
  kind text,
  message text
);

-- Row Level Security: enable, then add policies for your auth setup, e.g.
--   alter table documents enable row level security;
--   create policy "team full access" on documents for authenticated using (true);
