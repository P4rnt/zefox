-- Personal Life OS — profiles + public_feedback migration
-- Run in Supabase Dashboard → SQL Editor for project gbrmeyndliitmxhhqydj (3rd-sem),
-- OR apply via the connector once the project's postgres password issue is fixed
-- (Dashboard → Project Settings → Database → Reset database password).

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  dob date,
  is_minor boolean default false,
  guardian_name text,
  guardian_email text,
  consent_status text default 'self'
    check (consent_status in ('self', 'parental_pending', 'parental_verified')),
  consented_at timestamptz,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;

drop policy if exists "own profile read" on public.profiles;
create policy "own profile read" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "own profile update" on public.profiles;
create policy "own profile update" on public.profiles
  for update using (auth.uid() = id);

create table if not exists public.public_feedback (
  id bigint generated always as identity primary key,
  name text,
  role text,
  text text not null,
  rating int check (rating between 1 and 5),
  approved boolean default false,
  created_at timestamptz default now()
);

alter table public.public_feedback enable row level security;

drop policy if exists "anyone can submit feedback" on public.public_feedback;
create policy "anyone can submit feedback" on public.public_feedback
  for insert with unauthenticated check (approved = false);

drop policy if exists "anyone reads approved feedback" on public.public_feedback;
create policy "anyone reads approved feedback" on public.public_feedback
  for select using (approved = true);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, full_name, dob, is_minor, consent_status, consented_at)
  values (
    new.id,
    new.raw_user_meta_data->>'full_name',
    nullif(new.raw_user_meta_data->>'dob', '')::date,
    coalesce((new.raw_user_meta_data->>'guardian_required')::boolean, false),
    case when coalesce((new.raw_user_meta_data->>'guardian_required')::boolean, false)
         then 'parental_pending' else 'self' end,
    case when coalesce((new.raw_user_meta_data->>'guardian_required')::boolean, false)
         then null else now() end
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
