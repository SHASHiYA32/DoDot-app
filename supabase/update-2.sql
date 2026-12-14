-- Run this ONLY if you already ran the first version of schema.sql. Safe to run twice.
alter table public.todos add column if not exists details text not null default ''
  check (char_length(details) <= 2000);

-- Lets a signed-in user delete their own login. Their vault, entries and todos go with it (cascade).
create or replace function public.delete_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
