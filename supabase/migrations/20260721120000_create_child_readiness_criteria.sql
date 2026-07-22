create table public.child_readiness_criteria (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  criterion_key text not null check (
    char_length(btrim(criterion_key)) between 1 and 80
  ),
  category text not null check (
    category in ('decision', 'finances', 'daily-life', 'health', 'support')
  ),
  title text not null check (
    char_length(btrim(title)) between 1 and 180
  ),
  description text not null default '' check (
    char_length(description) <= 500
  ),
  completed boolean not null default false,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, criterion_key)
);

create index child_readiness_user_order_idx
on public.child_readiness_criteria(user_id, sort_order);

create trigger child_readiness_criteria_set_updated_at
before update on public.child_readiness_criteria
for each row execute function public.set_updated_at();

alter table public.child_readiness_criteria enable row level security;

create policy "Users can read own child readiness criteria"
on public.child_readiness_criteria for select
using (auth.uid() = user_id);

create policy "Users can insert own child readiness criteria"
on public.child_readiness_criteria for insert
with check (auth.uid() = user_id);

create policy "Users can update own child readiness criteria"
on public.child_readiness_criteria for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own child readiness criteria"
on public.child_readiness_criteria for delete
using (auth.uid() = user_id);

grant select, insert, update, delete
on public.child_readiness_criteria to authenticated;
