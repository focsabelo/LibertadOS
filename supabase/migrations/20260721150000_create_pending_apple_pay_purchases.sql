create table public.pending_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null default 'apple_pay' check (source = 'apple_pay'),
  external_event_id uuid not null,
  occurred_at timestamptz not null default now(),
  amount numeric check (amount is null or amount > 0),
  currency text check (
    currency is null or char_length(currency) between 3 and 8
  ),
  merchant text check (merchant is null or char_length(merchant) <= 160),
  status text not null default 'pending' check (status in ('pending', 'resolved')),
  next_reminder_at timestamptz not null,
  last_notified_at timestamptz,
  notification_sequence integer not null default 0 check (notification_sequence >= 0),
  reminder_claimed_at timestamptz,
  linked_note_id uuid references public.financial_notes(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, source, external_event_id),
  unique (linked_note_id),
  check (
    (status = 'pending' and resolved_at is null)
    or (status = 'resolved' and resolved_at is not null)
  )
);

create table public.apple_pay_webhook_credentials (
  user_id uuid primary key references auth.users(id) on delete cascade,
  secret_hash text not null unique check (secret_hash ~ '^[0-9a-f]{64}$'),
  token_hint text not null check (char_length(token_hint) <= 16),
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  rotated_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index pending_purchases_due_idx
on public.pending_purchases(status, next_reminder_at)
where status = 'pending';

create index pending_purchases_user_open_idx
on public.pending_purchases(user_id, status, occurred_at desc);

create trigger pending_purchases_set_updated_at
before update on public.pending_purchases
for each row execute function public.set_updated_at();

create trigger apple_pay_webhook_credentials_set_updated_at
before update on public.apple_pay_webhook_credentials
for each row execute function public.set_updated_at();

alter table public.pending_purchases enable row level security;
alter table public.apple_pay_webhook_credentials enable row level security;

create policy "Users can read own pending purchases"
on public.pending_purchases for select
using (auth.uid() = user_id);

grant select on public.pending_purchases to authenticated;

create or replace function public.create_pending_purchase_note(
  p_user_id uuid,
  p_purchase_id uuid,
  p_note_id uuid,
  p_folder text,
  p_currency text,
  p_movement_date date,
  p_title text,
  p_body text,
  p_created_at timestamptz,
  p_updated_at timestamptz,
  p_analysis jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  existing_note_id uuid;
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'Not allowed to link pending purchase';
  end if;

  select linked_note_id
  into existing_note_id
  from public.pending_purchases
  where id = p_purchase_id
    and user_id = p_user_id
    and status = 'pending'
  for update;

  if not found then
    raise exception 'Pending purchase not found';
  end if;

  if existing_note_id is not null then
    return existing_note_id;
  end if;

  perform public.save_financial_note_draft(
    p_user_id,
    p_note_id,
    p_folder,
    p_currency,
    p_movement_date,
    p_title,
    p_body,
    p_created_at,
    p_updated_at,
    coalesce(p_analysis, '[]'::jsonb),
    '{}'::uuid[],
    false,
    true
  );

  update public.pending_purchases
  set linked_note_id = p_note_id
  where id = p_purchase_id
    and user_id = p_user_id
    and status = 'pending';

  if not found then
    raise exception 'Pending purchase link was not saved';
  end if;

  return p_note_id;
end;
$$;

create or replace function public.confirm_financial_note_and_resolve_purchase(
  p_user_id uuid,
  p_purchase_id uuid,
  p_note_id uuid,
  p_folder text,
  p_currency text,
  p_movement_date date,
  p_title text,
  p_body text,
  p_created_at timestamptz,
  p_updated_at timestamptz,
  p_analysis jsonb,
  p_confirmed_transaction_ids uuid[],
  p_pending_reconfirmation boolean,
  p_transactions jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or auth.uid() <> p_user_id then
    raise exception 'Not allowed to resolve pending purchase';
  end if;

  if coalesce(jsonb_typeof(p_transactions), '') <> 'array' then
    raise exception 'Confirmed transactions payload must be an array';
  end if;

  if not exists (
    select 1
    from jsonb_array_elements(p_transactions) as transaction
    where transaction ->> 'type' = 'gasto'
      and transaction ->> 'intent' = 'real'
      and coalesce((transaction ->> 'ignored')::boolean, false) = false
  ) then
    raise exception 'A real expense is required to resolve the purchase';
  end if;

  perform 1
  from public.pending_purchases
  where id = p_purchase_id
    and user_id = p_user_id
    and linked_note_id = p_note_id
    and status = 'pending'
  for update;

  if not found then
    raise exception 'Linked pending purchase not found';
  end if;

  perform public.confirm_financial_note(
    p_user_id,
    p_note_id,
    p_folder,
    p_currency,
    p_movement_date,
    p_title,
    p_body,
    p_created_at,
    p_updated_at,
    p_analysis,
    p_confirmed_transaction_ids,
    p_pending_reconfirmation,
    p_transactions
  );

  update public.pending_purchases
  set
    status = 'resolved',
    resolved_at = now(),
    reminder_claimed_at = null
  where id = p_purchase_id
    and user_id = p_user_id
    and linked_note_id = p_note_id
    and status = 'pending';

  if not found then
    raise exception 'Pending purchase was not resolved';
  end if;
end;
$$;

create or replace function public.claim_due_pending_purchases(
  p_now timestamptz,
  p_limit integer default 100
)
returns setof public.pending_purchases
language sql
security definer
set search_path = public
as $$
  update public.pending_purchases as purchase
  set reminder_claimed_at = p_now
  where purchase.id in (
    select candidate.id
    from public.pending_purchases as candidate
    where candidate.status = 'pending'
      and candidate.next_reminder_at <= p_now
      and (
        candidate.reminder_claimed_at is null
        or candidate.reminder_claimed_at <= p_now - interval '10 minutes'
      )
    order by candidate.next_reminder_at, candidate.id
    limit least(greatest(p_limit, 1), 500)
    for update skip locked
  )
  returning purchase.*;
$$;

create or replace function public.complete_pending_purchase_reminder(
  p_purchase_id uuid,
  p_claimed_at timestamptz,
  p_sent_at timestamptz,
  p_next_reminder_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.pending_purchases
  set
    last_notified_at = p_sent_at,
    next_reminder_at = p_next_reminder_at,
    notification_sequence = notification_sequence + 1,
    reminder_claimed_at = null
  where id = p_purchase_id
    and status = 'pending'
    and reminder_claimed_at = p_claimed_at;

  return found;
end;
$$;

create or replace function public.release_pending_purchase_reminder(
  p_purchase_id uuid,
  p_claimed_at timestamptz
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.pending_purchases
  set reminder_claimed_at = null
  where id = p_purchase_id
    and status = 'pending'
    and reminder_claimed_at = p_claimed_at;

  return found;
end;
$$;

revoke all on function public.create_pending_purchase_note(
  uuid, uuid, uuid, text, text, date, text, text, timestamptz, timestamptz, jsonb
) from public;
grant execute on function public.create_pending_purchase_note(
  uuid, uuid, uuid, text, text, date, text, text, timestamptz, timestamptz, jsonb
) to authenticated;

revoke all on function public.confirm_financial_note_and_resolve_purchase(
  uuid, uuid, uuid, text, text, date, text, text, timestamptz, timestamptz,
  jsonb, uuid[], boolean, jsonb
) from public;
grant execute on function public.confirm_financial_note_and_resolve_purchase(
  uuid, uuid, uuid, text, text, date, text, text, timestamptz, timestamptz,
  jsonb, uuid[], boolean, jsonb
) to authenticated;

revoke all on function public.claim_due_pending_purchases(timestamptz, integer)
from public, anon, authenticated;
grant execute on function public.claim_due_pending_purchases(timestamptz, integer)
to service_role;

revoke all on function public.complete_pending_purchase_reminder(
  uuid, timestamptz, timestamptz, timestamptz
) from public, anon, authenticated;
grant execute on function public.complete_pending_purchase_reminder(
  uuid, timestamptz, timestamptz, timestamptz
) to service_role;

revoke all on function public.release_pending_purchase_reminder(uuid, timestamptz)
from public, anon, authenticated;
grant execute on function public.release_pending_purchase_reminder(uuid, timestamptz)
to service_role;

do $$
declare
  existing_job_id bigint;
begin
  select jobid
  into existing_job_id
  from cron.job
  where jobname = 'libertad-push-reminders';

  if existing_job_id is not null then
    perform cron.unschedule(existing_job_id);
  end if;

  perform cron.schedule(
    'libertad-push-reminders',
    '*/5 * * * *',
    $cron$
      select net.http_post(
        url := (
          select decrypted_secret
          from vault.decrypted_secrets
          where name = 'project_url'
        ) || '/functions/v1/send-push-reminders',
        headers := jsonb_build_object(
          'Content-Type', 'application/json',
          'apikey', (
            select decrypted_secret
            from vault.decrypted_secrets
            where name = 'publishable_key'
          ),
          'x-cron-secret', (
            select decrypted_secret
            from vault.decrypted_secrets
            where name = 'push_cron_secret'
          )
        ),
        body := '{"mode":"scheduled"}'::jsonb
      );
    $cron$
  );
end;
$$;
