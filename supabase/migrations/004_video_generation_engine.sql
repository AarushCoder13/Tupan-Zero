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
