create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  email text not null unique,
  role text not null default 'user' check (role in ('admin', 'user')),
  created_at timestamptz not null default now()
);

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 3 and 100),
  description text not null default '',
  type text not null,
  location text not null,
  capacity integer not null default 1,
  status text not null default 'available' check (status in ('available', 'unavailable')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.reservations (
  id uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  reservation_date date not null,
  start_time time not null,
  end_time time not null,
  reason text not null default '',
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_time > start_time)
);

create index if not exists reservations_resource_idx on public.reservations(resource_id);
create index if not exists reservations_user_idx on public.reservations(user_id);
create index if not exists reservations_date_idx on public.reservations(reservation_date);

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, role)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)),
    new.email,
    'user'
  )
  on conflict (id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;

create trigger on_auth_user_created
after insert on auth.users
for each row
execute function public.handle_new_user();

insert into public.profiles (id, name, email, role)
select
  id,
  coalesce(raw_user_meta_data ->> 'name', split_part(email, '@', 1)),
  email,
  'user'
from auth.users
on conflict (id) do nothing;

alter table public.profiles enable row level security;
alter table public.resources enable row level security;
alter table public.reservations enable row level security;

drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles
for select to authenticated using (true);

drop policy if exists resources_select on public.resources;
create policy resources_select on public.resources
for select to authenticated using (true);

drop policy if exists reservations_select on public.reservations;
create policy reservations_select on public.reservations
for select to authenticated using (true);