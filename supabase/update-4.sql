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
