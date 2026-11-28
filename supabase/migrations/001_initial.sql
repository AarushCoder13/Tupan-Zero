create extension if not exists pgcrypto;
create table if not exists public.profiles (
 id uuid primary key references auth.users(id) on delete cascade,
 display_name text,
 grade int check (grade between 8 and 12),
 created_at timestamptz not null default now()
);
create table if not exists public.cached_lessons (
 id uuid primary key default gen_random_uuid(),
 cache_key text not null unique,
 grade int not null check (grade between 8 and 12),
 subject text not null,
 chapter text not null,
 topic text not null,
 language text not null default 'English',
 prompt_version text not null,
 lesson jsonb not null,
 asset_path text,
 created_at timestamptz not null default now()
);
create table if not exists public.generation_jobs (
 id uuid primary key default gen_random_uuid(),
 cache_key text not null unique,
 status text not null check (status in ('generating','complete','failed')),
 created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
alter table public.cached_lessons enable row level security;
alter table public.generation_jobs enable row level security;
create policy "Users read own profile" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "Users update own profile" on public.profiles for update to authenticated using (auth.uid() = id);
-- Cached lessons are served through server routes using the service role key.
-- No client policies are granted on cached_lessons or generation_jobs.
create or replace function public.handle_new_user() returns trigger language plpgsql security definer set search_path=public as $$
begin insert into public.profiles(id,display_name) values(new.id,coalesce(new.raw_user_meta_data->>'name','Student')); return new; end; $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute procedure public.handle_new_user();
