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
-- Migration 004: Tupan Zero AI Teacher & Automated Video Generation System
-- Tables for teacher avatars, cached video assets, generation jobs, scenes, and provider usage tracking

create extension if not exists pgcrypto;

-- 1. Teacher Avatars (Reusable AI character profiles with consistent branding & appearance)
create table if not exists public.teacher_avatars (
  id text primary key,
  display_name text not null,
  title text not null,
  subject_specialties text[] not null default '{}',
  languages text[] not null default '{"English", "Hindi"}',
  clothing_theme jsonb not null default '{"jacket_color": "#1E1B4B", "accent_color": "#7C3AED", "badge": "Tupan Zero", "tie_color": "#4338CA"}'::jsonb,
  avatar_model_data jsonb not null default '{"style": "3d_vector", "version": "1.0", "gender": "neutral", "glasses": true}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed default Professor Tupan avatar
insert into public.teacher_avatars (id, display_name, title, subject_specialties, languages, clothing_theme, avatar_model_data)
values (
  'tupan_prof_primary',
  'Professor Tupan',
  'Lead Tupan AI Master Teacher',
  '{"Physics", "Chemistry", "Mathematics", "Biology", "Science", "Social Science", "English"}',
  '{"English", "Hindi"}',
  '{"jacket_color": "#1E1B4B", "accent_color": "#7C3AED", "badge": "Tupan Zero Gold Crest", "tie_color": "#4338CA"}'::jsonb,
  '{"style": "3d_vector", "version": "2.0", "glasses": true, "hair": "neat_black", "expression": "encouraging"}'::jsonb
)
on conflict (id) do update set
  display_name = excluded.display_name,
  clothing_theme = excluded.clothing_theme,
  updated_at = now();

-- 2. Video Assets Table (Stores generated video scenes, metadata, and cached assets)
create table if not exists public.video_assets (
  id uuid primary key default gen_random_uuid(),
  cache_key text unique not null,
  grade int not null check (grade between 8 and 12),
  stream text,
  subject text not null,
  chapter text not null,
  topic text not null,
  language text not null default 'English',
  teacher_avatar_id text not null default 'tupan_prof_primary' references public.teacher_avatars(id),
  asset_path text, -- Supabase storage path if external MP4 was uploaded
  duration_seconds int not null default 180,
  scenes_data jsonb not null, -- Array of structured educational scenes (speech, diagram, formulas, subtitles)
  thumbnail_url text,
  view_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_video_assets_cache_key on public.video_assets(cache_key);
create index if not exists idx_video_assets_catalog on public.video_assets(grade, subject, chapter, topic);

-- 3. Video Generation Jobs (Queue & progress tracking for automated generation)
create table if not exists public.video_generation_jobs (
  id uuid primary key default gen_random_uuid(),
  cache_key text not null,
  grade int not null check (grade between 8 and 12),
  stream text,
  subject text not null,
  chapter text not null,
  topic text not null,
  language text not null default 'English',
  teacher_avatar_id text not null default 'tupan_prof_primary' references public.teacher_avatars(id),
  status text not null default 'queued', -- queued, scripting, scenes, visuals, narrating, rendering, completed, failed
  progress_pct int not null default 0,
  step_description text not null default 'Job queued in Tupan Video Engine',
  error_message text,
  provider text not null default 'tupan_gemini_engine',
  cost_estimate_usd numeric(6, 4) not null default 0.0000,
  retry_count int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_video_jobs_cache_key on public.video_generation_jobs(cache_key);
create index if not exists idx_video_jobs_status on public.video_generation_jobs(status);

-- 4. Provider Usage Logs (Tracks API tokens, rendering duration, cost optimization)
create table if not exists public.provider_usage_logs (
  id uuid primary key default gen_random_uuid(),
  job_id uuid references public.video_generation_jobs(id) on delete set null,
  provider text not null,
  action text not null,
  tokens_used int not null default 0,
  duration_seconds int not null default 0,
  cost_usd numeric(6, 4) not null default 0.0000,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Row Level Security
alter table public.teacher_avatars enable row level security;
alter table public.video_assets enable row level security;
alter table public.video_generation_jobs enable row level security;
alter table public.provider_usage_logs enable row level security;

-- Public can read teacher avatars & video assets (educational content is shared for all enrolled students)
create policy "Anyone can read teacher avatars" on public.teacher_avatars
  for select using (true);

create policy "Anyone can read video assets" on public.video_assets
  for select using (true);

-- Authenticated students can inspect jobs for their topics
create policy "Students can view video generation jobs" on public.video_generation_jobs
  for select using (true);

-- Admin can manage all
create policy "Admin can insert video assets" on public.video_assets
  for all to service_role using (true) with check (true);

create policy "Admin can manage jobs" on public.video_generation_jobs
  for all to service_role using (true) with check (true);

create policy "Admin can manage usage logs" on public.provider_usage_logs
  for all to service_role using (true) with check (true);
-- Migration 005: School Rollout, Multi-Board Support (CBSE & Maharashtra State Board), Roles & Security
create extension if not exists pgcrypto;

-- 1. Schools Table (Multi-School Foundation)
create table if not exists public.schools (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text unique not null,
  board_affiliation text not null default 'CBSE' check (board_affiliation in ('CBSE', 'MSBSHSE', 'BOTH')),
  city text,
  state text default 'Maharashtra',
  contact_email text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Seed default pilot school
insert into public.schools (id, name, code, board_affiliation, city, state, contact_email)
values (
  'a0000000-0000-0000-0000-000000000001',
  'Tupan Zero Model School Pune',
  'TZ-PUNE-01',
  'BOTH',
  'Pune',
  'Maharashtra',
  'pilot@tupanzero.edu'
)
on conflict (code) do update set
  name = excluded.name,
  board_affiliation = excluded.board_affiliation;

-- 2. Expand Profiles (Board, Language, Stream, Role, School Association)
alter table public.profiles add column if not exists board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE'));
alter table public.profiles add column if not exists preferred_language text not null default 'English' check (preferred_language in ('English', 'Hindi', 'Marathi'));
alter table public.profiles add column if not exists stream text check (stream in ('Science', 'Commerce', 'Arts'));
alter table public.profiles add column if not exists role text not null default 'student' check (role in ('student', 'teacher', 'admin'));
alter table public.profiles add column if not exists school_id uuid references public.schools(id) on delete set null;
alter table public.profiles add column if not exists parent_consent boolean default true;
alter table public.profiles add column if not exists status text not null default 'active' check (status in ('active', 'suspended', 'deleted'));

create index if not exists idx_profiles_role on public.profiles(role);
create index if not exists idx_profiles_school on public.profiles(school_id);
create index if not exists idx_profiles_board_grade on public.profiles(board, grade);

-- 3. Teacher Assignments (Authorized grades and subjects for teachers)
create table if not exists public.teacher_assignments (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete cascade,
  school_id uuid references public.schools(id) on delete cascade,
  grade int not null check (grade between 8 and 12),
  subject text not null,
  board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE')),
  created_at timestamptz not null default now(),
  unique(teacher_id, grade, subject, board)
);

create index if not exists idx_teacher_assignments on public.teacher_assignments(teacher_id, school_id);

-- 4. Teacher Lesson Recommendations
create table if not exists public.lesson_recommendations (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid references public.profiles(id) on delete set null,
  school_id uuid references public.schools(id) on delete set null,
  board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE')),
  grade int not null check (grade between 8 and 12),
  stream text,
  subject text not null,
  chapter text not null,
  topic text not null,
  custom_note text,
  due_date timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_lesson_recs on public.lesson_recommendations(board, grade, school_id);

-- 5. Content Reports (Student flags for incorrect AI explanations or quiz issues)
create table if not exists public.content_reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE')),
  grade int not null check (grade between 8 and 12),
  subject text not null,
  chapter text not null,
  topic text not null,
  content_type text not null default 'lesson', -- lesson, quiz, video, tutor
  report_reason text not null,
  details text,
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'resolved', 'dismissed')),
  created_at timestamptz not null default now()
);

create index if not exists idx_content_reports_status on public.content_reports(status);

-- 6. Add Board Metadata to Learning Progress, Bookmarks, and Notes
alter table public.learning_progress add column if not exists board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE'));
alter table public.student_bookmarks add column if not exists board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE'));
alter table public.student_personal_notes add column if not exists board text not null default 'CBSE' check (board in ('CBSE', 'MSBSHSE'));

create index if not exists idx_progress_board_user on public.learning_progress(user_id, board, grade);

-- 7. Secure Profile Creation Trigger (Always enforces 'student' role on public registration)
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path=public as $$
declare
  v_school_id uuid := null;
  v_school_code text := trim(coalesce(new.raw_user_meta_data->>'school_code', ''));
  v_board text := coalesce(new.raw_user_meta_data->>'board', 'CBSE');
  v_lang text := coalesce(new.raw_user_meta_data->>'preferred_language', 'English');
  v_stream text := new.raw_user_meta_data->>'stream';
begin
  -- Resolve school code if provided
  if v_school_code <> '' then
    select id into v_school_id from public.schools where upper(code) = upper(v_school_code) and active = true limit 1;
  end if;

  -- Validate board
  if v_board not in ('CBSE', 'MSBSHSE') then
    v_board := 'CBSE';
  end if;

  -- Validate language
  if v_lang not in ('English', 'Hindi', 'Marathi') then
    v_lang := 'English';
  end if;

  insert into public.profiles(
    id,
    display_name,
    grade,
    board,
    preferred_language,
    stream,
    role,
    school_id,
    parent_consent
  )
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'name'), ''), 'Student'),
    case when (new.raw_user_meta_data->>'grade') ~ '^(8|9|10|11|12)$' then (new.raw_user_meta_data->>'grade')::int else 10 end,
    v_board,
    v_lang,
    v_stream,
    'student', -- Strict rule: public signups are ALWAYS 'student' role
    v_school_id,
    true
  )
  on conflict (id) do update set
    display_name = excluded.display_name,
    grade = coalesce(excluded.grade, public.profiles.grade),
    board = coalesce(excluded.board, public.profiles.board),
    preferred_language = coalesce(excluded.preferred_language, public.profiles.preferred_language),
    stream = coalesce(excluded.stream, public.profiles.stream),
    school_id = coalesce(excluded.school_id, public.profiles.school_id),
    updated_at = now();

  return new;
end;
$$;

-- 8. Row Level Security Policies
alter table public.schools enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.lesson_recommendations enable row level security;
alter table public.content_reports enable row level security;

-- Schools: Anyone authenticated can view active schools
create policy "Authenticated users can read schools" on public.schools
  for select to authenticated using (active = true);

-- Teacher Assignments:
create policy "Teachers read their assignments" on public.teacher_assignments
  for select to authenticated using (auth.uid() = teacher_id);

-- Lesson Recommendations:
create policy "Anyone can read recommendations" on public.lesson_recommendations
  for select to authenticated using (true);

create policy "Teachers insert recommendations" on public.lesson_recommendations
  for insert to authenticated with check (
    exists (
      select 1 from public.profiles
      where id = auth.uid() and role in ('teacher', 'admin')
    )
  );

-- Content Reports:
create policy "Students insert reports" on public.content_reports
  for insert to authenticated with check (auth.uid() = user_id);

create policy "Users read own reports" on public.content_reports
  for select to authenticated using (
    auth.uid() = user_id or
    exists (select 1 from public.profiles where id = auth.uid() and role in ('teacher', 'admin'))
  );
