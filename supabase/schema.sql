-- DoDot database. Run once in Supabase Dashboard > SQL Editor.

create table public.vaults (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  salt text not null,
  wrapped_key text not null,      -- diary key, encrypted with the diary PIN/password
  recovery_key text not null,     -- diary key, encrypted with the recovery code
  kdf_n integer not null,
  updated_at timestamptz not null default now()
);

create table public.diary_entries (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  entry_date date not null default current_date,
  payload text not null,          -- encrypted on the phone: title, text, mood, photo paths
  created_at timestamptz not null default now()
);

create table public.todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  priority smallint not null default 1 check (priority between 0 and 2),
  done boolean not null default false,
  completed_at timestamptz,
  details text not null default '' check (char_length(details) <= 2000),
  created_at timestamptz not null default now()
);

create index on public.diary_entries (user_id, entry_date desc);
create index on public.todos (user_id, created_at desc);

-- Row Level Security: every user can only see and change their own rows.
alter table public.vaults enable row level security;
alter table public.diary_entries enable row level security;
alter table public.todos enable row level security;

create policy "own vault" on public.vaults for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own entries" on public.diary_entries for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "own todos" on public.todos for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Private bucket for encrypted photos. Each user gets a folder named by their id.
insert into storage.buckets (id, name, public, file_size_limit)
values ('diary', 'diary', false, 5242880);

create policy "own photos" on storage.objects for all to authenticated
  using (bucket_id = 'diary' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'diary' and (storage.foldername(name))[1] = auth.uid()::text);

-- Lets a signed-in user delete their own login. Their vault, entries and todos go with it (cascade).
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;

-- Reminders and routines. Run after schema.sql (or after update-2.sql). Safe to run twice.
alter table public.todos
  add column if not exists due_at timestamptz,
  add column if not exists remind boolean not null default true,
  add column if not exists alarm boolean not null default false,
  add column if not exists routine_id uuid,
  add column if not exists routine_date date,
  add column if not exists hidden boolean not null default false;

create table if not exists public.routines (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  details text not null default '' check (char_length(details) <= 2000),
  priority smallint not null default 1 check (priority between 0 and 2),
  start_minute smallint not null check (start_minute between 0 and 1439),
  end_minute smallint not null check (end_minute between 0 and 1439),
  days smallint[] not null default '{0,1,2,3,4,5,6}',
  remind boolean not null default true,
  alarm boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);
alter table public.routines enable row level security;
drop policy if exists "own routines" on public.routines;
create policy "own routines" on public.routines for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.routines to authenticated;

-- Daily mood. Run after update-3.sql (or after schema.sql). Safe to run twice.
create table if not exists public.moods (
  id uuid primary key,
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  mood_date date not null,
  mood smallint not null check (mood between 0 and 4),
  created_at timestamptz not null default now(),
  unique (user_id, mood_date)
);
alter table public.moods enable row level security;
drop policy if exists "own moods" on public.moods;
create policy "own moods" on public.moods for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
grant select, insert, update, delete on public.moods to authenticated;
