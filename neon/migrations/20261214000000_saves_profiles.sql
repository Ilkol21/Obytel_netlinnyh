-- Збереження прогресу та профілі гравців для Neon (Data API + Neon Auth).
--
-- ПЕРЕД ЗАПУСКОМ: у Neon Console на потрібній гілці увімкніть Data API з опцією «Use Neon Auth».
-- Тоді з'являються роль `authenticated` і функція `auth.user_id()`, на які спирається цей файл.
-- Після виконання натисніть «Refresh schema cache» на сторінці Data API.
--
-- `auth.user_id()` повертає ідентифікатор користувача з JWT Neon Auth як `text`,
-- тому user_id — text (не uuid). Зовнішнього ключа на таблиці Neon Auth немає навмисно.

create table public.profiles (
  id text primary key default (auth.user_id()),
  display_name text,
  settings jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint profiles_settings_is_object check (jsonb_typeof(settings) = 'object')
);

create table public.saves (
  user_id text not null default (auth.user_id()),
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

-- RLS: рядок належить тому, чий id у JWT. Прав для ролі `anonymous` не видаємо.
alter table public.profiles enable row level security;
alter table public.saves enable row level security;

grant select, insert, update, delete on public.profiles to authenticated;
grant select, insert, update, delete on public.saves to authenticated;

create policy "profiles: select own" on public.profiles
  for select to authenticated using (auth.user_id() = id);
create policy "profiles: insert own" on public.profiles
  for insert to authenticated with check (auth.user_id() = id);
create policy "profiles: update own" on public.profiles
  for update to authenticated using (auth.user_id() = id) with check (auth.user_id() = id);
create policy "profiles: delete own" on public.profiles
  for delete to authenticated using (auth.user_id() = id);

create policy "saves: select own" on public.saves
  for select to authenticated using (auth.user_id() = user_id);
create policy "saves: insert own" on public.saves
  for insert to authenticated with check (auth.user_id() = user_id);
create policy "saves: update own" on public.saves
  for update to authenticated using (auth.user_id() = user_id) with check (auth.user_id() = user_id);
create policy "saves: delete own" on public.saves
  for delete to authenticated using (auth.user_id() = user_id);
