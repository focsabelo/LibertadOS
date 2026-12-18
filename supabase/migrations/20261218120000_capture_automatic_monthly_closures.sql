-- Capture the inputs in one database transaction. The app uses the same
-- calculator for this snapshot and for manually prepared closures.
create table public.monthly_financial_closure_sources (
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  captured_at timestamptz not null,
  dashboard jsonb not null,
  fixed_expenses jsonb not null,
  transactions jsonb not null,
  uyu_per_usd numeric,
  estimated_fixed_conversion boolean not null,
  pending_count integer not null,
  primary key (user_id, month_key)
);

alter table public.monthly_financial_closure_sources enable row level security;
create policy "Users can read own closure sources"
on public.monthly_financial_closure_sources for select
using (auth.uid() = user_id);
revoke all on public.monthly_financial_closure_sources from public, anon, authenticated;
grant select on public.monthly_financial_closure_sources to authenticated;

alter table public.monthly_financial_closures
add column automatic_captured_at timestamptz;

create function public.capture_monthly_financial_closure_sources(
  capture_time timestamptz default statement_timestamp()
)
returns void
language plpgsql
set search_path = ''
as $$
declare
  local_day date := (capture_time at time zone 'America/Montevideo')::date;
  previous_month date := (local_day - interval '1 month')::date;
  previous_key text := to_char(previous_month, 'YYYY-MM');
begin
  if extract(day from local_day) <> 1 then
    return;
  end if;

  with users_with_data as (
    select user_id from public.dashboard_settings
    union select user_id from public.target_portfolios
    union select user_id from public.bot_opera24hs_investments
    union select user_id from public.fixed_monthly_expenses where is_active
    union select user_id from public.confirmed_transactions where date < local_day
    union select user_id from public.financial_notes
      where movement_date >= previous_month and movement_date < local_day and body <> ''
    union select user_id from public.pending_purchases
      where occurred_at < (local_day::timestamp at time zone 'America/Montevideo')
  )
  insert into public.monthly_financial_closure_sources (
    user_id, month_key, captured_at, dashboard, fixed_expenses, transactions,
    uyu_per_usd, estimated_fixed_conversion, pending_count
  )
  select
    u.user_id, previous_key, capture_time,
    jsonb_build_object(
      'settings', to_jsonb(s),
      'portfolio', to_jsonb(p),
      'bot', case when b.id is not null then jsonb_build_object(
        'name', b.name,
        'botNumber', b.bot_number,
        'startDate', b.start_date,
        'initialCapital', b.initial_capital,
        'monthlyContribution', b.monthly_contribution,
        'reinvestmentRule', b.reinvestment_rule,
        'reinvestmentMinimum', b.reinvestment_minimum,
        'monthlyResults', b.monthly_results
      ) end,
      'rules', coalesce(r.items, '[]'::jsonb)
    ),
    coalesce(f.items, '[]'::jsonb),
    coalesce(t.items, '[]'::jsonb),
    fx.rate,
    fx.rate is null and coalesce(f.has_uyu, false),
    pending.count
  from users_with_data u
  left join public.dashboard_settings s on s.user_id = u.user_id
  left join public.target_portfolios p on p.user_id = u.user_id
  left join public.bot_opera24hs_investments b on b.user_id = u.user_id
  cross join lateral (
    select jsonb_agg(jsonb_build_object('scope', scope, 'data', data)) items
    from public.investment_rules
    where user_id = u.user_id and scope = 'bot_opera24hs_reinvestment'
  ) r
  cross join lateral (
    select jsonb_agg(to_jsonb(fixed) order by name, id) items,
      bool_or(is_active and currency = 'UYU') has_uyu
    from public.fixed_monthly_expenses fixed
    where user_id = u.user_id and created_at < (local_day::timestamp at time zone 'America/Montevideo')
  ) f
  cross join lateral (
    select jsonb_agg(to_jsonb(tx) order by confirmed_at desc, id) items
    from public.confirmed_transactions tx
    where user_id = u.user_id and date < local_day and confirmed_at <= capture_time
      and (date >= previous_month or type in ('deuda', 'inversion')
        or (type = 'gasto' and recurring))
  ) t
  left join lateral (
    select (usd_conversion->>'rate')::numeric rate
    from public.confirmed_transactions
    where user_id = u.user_id and currency = 'UYU' and date < local_day
      and usd_conversion->>'source' = 'DolarAPI Uruguay'
      and usd_conversion->>'date' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and usd_conversion->>'date' < local_day::text
      and jsonb_typeof(usd_conversion->'rate') = 'number'
      and (usd_conversion->>'rate')::numeric > 0
    order by usd_conversion->>'date' desc, confirmed_at desc
    limit 1
  ) fx on true
  cross join lateral (
    select (
      (select count(*) from public.pending_purchases
       where user_id = u.user_id and status = 'pending'
         and (occurred_at at time zone 'America/Montevideo')::date >= previous_month
         and (occurred_at at time zone 'America/Montevideo')::date < local_day)
      +
      (select count(*) from public.financial_notes note
       where note.user_id = u.user_id
         and cardinality(note.confirmed_transaction_ids) = 0
         and exists (
           select 1
           from jsonb_array_elements(
             case when jsonb_typeof(note.analysis) = 'array' then note.analysis else '[]'::jsonb end
           ) item
           where item->>'intent' = 'real' and coalesce(item->>'ignored', 'false') <> 'true'
             and item->>'date' like previous_key || '-%'
         )
         and not exists (
           select 1 from public.pending_purchases purchase
           where purchase.user_id = u.user_id and purchase.linked_note_id = note.id
             and purchase.status = 'pending'
         ))
    )::integer count
  ) pending
  where not exists (
    select 1 from public.monthly_financial_closures c
    where c.user_id = u.user_id and c.month_key = previous_key
  )
  and not exists (
    select 1 from public.monthly_financial_closure_sources source
    where source.user_id = u.user_id and source.month_key = previous_key
  )
  on conflict (user_id, month_key) do nothing;
