begin;

create table if not exists public.ai_news_analysis_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  status text not null,
  model text not null,
  prompt_version text not null,
  requested_count integer not null default 0,
  succeeded_count integer not null default 0,
  skipped_count integer not null default 0,
  failed_count integer not null default 0,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  error_message text,
  started_at timestamptz not null default now(),
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_news_analysis_runs_status_check
    check (status in ('running', 'succeeded', 'partially_succeeded', 'failed')),
  constraint ai_news_analysis_runs_model_not_blank_check
    check (btrim(model) <> ''),
  constraint ai_news_analysis_runs_prompt_version_not_blank_check
    check (btrim(prompt_version) <> ''),
  constraint ai_news_analysis_runs_requested_count_check check (requested_count >= 0),
  constraint ai_news_analysis_runs_succeeded_count_check check (succeeded_count >= 0),
  constraint ai_news_analysis_runs_skipped_count_check check (skipped_count >= 0),
  constraint ai_news_analysis_runs_failed_count_check check (failed_count >= 0),
  constraint ai_news_analysis_runs_input_tokens_check check (input_tokens >= 0),
  constraint ai_news_analysis_runs_output_tokens_check check (output_tokens >= 0)
);

create index if not exists ai_news_analysis_runs_user_started_at_idx
  on public.ai_news_analysis_runs (user_id, started_at desc);

drop trigger if exists set_ai_news_analysis_runs_updated_at
  on public.ai_news_analysis_runs;

create trigger set_ai_news_analysis_runs_updated_at
  before update on public.ai_news_analysis_runs
  for each row
  execute function public.set_updated_at();

alter table public.ai_news_analysis_runs enable row level security;

drop policy if exists ai_news_analysis_runs_select_own
  on public.ai_news_analysis_runs;
create policy ai_news_analysis_runs_select_own
  on public.ai_news_analysis_runs
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists ai_news_analysis_runs_insert_own
  on public.ai_news_analysis_runs;
create policy ai_news_analysis_runs_insert_own
  on public.ai_news_analysis_runs
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists ai_news_analysis_runs_update_own
  on public.ai_news_analysis_runs;
create policy ai_news_analysis_runs_update_own
  on public.ai_news_analysis_runs
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists ai_news_analysis_runs_delete_own
  on public.ai_news_analysis_runs;
create policy ai_news_analysis_runs_delete_own
  on public.ai_news_analysis_runs
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create table if not exists public.ai_news_analyses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  news_item_id uuid not null references public.news_items(id) on delete cascade,
  analysis_run_id uuid references public.ai_news_analysis_runs(id) on delete set null,
  status text not null,
  model text not null,
  prompt_version text not null,
  analysis_locale text not null default 'en-US',
  event_type text,
  summary text,
  what_changed text,
  trading_relevance text,
  direction text,
  importance_score smallint,
  confidence_score smallint,
  time_horizon text,
  novelty text,
  expected_volatility text,
  affected_tickers text[] not null default '{}'::text[],
  facts jsonb not null default '[]'::jsonb,
  inferences jsonb not null default '[]'::jsonb,
  risks jsonb not null default '[]'::jsonb,
  needs_review boolean not null default false,
  input_hash text not null,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  error_message text,
  analyzed_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ai_news_analyses_status_check
    check (status in ('succeeded', 'failed')),
  constraint ai_news_analyses_model_not_blank_check
    check (btrim(model) <> ''),
  constraint ai_news_analyses_prompt_version_not_blank_check
    check (btrim(prompt_version) <> ''),
  constraint ai_news_analyses_locale_not_blank_check
    check (btrim(analysis_locale) <> ''),
  constraint ai_news_analyses_direction_check
    check (direction is null or direction in ('bullish', 'bearish', 'mixed', 'neutral', 'unclear')),
  constraint ai_news_analyses_importance_score_check
    check (importance_score is null or importance_score between 0 and 100),
  constraint ai_news_analyses_confidence_score_check
    check (confidence_score is null or confidence_score between 0 and 100),
  constraint ai_news_analyses_time_horizon_check
    check (time_horizon is null or time_horizon in ('intraday', 'one_to_three_days', 'one_to_two_weeks', 'longer_term', 'unclear')),
  constraint ai_news_analyses_novelty_check
    check (novelty is null or novelty in ('new_development', 'follow_up', 'repeated_background', 'unclear')),
  constraint ai_news_analyses_expected_volatility_check
    check (expected_volatility is null or expected_volatility in ('low', 'medium', 'high', 'unclear')),
  constraint ai_news_analyses_facts_array_check
    check (jsonb_typeof(facts) = 'array'),
  constraint ai_news_analyses_inferences_array_check
    check (jsonb_typeof(inferences) = 'array'),
  constraint ai_news_analyses_risks_array_check
    check (jsonb_typeof(risks) = 'array'),
  constraint ai_news_analyses_input_hash_not_blank_check
    check (btrim(input_hash) <> ''),
  constraint ai_news_analyses_input_tokens_check check (input_tokens >= 0),
  constraint ai_news_analyses_output_tokens_check check (output_tokens >= 0),
  constraint ai_news_analyses_user_news_model_prompt_locale_key
    unique (user_id, news_item_id, model, prompt_version, analysis_locale)
);

create index if not exists ai_news_analyses_user_analyzed_at_idx
  on public.ai_news_analyses (user_id, analyzed_at desc);

create index if not exists ai_news_analyses_user_news_item_idx
  on public.ai_news_analyses (user_id, news_item_id);

create index if not exists ai_news_analyses_analysis_run_idx
  on public.ai_news_analyses (analysis_run_id);

create index if not exists ai_news_analyses_user_importance_score_idx
  on public.ai_news_analyses (user_id, importance_score desc nulls last);

drop trigger if exists set_ai_news_analyses_updated_at
  on public.ai_news_analyses;

create trigger set_ai_news_analyses_updated_at
  before update on public.ai_news_analyses
  for each row
  execute function public.set_updated_at();

alter table public.ai_news_analyses enable row level security;

drop policy if exists ai_news_analyses_select_own
  on public.ai_news_analyses;
create policy ai_news_analyses_select_own
  on public.ai_news_analyses
  for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists ai_news_analyses_insert_own
  on public.ai_news_analyses;
create policy ai_news_analyses_insert_own
  on public.ai_news_analyses
  for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.news_items
      where news_items.id = ai_news_analyses.news_item_id
        and news_items.user_id = (select auth.uid())
    )
    and (
      analysis_run_id is null
      or exists (
        select 1
        from public.ai_news_analysis_runs
        where ai_news_analysis_runs.id = ai_news_analyses.analysis_run_id
          and ai_news_analysis_runs.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists ai_news_analyses_update_own
  on public.ai_news_analyses;
create policy ai_news_analyses_update_own
  on public.ai_news_analyses
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and exists (
      select 1
      from public.news_items
      where news_items.id = ai_news_analyses.news_item_id
        and news_items.user_id = (select auth.uid())
    )
    and (
      analysis_run_id is null
      or exists (
        select 1
        from public.ai_news_analysis_runs
        where ai_news_analysis_runs.id = ai_news_analyses.analysis_run_id
          and ai_news_analysis_runs.user_id = (select auth.uid())
      )
    )
  );

drop policy if exists ai_news_analyses_delete_own
  on public.ai_news_analyses;
create policy ai_news_analyses_delete_own
  on public.ai_news_analyses
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);

commit;
