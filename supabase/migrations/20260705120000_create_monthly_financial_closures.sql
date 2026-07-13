create table public.monthly_financial_closures (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  month_key text not null check (month_key ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  status text not null default 'draft' check (status in ('draft', 'closed')),
  version integer not null default 1 check (version > 0),
  source_transaction_cutoff timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb,
  wealth_snapshot jsonb not null default '[]'::jsonb,
  portfolio_snapshot jsonb not null default '[]'::jsonb,
  businesses_snapshot jsonb not null default '[]'::jsonb,
  note text not null default '',
  closed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, month_key),
  check (status <> 'closed' or closed_at is not null)
);

create table public.monthly_financial_closure_versions (
  id uuid primary key default gen_random_uuid(),
  closure_id uuid not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  month_key text not null,
  version integer not null,
  source_transaction_cutoff timestamptz not null,
  summary jsonb not null,
  wealth_snapshot jsonb not null,
  portfolio_snapshot jsonb not null,
  businesses_snapshot jsonb not null,
  note text not null default '',
  closed_at timestamptz not null,
  archived_at timestamptz not null default now(),
  unique (closure_id, version)
);

create index monthly_financial_closures_user_month_idx
on public.monthly_financial_closures(user_id, month_key desc);

create index monthly_financial_closure_versions_user_month_idx
on public.monthly_financial_closure_versions(user_id, month_key desc, version desc);

create trigger monthly_financial_closures_set_updated_at
before update on public.monthly_financial_closures
for each row execute function public.set_updated_at();

alter table public.monthly_financial_closures enable row level security;
alter table public.monthly_financial_closure_versions enable row level security;

create policy "Users can read own monthly financial closures"
on public.monthly_financial_closures for select
using (auth.uid() = user_id);

create policy "Users can read own monthly financial closure versions"
on public.monthly_financial_closure_versions for select
using (auth.uid() = user_id);

create or replace function public.archive_monthly_financial_closure()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if old.status = 'closed' and new.status = 'draft' then
    insert into public.monthly_financial_closure_versions (
      closure_id,
      user_id,
      month_key,
      version,
      source_transaction_cutoff,
      summary,
      wealth_snapshot,
      portfolio_snapshot,
      businesses_snapshot,
      note,
      closed_at
    ) values (
      old.id,
      old.user_id,
      old.month_key,
      old.version,
      old.source_transaction_cutoff,
      old.summary,
      old.wealth_snapshot,
      old.portfolio_snapshot,
      old.businesses_snapshot,
      old.note,
      old.closed_at
    )
    on conflict (closure_id, version) do nothing;
  end if;

  return new;
end;
$$;

create trigger monthly_financial_closures_archive_version
before update on public.monthly_financial_closures
for each row execute function public.archive_monthly_financial_closure();

create or replace function public.save_monthly_financial_closure_draft(
  p_user_id uuid,
  p_month_key text,
  p_closure jsonb
)
returns setof public.monthly_financial_closures
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.monthly_financial_closures;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'No autorizado para guardar este cierre mensual.';
  end if;

  if p_month_key !~ '^\d{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Mes de cierre invalido.';
  end if;

  insert into public.monthly_financial_closures (
    user_id,
    month_key,
    status,
    version,
    source_transaction_cutoff,
    summary,
    wealth_snapshot,
    portfolio_snapshot,
    businesses_snapshot,
    note
  ) values (
    p_user_id,
    p_month_key,
    'draft',
    greatest(1, coalesce((p_closure->>'version')::integer, 1)),
    coalesce((p_closure->>'source_transaction_cutoff')::timestamptz, now()),
    coalesce(p_closure->'summary', '{}'::jsonb),
    coalesce(p_closure->'wealth_snapshot', '[]'::jsonb),
    coalesce(p_closure->'portfolio_snapshot', '[]'::jsonb),
    coalesce(p_closure->'businesses_snapshot', '[]'::jsonb),
    coalesce(p_closure->>'note', '')
  )
  on conflict (user_id, month_key) do update set
    source_transaction_cutoff = excluded.source_transaction_cutoff,
    summary = excluded.summary,
    wealth_snapshot = excluded.wealth_snapshot,
    portfolio_snapshot = excluded.portfolio_snapshot,
    businesses_snapshot = excluded.businesses_snapshot,
    note = excluded.note
  where public.monthly_financial_closures.status = 'draft'
  returning * into saved;

  if saved.id is null then
    raise exception 'El mes ya esta cerrado. Reabrilo antes de editarlo.';
  end if;

  return next saved;
