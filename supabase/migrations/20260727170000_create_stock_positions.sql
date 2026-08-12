create table public.stock_positions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  ticker text not null,
  name text not null,
  asset_type text not null default 'etf'
    check (asset_type in ('etf', 'accion')),
  region text not null default 'otros'
    check (region in ('estados_unidos', 'europa', 'emergentes', 'otros')),
  quantity numeric not null check (quantity > 0),
  average_price numeric not null check (average_price > 0),
  current_price numeric not null check (current_price > 0),
  currency text not null default 'USD' check (currency = 'USD'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, ticker)
);

create index stock_positions_user_id_idx
on public.stock_positions(user_id);

create trigger stock_positions_set_updated_at
before update on public.stock_positions
for each row execute function public.set_updated_at();

alter table public.stock_positions enable row level security;

create policy "Users can read own stock positions"
on public.stock_positions for select
using (auth.uid() = user_id);

create policy "Users can insert own stock positions"
on public.stock_positions for insert
with check (auth.uid() = user_id);

create policy "Users can update own stock positions"
on public.stock_positions for update
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

create policy "Users can delete own stock positions"
on public.stock_positions for delete
using (auth.uid() = user_id);
