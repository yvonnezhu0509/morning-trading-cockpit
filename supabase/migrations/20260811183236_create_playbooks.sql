begin;

create table if not exists public.playbooks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null,
  category text,
  direction text not null default 'both',
  active boolean not null default true,
  description text not null,
  market_conditions text,
  entry_criteria text[] not null default '{}'::text[],
  invalidation_conditions text[] not null default '{}'::text[],
  management_rules text[] not null default '{}'::text[],
  risk_rules text[] not null default '{}'::text[],
  mistakes_to_avoid text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint playbooks_direction_check
    check (direction in ('long', 'short', 'both')),
  constraint playbooks_name_check
    check (btrim(name) <> '' and char_length(btrim(name)) <= 120),
  constraint playbooks_description_check
    check (btrim(description) <> '' and char_length(btrim(description)) <= 1000),
  constraint playbooks_category_check
    check (
      category is null
      or (btrim(category) <> '' and char_length(btrim(category)) <= 80)
    ),
  constraint playbooks_rule_arrays_no_nulls_check
    check (
      array_position(entry_criteria, null) is null
      and array_position(invalidation_conditions, null) is null
      and array_position(management_rules, null) is null
      and array_position(risk_rules, null) is null
      and array_position(mistakes_to_avoid, null) is null
    )
);

create unique index if not exists playbooks_user_normalized_name_unique_idx
  on public.playbooks (user_id, lower(btrim(name)));

create index if not exists playbooks_user_active_updated_name_idx
  on public.playbooks (user_id, active desc, updated_at desc, name asc);

create or replace function public.set_playbooks_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists set_playbooks_updated_at
  on public.playbooks;

create trigger set_playbooks_updated_at
  before update on public.playbooks
  for each row
  execute function public.set_playbooks_updated_at();

alter table public.playbooks enable row level security;

drop policy if exists playbooks_select_own
  on public.playbooks;
create policy playbooks_select_own
  on public.playbooks
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists playbooks_insert_own
  on public.playbooks;
create policy playbooks_insert_own
  on public.playbooks
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists playbooks_update_own
  on public.playbooks;
create policy playbooks_update_own
  on public.playbooks
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists playbooks_delete_own
  on public.playbooks;
create policy playbooks_delete_own
  on public.playbooks
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
