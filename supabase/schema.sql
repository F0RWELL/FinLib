-- ============================================================================
-- Supabase schema + Row-Level Security
-- Run this once in your Supabase project: SQL Editor → New query → paste → Run.
-- Safe to re-run: every object is guarded with "if not exists" / "drop ... if".
-- ============================================================================

-- gen_random_uuid()
create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------------
-- Tables. Every row is owned by an auth user (auth.users.id). Anonymous
-- (guest) sessions are real auth users too, so they get the same protection.
-- Dates are kept as ISO text to stay 1:1 with the client's string handling.
-- ---------------------------------------------------------------------------

create table if not exists public.income (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  amount     numeric not null,
  category   text not null,
  source     text,
  date       text not null,
  note       text,
  created_at timestamptz not null default now()
);

create table if not exists public.expenses (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  amount       numeric not null,
  category     text not null,
  title        text not null,
  date         text not null,
  usefulness   text,
  note         text,
  photo        text,
  items        jsonb,
  from_receipt boolean not null default false,
  created_at   timestamptz not null default now()
);

-- One settings row per user.
create table if not exists public.settings (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  payday_day   int,
  savings_goal numeric,
  mandatory    jsonb not null default '[]'::jsonb,
  updated_at   timestamptz not null default now()
);

-- One billing row per user.
create table if not exists public.billing (
  user_id      uuid primary key references auth.users (id) on delete cascade,
  plan         text not null default 'free',
  pro_since    timestamptz,
  chat_day     text,
  chat_count   int not null default 0,
  report_month text,
  report_count int not null default 0,
  updated_at   timestamptz not null default now()
);

create table if not exists public.reports (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  period_key    text not null,
  period_label  text not null,
  report        text not null,
  is_mock       boolean not null default false,
  total_income  numeric not null,
  total_expense numeric not null,
  balance       numeric not null,
  created_at    timestamptz not null default now()
);

-- Helpful indexes for the per-user reads the app does.
create index if not exists income_user_idx   on public.income   (user_id, date);
create index if not exists expenses_user_idx on public.expenses (user_id, date);
create index if not exists reports_user_idx  on public.reports  (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Row-Level Security: a user can only ever touch their own rows.
-- auth.uid() is the id baked into the caller's JWT, so the anon public key
-- alone is useless without a valid session.
-- ---------------------------------------------------------------------------

alter table public.income   enable row level security;
alter table public.expenses enable row level security;
alter table public.settings enable row level security;
alter table public.billing  enable row level security;
alter table public.reports  enable row level security;

-- A single FOR ALL policy per table covers select/insert/update/delete.
do $$
declare t text;
begin
  foreach t in array array['income','expenses','settings','billing','reports'] loop
    execute format('drop policy if exists "own rows" on public.%I;', t);
    execute format(
      'create policy "own rows" on public.%I
         for all
         using (auth.uid() = user_id)
         with check (auth.uid() = user_id);', t);
  end loop;
end $$;
