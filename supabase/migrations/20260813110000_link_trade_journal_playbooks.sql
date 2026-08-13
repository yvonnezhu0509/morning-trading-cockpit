begin;

alter table public.trade_journal_entries
  add column if not exists playbook_id uuid,
  add column if not exists playbook_snapshot jsonb;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'playbooks_user_id_id_unique'
      and conrelid = 'public.playbooks'::regclass
  ) then
    alter table public.playbooks
      add constraint playbooks_user_id_id_unique unique (user_id, id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'trade_journal_entries_playbook_snapshot_pair_check'
      and conrelid = 'public.trade_journal_entries'::regclass
  ) then
    alter table public.trade_journal_entries
      add constraint trade_journal_entries_playbook_snapshot_pair_check
      check ((playbook_id is null) = (playbook_snapshot is null));
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'trade_journal_entries_playbook_snapshot_shape_check'
      and conrelid = 'public.trade_journal_entries'::regclass
  ) then
    alter table public.trade_journal_entries
      add constraint trade_journal_entries_playbook_snapshot_shape_check
      check (
        playbook_snapshot is null
        or ((
          jsonb_typeof(playbook_snapshot) = 'object'
          and playbook_snapshot ->> 'schema_version' = '1'
          and playbook_snapshot ->> 'playbook_id' = playbook_id::text
          and jsonb_typeof(playbook_snapshot -> 'name') = 'string'
          and btrim(playbook_snapshot ->> 'name') <> ''
          and (
            playbook_snapshot -> 'category' = 'null'::jsonb
            or jsonb_typeof(playbook_snapshot -> 'category') = 'string'
          )
          and playbook_snapshot ->> 'direction' in ('long', 'short', 'both')
          and jsonb_typeof(playbook_snapshot -> 'playbook_updated_at') = 'string'
          and jsonb_typeof(playbook_snapshot -> 'captured_at') = 'string'
        ) is true)
      );
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'trade_journal_entries_user_playbook_fkey'
      and conrelid = 'public.trade_journal_entries'::regclass
  ) then
    alter table public.trade_journal_entries
      add constraint trade_journal_entries_user_playbook_fkey
      foreign key (user_id, playbook_id)
      references public.playbooks (user_id, id)
      on delete restrict;
  end if;
end;
$$;

create index if not exists trade_journal_entries_user_playbook_trade_date_idx
  on public.trade_journal_entries (user_id, playbook_id, trade_date desc)
  where playbook_id is not null;

create or replace function public.set_trade_journal_playbook_snapshot()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  target_playbook public.playbooks%rowtype;
begin
  if new.playbook_id is null then
    new.playbook_snapshot = null;
    return new;
  end if;

  if tg_op = 'UPDATE'
    and new.playbook_id is not distinct from old.playbook_id
  then
    new.playbook_snapshot = old.playbook_snapshot;
    return new;
  end if;

  select playbook.*
  into target_playbook
  from public.playbooks as playbook
  where playbook.user_id = new.user_id
    and playbook.id = new.playbook_id
    and playbook.active = true;

  if not found then
    raise exception using
      errcode = 'P0001',
      message = 'PLAYBOOK_LINK_INVALID';
  end if;

  new.playbook_snapshot = jsonb_build_object(
    'schema_version', 1,
    'playbook_id', target_playbook.id,
    'name', target_playbook.name,
    'category', target_playbook.category,
    'direction', target_playbook.direction,
    'playbook_updated_at', target_playbook.updated_at,
    'captured_at', now()
  );

  return new;
end;
$$;

drop trigger if exists set_trade_journal_playbook_snapshot
  on public.trade_journal_entries;

create trigger set_trade_journal_playbook_snapshot
  before insert or update on public.trade_journal_entries
  for each row
  execute function public.set_trade_journal_playbook_snapshot();

commit;
