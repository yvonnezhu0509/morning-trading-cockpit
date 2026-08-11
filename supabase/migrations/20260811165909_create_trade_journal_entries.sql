begin;

create table if not exists public.trade_journal_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  trade_date date not null,
  ticker text not null,
  direction text not null,
  entry_price numeric(20,6) not null,
  quantity numeric(20,6) not null,
  exit_date date,
  exit_price numeric(20,6),
  thesis text,
  entry_reason text,
  exit_reason text,
  what_went_well text,
  what_went_wrong text,
  lesson text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint trade_journal_entries_direction_check
    check (direction in ('long', 'short')),
  constraint trade_journal_entries_entry_price_check
    check (entry_price > 0),
  constraint trade_journal_entries_quantity_check
    check (quantity > 0),
  constraint trade_journal_entries_exit_price_check
    check (exit_price is null or exit_price > 0),
  constraint trade_journal_entries_exit_pair_check
    check ((exit_date is null) = (exit_price is null)),
  constraint trade_journal_entries_exit_date_check
    check (exit_date is null or exit_date >= trade_date),
  constraint trade_journal_entries_ticker_check
    check (
      ticker = upper(ticker)
      and ticker = btrim(ticker)
      and char_length(ticker) between 1 and 20
      and ticker ~ '^[A-Z0-9]+([.-][A-Z0-9]+)*$'
    )
);

create index if not exists trade_journal_entries_user_trade_date_idx
  on public.trade_journal_entries (user_id, trade_date desc, created_at desc);

create index if not exists trade_journal_entries_user_ticker_trade_date_idx
  on public.trade_journal_entries (user_id, ticker, trade_date desc);

create index if not exists trade_journal_entries_user_open_trade_date_idx
  on public.trade_journal_entries (user_id, trade_date desc, created_at desc)
  where exit_date is null and exit_price is null;

create or replace function public.set_trade_journal_entries_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_trade_journal_entries_updated_at
  on public.trade_journal_entries;

create trigger set_trade_journal_entries_updated_at
  before update on public.trade_journal_entries
  for each row
  execute function public.set_trade_journal_entries_updated_at();

alter table public.trade_journal_entries enable row level security;

drop policy if exists trade_journal_entries_select_own
  on public.trade_journal_entries;
create policy trade_journal_entries_select_own
  on public.trade_journal_entries
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists trade_journal_entries_insert_own
  on public.trade_journal_entries;
create policy trade_journal_entries_insert_own
  on public.trade_journal_entries
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists trade_journal_entries_update_own
  on public.trade_journal_entries;
create policy trade_journal_entries_update_own
  on public.trade_journal_entries
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists trade_journal_entries_delete_own
  on public.trade_journal_entries;
create policy trade_journal_entries_delete_own
  on public.trade_journal_entries
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
