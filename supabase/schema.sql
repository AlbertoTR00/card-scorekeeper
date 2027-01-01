create table if not exists public.player_profiles (
  id uuid primary key,
  name text not null check (length(trim(name)) between 1 and 80),
  name_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.games (
  id uuid primary key,
  game_data jsonb not null check (
    jsonb_typeof(game_data) = 'object'
    and game_data->>'id' = id::text
  ),
  updated_at timestamptz not null default now()
);

alter table public.player_profiles enable row level security;
alter table public.games enable row level security;

drop policy if exists "Anyone can read player profiles" on public.player_profiles;
create policy "Anyone can read player profiles"
  on public.player_profiles for select using (true);

drop policy if exists "Signed-in users can create player profiles" on public.player_profiles;
create policy "Signed-in users can create player profiles"
  on public.player_profiles for insert to authenticated
  with check (auth.uid() is not null);

drop policy if exists "Anyone can read games" on public.games;
create policy "Anyone can read games"
  on public.games for select using (true);

drop policy if exists "Signed-in users can create games" on public.games;
create policy "Signed-in users can create games"
  on public.games for insert to authenticated
  with check (auth.uid() is not null);

drop policy if exists "Signed-in users can update any game" on public.games;
create policy "Signed-in users can update any game"
  on public.games for update to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

grant select on public.player_profiles to anon, authenticated;
grant insert on public.player_profiles to authenticated;
grant select on public.games to anon, authenticated;
grant insert, update on public.games to authenticated;
