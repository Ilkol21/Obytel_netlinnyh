-- Збереження прогресу та профілі гравців. Кожен користувач бачить лише своє (RLS).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint profiles_settings_is_object check (jsonb_typeof(settings) = 'object')
);

create table public.saves (
  user_id uuid not null references auth.users (id) on delete cascade,
  story_id text not null,
  state jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, story_id),
  constraint saves_story_id_len check (char_length(story_id) between 1 and 64),
  constraint saves_state_is_object check (jsonb_typeof(state) = 'object'),
  constraint saves_state_size check (pg_column_size(state) < 262144)
);

-- Час зміни ставить сервер, а не клієнт.
create function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger profiles_set_updated_at
  before insert or update on public.profiles
  for each row execute function public.set_updated_at();

create trigger saves_set_updated_at
  before insert or update on public.saves
  for each row execute function public.set_updated_at();

-- Профіль створюється автоматично при реєстрації.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- RLS: анонімний доступ закрито, автентифікований бачить лише свої рядки.
alter table public.profiles enable row level security;
alter table public.saves enable row level security;

revoke all on public.profiles from anon;
revoke all on public.saves from anon;
grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.saves to authenticated;

create policy "profiles: select own" on public.profiles
  for select to authenticated using (auth.uid() = id);
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (auth.uid() = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated using (auth.uid() = id) with check (auth.uid() = id);
create policy "profiles: delete own" on public.profiles
  for delete to authenticated using (auth.uid() = id);

create policy "saves: select own" on public.saves
  for select to authenticated using (auth.uid() = user_id);
create policy "saves: insert own" on public.saves
  for insert to authenticated with check (auth.uid() = user_id);
create policy "saves: update own" on public.saves
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "saves: delete own" on public.saves
  for delete to authenticated using (auth.uid() = user_id);