end;
$$;

create or replace function public.close_monthly_financial_closure(
  p_user_id uuid,
  p_month_key text,
  p_closure jsonb
)
returns setof public.monthly_financial_closures
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.monthly_financial_closures;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'No autorizado para cerrar este mes.';
  end if;

  if p_month_key !~ '^\d{4}-(0[1-9]|1[0-2])$' then
    raise exception 'Mes de cierre invalido.';
  end if;

  if p_month_key >= to_char(timezone('America/Montevideo', now()), 'YYYY-MM') then
    raise exception 'Solo se pueden cerrar meses terminados.';
  end if;

  insert into public.monthly_financial_closures (
    user_id,
    month_key,
    status,
    version,
    source_transaction_cutoff,
    summary,
    wealth_snapshot,
    portfolio_snapshot,
    businesses_snapshot,
    note,
    closed_at
  ) values (
    p_user_id,
    p_month_key,
    'closed',
    1,
    coalesce((p_closure->>'source_transaction_cutoff')::timestamptz, now()),
    coalesce(p_closure->'summary', '{}'::jsonb),
    coalesce(p_closure->'wealth_snapshot', '[]'::jsonb),
    coalesce(p_closure->'portfolio_snapshot', '[]'::jsonb),
    coalesce(p_closure->'businesses_snapshot', '[]'::jsonb),
    coalesce(p_closure->>'note', ''),
    now()
  )
  on conflict (user_id, month_key) do update set
    status = 'closed',
    version = case
      when public.monthly_financial_closures.closed_at is null
        then public.monthly_financial_closures.version
      else public.monthly_financial_closures.version + 1
    end,
    source_transaction_cutoff = excluded.source_transaction_cutoff,
    summary = excluded.summary,
    wealth_snapshot = excluded.wealth_snapshot,
    portfolio_snapshot = excluded.portfolio_snapshot,
    businesses_snapshot = excluded.businesses_snapshot,
    note = excluded.note,
    closed_at = now()
  where public.monthly_financial_closures.status = 'draft'
  returning * into saved;

  if saved.id is null then
    raise exception 'El mes ya esta cerrado.';
  end if;

  return next saved;
end;
$$;

create or replace function public.reopen_monthly_financial_closure(
  p_user_id uuid,
  p_month_key text
)
returns setof public.monthly_financial_closures
language plpgsql
security definer
set search_path = public
as $$
declare
  saved public.monthly_financial_closures;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'No autorizado para reabrir este cierre mensual.';
  end if;

  update public.monthly_financial_closures
  set status = 'draft'
  where user_id = p_user_id
    and month_key = p_month_key
    and status = 'closed'
  returning * into saved;

  if saved.id is null then
    raise exception 'No existe un cierre confirmado para reabrir.';
  end if;

  return next saved;
end;
$$;

revoke all on function public.save_monthly_financial_closure_draft(uuid, text, jsonb) from public;
revoke all on function public.close_monthly_financial_closure(uuid, text, jsonb) from public;
revoke all on function public.reopen_monthly_financial_closure(uuid, text) from public;

revoke insert, update, delete on public.monthly_financial_closures from authenticated, anon;
revoke insert, update, delete on public.monthly_financial_closure_versions from authenticated, anon;
grant select on public.monthly_financial_closures to authenticated;
grant select on public.monthly_financial_closure_versions to authenticated;

grant execute on function public.save_monthly_financial_closure_draft(uuid, text, jsonb) to authenticated;
grant execute on function public.close_monthly_financial_closure(uuid, text, jsonb) to authenticated;
grant execute on function public.reopen_monthly_financial_closure(uuid, text) to authenticated;
