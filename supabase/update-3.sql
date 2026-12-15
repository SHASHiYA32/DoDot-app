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