end;
$$;

revoke all on function public.capture_monthly_financial_closure_sources(timestamptz)
from public, anon, authenticated, service_role;

-- The first successful capture wins. Cron runs in UTC.
select cron.schedule(
  'libertad-monthly-closures',
  '*/5 0-6 1 * *',
  'select public.capture_monthly_financial_closure_sources()'
);

create function public.persist_automatic_monthly_financial_closure(
  p_month_key text,
  p_closure jsonb,
  p_expected_version integer default null
)
returns setof public.monthly_financial_closures
language plpgsql
security definer
set search_path = ''
as $$
declare
  owner_id uuid := auth.uid();
  snapshot public.monthly_financial_closure_sources;
  saved public.monthly_financial_closures;
begin
  if owner_id is null then
    raise exception 'Iniciá sesión para guardar este cierre.';
  end if;

  select * into snapshot
  from public.monthly_financial_closure_sources
  where user_id = owner_id and month_key = p_month_key
  for update;

  if snapshot.user_id is null then
    raise exception 'No hay una captura automática para este mes.';
  end if;

  if p_expected_version is null then
    insert into public.monthly_financial_closures (
      user_id, month_key, status, source_transaction_cutoff, summary,
      wealth_snapshot, portfolio_snapshot, businesses_snapshot, note,
      closed_at, automatic_captured_at
    ) values (
      owner_id, p_month_key, 'closed', snapshot.captured_at, p_closure->'summary',
      p_closure->'wealth_snapshot', p_closure->'portfolio_snapshot',
      p_closure->'businesses_snapshot', '', snapshot.captured_at, snapshot.captured_at
    )
    on conflict (user_id, month_key) do nothing;

    return query select * from public.monthly_financial_closures
      where user_id = owner_id and month_key = p_month_key;
    return;
  end if;

  -- Lock and archive the active version. The existing archive trigger and
  -- close RPC run together, so an unsuccessful refresh cannot leave a draft.
  update public.monthly_financial_closures
  set status = 'draft'
  where user_id = owner_id and month_key = p_month_key and status = 'closed'
    and automatic_captured_at is not null and version = p_expected_version
    and (p_closure->>'source_transaction_cutoff')::timestamptz > source_transaction_cutoff
  returning * into saved;

  if saved.id is null then
    raise exception 'El cierre cambió. Volvé a abrir Revisión antes de actualizarlo.';
  end if;

  return query select * from public.close_monthly_financial_closure(
    owner_id, p_month_key, p_closure || jsonb_build_object(
      'summary', (p_closure->'summary') || jsonb_build_object(
        'netWorth', saved.summary->'netWorth',
        'investedCapital', saved.summary->'investedCapital',
        'freedomNumber', saved.summary->'freedomNumber',
        'freedomProgressPercent', saved.summary->'freedomProgressPercent'
      ),
      'wealth_snapshot', saved.wealth_snapshot,
      'portfolio_snapshot', saved.portfolio_snapshot,
      'businesses_snapshot', saved.businesses_snapshot,
      'note', saved.note
    )
  );
end;
$$;

revoke all on function public.persist_automatic_monthly_financial_closure(text, jsonb, integer)
from public, anon, authenticated, service_role;
grant execute on function public.persist_automatic_monthly_financial_closure(text, jsonb, integer)
to authenticated;
