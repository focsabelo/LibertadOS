create table public.life_wheel_areas (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  family_key text not null check (family_key in ('relationships', 'work', 'health')),
  area_key text not null check (area_key in (
    'love', 'friends', 'family',
    'growth', 'purpose', 'money',
    'mind', 'body', 'soul'
  )),
  status text not null check (status in ('attention', 'improving', 'good')),
  vision text not null default '' check (char_length(vision) <= 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, family_key, area_key),
  check (
    (family_key = 'relationships' and area_key in ('love', 'friends', 'family'))
    or (family_key = 'work' and area_key in ('growth', 'purpose', 'money'))
    or (family_key = 'health' and area_key in ('mind', 'body', 'soul'))
  )
);

create table public.life_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  title text not null check (
    char_length(btrim(title)) between 1 and 160
  ),
  family_key text not null check (family_key in ('relationships', 'work', 'health')),
  area_key text check (area_key is null or area_key in (
    'love', 'friends', 'family',
    'growth', 'purpose', 'money',
    'mind', 'body', 'soul'
  )),
  target_date date,
  status text not null default 'pending' check (
    status in ('pending', 'in_progress', 'completed')
  ),
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    area_key is null
    or (family_key = 'relationships' and area_key in ('love', 'friends', 'family'))
    or (family_key = 'work' and area_key in ('growth', 'purpose', 'money'))
    or (family_key = 'health' and area_key in ('mind', 'body', 'soul'))
  )
);

create index life_goals_user_active_idx
on public.life_goals(user_id, archived, created_at desc);

create trigger life_wheel_areas_set_updated_at
before update on public.life_wheel_areas
for each row execute function public.set_updated_at();

create trigger life_goals_set_updated_at
before update on public.life_goals
for each row execute function public.set_updated_at();

alter table public.life_wheel_areas enable row level security;
alter table public.life_goals enable row level security;

create policy "Users can read own life wheel areas"
on public.life_wheel_areas for select
using (auth.uid() = user_id);

create policy "Users can insert own life wheel areas"
on public.life_wheel_areas for insert
with check (auth.uid() = user_id);

create policy "Users can update own life wheel areas"
on public.life_wheel_areas for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own life wheel areas"
on public.life_wheel_areas for delete
using (auth.uid() = user_id);

create policy "Users can read own life goals"
on public.life_goals for select
using (auth.uid() = user_id);

create policy "Users can insert own life goals"
on public.life_goals for insert
with check (auth.uid() = user_id);

create policy "Users can update own life goals"
on public.life_goals for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own life goals"
on public.life_goals for delete
using (auth.uid() = user_id);

grant select, insert, update, delete on public.life_wheel_areas to authenticated;
grant select, insert, update, delete on public.life_goals to authenticated;
