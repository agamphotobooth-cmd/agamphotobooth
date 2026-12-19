-- AGAM Studio Auth, User-Isolated Profiles, Roles, Events & Photos Schema
-- Run this in your Supabase SQL Editor

-- 1. Profiles table (no client-writable role column)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  studio_name text not null default 'My Wedding Studio',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_studio_name_len check (char_length(btrim(studio_name)) between 1 and 80)
);

alter table public.profiles drop column if exists role;

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_studio_name_len'
  ) then
    alter table public.profiles
      add constraint profiles_studio_name_len
      check (char_length(btrim(studio_name)) between 1 and 80);
  end if;
end $$;

-- 2. Separate server-controlled roles table
create table if not exists public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null default 'studio_owner',
  created_at timestamptz not null default now(),
  constraint user_roles_valid_role check (role in ('studio_owner', 'operator', 'super_admin'))
);

-- 3. Events table (each studio user's separate events + AI Photo Booth Kiosk settings)
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  function_type text not null default 'Reception',
  event_date date not null,
  venue text not null default '',
  slug text not null unique,
  ftp_username text,
  ftp_password text,
  guest_pin text,
  kiosk_pin text not null default '1234',
  print_preset text not null default '4x6_landscape',
  print_width_mm numeric(6,2) not null default 152.40,
  print_height_mm numeric(6,2) not null default 101.60,
  branding_overlay boolean not null default true,
  photo_count integer not null default 0,
  created_at timestamptz not null default now(),
  constraint events_title_len check (char_length(btrim(title)) between 1 and 100),
  constraint events_pin_format check (guest_pin is null or guest_pin ~ '^[0-9]{4}$'),
  constraint events_kiosk_pin_format check (kiosk_pin ~ '^[0-9]{4}$')
);

alter table public.events add column if not exists ftp_username text;
alter table public.events add column if not exists ftp_password text;
alter table public.events add column if not exists kiosk_pin text not null default '1234';
alter table public.events add column if not exists print_preset text not null default '4x6_landscape';
alter table public.events add column if not exists print_width_mm numeric(6,2) not null default 152.40;
alter table public.events add column if not exists print_height_mm numeric(6,2) not null default 101.60;
alter table public.events add column if not exists branding_overlay boolean not null default true;

create index if not exists idx_events_user_id on public.events (user_id, event_date desc);

-- 4. Photos table (3 MB max per photo + AI Booth metadata)
create table if not exists public.photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  public_url text not null,
  is_hidden boolean not null default false,
  file_size integer not null default 0,
  source text not null default 'upload',
  group_type text,
  backdrop_id text,
  consent_accepted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint photos_max_size check (file_size >= 0 and file_size <= 3145728)
);

alter table public.photos add column if not exists source text not null default 'upload';
alter table public.photos add column if not exists group_type text;
alter table public.photos add column if not exists backdrop_id text;
alter table public.photos add column if not exists consent_accepted_at timestamptz;

create index if not exists idx_photos_event_id on public.photos (event_id, created_at desc);

-- 5. Enable Row Level Security
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.events enable row level security;
alter table public.photos enable row level security;

drop policy if exists "Users can update their own profile" on public.profiles;
drop policy if exists "Users can view their own profile" on public.profiles;
drop policy if exists "Users can view their own events" on public.events;
drop policy if exists "Users can view their own photos" on public.photos;
drop policy if exists "Public can view published photos" on public.photos;

create policy "Users can view their own profile"
  on public.profiles for select
  to authenticated
  using (auth.uid() = id);

create policy "Users can view their own events"
  on public.events for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Users can view their own photos"
  on public.photos for select
  to authenticated
  using (auth.uid() = user_id);

create policy "Public can view published photos"
  on public.photos for select
  to anon, authenticated
  using (is_hidden = false);

alter table public.photos replica identity full;

-- Lock down direct client writes; API uses service_role as write boundary
revoke insert, update, delete on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant all on public.profiles to service_role;

revoke all on public.user_roles from anon, authenticated;
grant all on public.user_roles to service_role;

revoke insert, update, delete on public.events from anon, authenticated;
grant select on public.events to authenticated;
grant all on public.events to service_role;

revoke insert, update, delete on public.photos from anon, authenticated;
grant select on public.photos to anon, authenticated;
grant all on public.photos to service_role;

-- Enable Realtime on photos table safely
do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'photos'
  ) then
    alter publication supabase_realtime add table public.photos;
  end if;
end $$;

-- 6. Auto-allocate profile + role when a new auth user is created
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  initial_studio text;
begin
  initial_studio := nullif(btrim(coalesce(new.raw_user_meta_data->>'studio_name', '')), '');
  if initial_studio is null then
    initial_studio := 'My Wedding Studio';
  end if;
  initial_studio := left(initial_studio, 80);

  insert into public.profiles (id, email, studio_name)
  values (new.id, coalesce(new.email, ''), initial_studio)
  on conflict (id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'studio_owner')
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
