-- Migration 003: Course & Learning Management System (Bookmarks, Personal Notes & Progress)
create extension if not exists pgcrypto;

-- Add stream and study duration to learning_progress if not already present
alter table public.learning_progress add column if not exists stream text;
alter table public.learning_progress add column if not exists study_duration_seconds int default 0;

-- Student Bookmarks Table
create table if not exists public.student_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  grade int not null check (grade between 8 and 12),
  stream text,
  subject text not null,
  chapter text not null,
  topic text not null,
  note text,
  created_at timestamptz not null default now(),
  unique(user_id, grade, subject, chapter, topic)
);

-- Student Personal Notes Table
create table if not exists public.student_personal_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  grade int not null check (grade between 8 and 12),
  stream text,
  subject text not null,
  chapter text not null,
  topic text not null,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(user_id, grade, subject, chapter, topic)
);

-- Row Level Security
alter table public.student_bookmarks enable row level security;
alter table public.student_personal_notes enable row level security;

-- Policies for bookmarks
create policy "Students read own bookmarks" on public.student_bookmarks
  for select to authenticated using (auth.uid() = user_id);
create policy "Students create own bookmarks" on public.student_bookmarks
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Students delete own bookmarks" on public.student_bookmarks
  for delete to authenticated using (auth.uid() = user_id);

-- Policies for personal notes
create policy "Students read own notes" on public.student_personal_notes
  for select to authenticated using (auth.uid() = user_id);
create policy "Students create own notes" on public.student_personal_notes
  for insert to authenticated with check (auth.uid() = user_id);
create policy "Students update own notes" on public.student_personal_notes
  for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Students delete own notes" on public.student_personal_notes
  for delete to authenticated using (auth.uid() = user_id);
