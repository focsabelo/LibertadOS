create table public.annual_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  goal_key text not null check (char_length(goal_key) between 1 and 80),
  year integer not null check (year between 2000 and 2100),
  title text not null check (char_length(btrim(title)) between 1 and 500),
  deadline_label text not null default '' check (char_length(deadline_label) <= 120),
  due_date date,
  status text not null check (status in ('in_progress', 'completed')),
  progress_current numeric,
  progress_target numeric,
  progress_unit text check (progress_unit is null or char_length(progress_unit) <= 20),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, year, goal_key),
  check (
    (progress_current is null and progress_target is null)
    or (
      progress_current is not null
      and progress_target is not null
      and progress_target > 0
      and progress_current >= 0
      and progress_current <= progress_target
    )
  )
);

create index annual_goals_user_year_order_idx
on public.annual_goals(user_id, year, sort_order);

create trigger annual_goals_set_updated_at
before update on public.annual_goals
for each row execute function public.set_updated_at();

alter table public.annual_goals enable row level security;

create policy "Users can read own annual goals"
on public.annual_goals for select
using (auth.uid() = user_id);

create policy "Users can insert own annual goals"
on public.annual_goals for insert
with check (auth.uid() = user_id);

create policy "Users can update own annual goals"
on public.annual_goals for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own annual goals"
on public.annual_goals for delete
using (auth.uid() = user_id);

grant select, insert, update, delete on public.annual_goals to authenticated;
