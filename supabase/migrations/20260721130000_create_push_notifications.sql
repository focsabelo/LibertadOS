create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;
create extension if not exists supabase_vault with schema vault;

alter table public.fixed_monthly_expenses
add column if not exists due_day smallint;

alter table public.fixed_monthly_expenses
drop constraint if exists fixed_monthly_expenses_due_day_check;

alter table public.fixed_monthly_expenses
add constraint fixed_monthly_expenses_due_day_check
check (due_day between 1 and 31);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null,
  p256dh text not null,
  auth text not null,
  user_agent text not null default '',
  device_label text not null default '',
  is_active boolean not null default true,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, endpoint)
);

create table public.notification_preferences (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  enabled boolean not null default false,
  timezone text not null default 'America/Montevideo',
  notification_hour smallint not null default 12 check (notification_hour between 0 and 23),
  uncategorized_movements_enabled boolean not null default true,
  fixed_expense_due_enabled boolean not null default true,
  investment_contribution_enabled boolean not null default true,
  savings_goals_enabled boolean not null default true,
  stale_data_enabled boolean not null default true,
  portfolio_review_enabled boolean not null default true,
  contribution_day smallint not null default 10 check (contribution_day between 1 and 31),
  savings_day smallint not null default 15 check (savings_day between 1 and 31),
  stale_after_days smallint not null default 30 check (stale_after_days between 1 and 365),
  portfolio_frequency_months smallint not null default 3 check (portfolio_frequency_months in (1, 3, 6, 12)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notification_resolutions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  reminder_type text not null check (
    reminder_type in (
      'uncategorized_movement',
      'fixed_expense_due',
      'investment_contribution',
      'savings_goal',
      'stale_data',
      'portfolio_review'
    )
  ),
  entity_key text not null,
  period_key text not null,
  resolved_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, reminder_type, entity_key, period_key)
);

create table public.notification_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subscription_id uuid not null references public.push_subscriptions(id) on delete cascade,
  reminder_key text not null,
  delivery_date date not null,
  status text not null default 'sending' check (status in ('sending', 'sent', 'failed')),
  attempted_at timestamptz not null default now(),
  delivered_at timestamptz,
  http_status integer,
  error_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (subscription_id, reminder_key, delivery_date)
);

create index push_subscriptions_user_active_idx
on public.push_subscriptions(user_id, is_active);

create index notification_deliveries_recent_success_idx
on public.notification_deliveries(subscription_id, reminder_key, delivered_at desc)
where status = 'sent';

create index notification_resolutions_user_type_idx
on public.notification_resolutions(user_id, reminder_type, entity_key);

create trigger push_subscriptions_set_updated_at
before update on public.push_subscriptions
for each row execute function public.set_updated_at();

create trigger notification_preferences_set_updated_at
before update on public.notification_preferences
for each row execute function public.set_updated_at();

create trigger notification_resolutions_set_updated_at
before update on public.notification_resolutions
for each row execute function public.set_updated_at();

create trigger notification_deliveries_set_updated_at
before update on public.notification_deliveries
for each row execute function public.set_updated_at();

alter table public.push_subscriptions enable row level security;
alter table public.notification_preferences enable row level security;
alter table public.notification_resolutions enable row level security;
alter table public.notification_deliveries enable row level security;

create policy "Users can read own push subscriptions"
on public.push_subscriptions for select
using (auth.uid() = user_id);

create policy "Users can insert own push subscriptions"
on public.push_subscriptions for insert
with check (auth.uid() = user_id);

create policy "Users can update own push subscriptions"
on public.push_subscriptions for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own push subscriptions"
on public.push_subscriptions for delete
using (auth.uid() = user_id);

create policy "Users can read own notification preferences"
on public.notification_preferences for select
using (auth.uid() = user_id);

create policy "Users can insert own notification preferences"
on public.notification_preferences for insert
with check (auth.uid() = user_id);

create policy "Users can update own notification preferences"
on public.notification_preferences for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can read own notification resolutions"
on public.notification_resolutions for select
using (auth.uid() = user_id);

create policy "Users can insert own notification resolutions"
on public.notification_resolutions for insert
with check (auth.uid() = user_id);

create policy "Users can update own notification resolutions"
on public.notification_resolutions for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can read own notification deliveries"
on public.notification_deliveries for select
using (auth.uid() = user_id);

grant select, insert, update, delete on public.push_subscriptions to authenticated;
grant select, insert, update on public.notification_preferences to authenticated;
grant select, insert, update on public.notification_resolutions to authenticated;
grant select on public.notification_deliveries to authenticated;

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
    '5 * * * *',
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
