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
