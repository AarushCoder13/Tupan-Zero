-- Tupan Zero: authentication profile fields, progress, tutor cache and lesson asset metadata.
create extension if not exists pgcrypto;

alter table public.profiles add column if not exists display_name text;
alter table public.profiles add column if not exists grade int check (grade between 8 and 12);
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

create table if not exists public.tutor_answer_cache (
  cache_key text primary key,
  grade int not null check (grade between 8 and 12),
  subject text not null,
  question text not null,
  answer text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.learning_progress (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  grade int not null check (grade between 8 and 12),
  subject text not null,
  chapter text not null,
  topic text not null,
  status text not null default 'started' check (status in ('started','completed')),
  quiz_score int,
  updated_at timestamptz not null default now(),
  unique(user_id, grade, subject, chapter, topic)
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  grade int not null check (grade between 8 and 12),
  subject text not null,
  question_count int not null default 0,
  created_at timestamptz not null default now()
);

alter table public.tutor_answer_cache enable row level security;
alter table public.learning_progress enable row level security;
alter table public.study_sessions enable row level security;
-- Tutor cache is accessed only by server routes using the service-role key.
create policy "Students read own learning progress" on public.learning_progress
  for select to authenticated using (auth.uid() = user_id);
create policy "Students create own learning progress" on public.learning_progress
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Students update own learning progress" on public.learning_progress
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Students read own study sessions" on public.study_sessions
  for select to authenticated using (auth.uid() = user_id);
create policy "Students create own study sessions" on public.study_sessions
  for insert to authenticated with check (auth.uid() = user_id);

-- Private bucket for generated lesson videos, diagrams, audio and PDFs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lesson-assets', 'lesson-assets', false, 524288000,
  array['video/mp4','video/webm','image/png','image/jpeg','image/svg+xml','audio/mpeg','audio/mp4','application/pdf'])
on conflict (id) do nothing;

-- Students can read only their own uploaded assets if the app later adds private uploads.
-- Generated shared course assets are served by signed URLs from trusted server routes.

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
begin
  insert into public.profiles(id, display_name, grade)
  values (new.id, coalesce(new.raw_user_meta_data->>'name', 'Student'),
    case when (new.raw_user_meta_data->>'grade') ~ '^(8|9|10|11|12)$' then (new.raw_user_meta_data->>'grade')::int else null end)
  on conflict (id) do update set display_name = excluded.display_name, grade = coalesce(excluded.grade, public.profiles.grade);
  return new;
end;
$$;
