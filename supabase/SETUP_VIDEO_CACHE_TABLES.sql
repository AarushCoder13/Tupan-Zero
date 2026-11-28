-- ==============================================================================
-- TUPAN ZERO: GLOBAL VIDEO LECTURE CACHE & PERMISSIONS
-- Run this in Supabase SQL Editor:
-- https://supabase.com/dashboard/project/qtsshxgtddcuhlbkszmk/sql/new
-- ==============================================================================

-- 1. Ensure pgcrypto extension
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 2. Teacher Avatars (Default Professor Tupan)
CREATE TABLE IF NOT EXISTS public.teacher_avatars (
  id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  role_title TEXT NOT NULL,
  avatar_color TEXT NOT NULL,
  voice_id TEXT NOT NULL,
  system_instructions TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.teacher_avatars (id, display_name, role_title, avatar_color, voice_id)
VALUES ('tupan_prof_primary', 'Professor Tupan', 'Senior STEM Faculty', '#6366F1', 'indian_accent_male')
ON CONFLICT (id) DO NOTHING;

-- 3. Video Assets Table (Stores shared AI teacher video scenes and metadata)
CREATE TABLE IF NOT EXISTS public.video_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key TEXT UNIQUE NOT NULL,
  grade INT NOT NULL,
  stream TEXT,
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  topic TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'English',
  teacher_avatar_id TEXT NOT NULL DEFAULT 'tupan_prof_primary',
  asset_path TEXT,
  duration_seconds INT NOT NULL DEFAULT 180,
  scenes_data JSONB NOT NULL,
  thumbnail_url TEXT,
  view_count INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_video_assets_cache_key ON public.video_assets(cache_key);
CREATE INDEX IF NOT EXISTS idx_video_assets_catalog ON public.video_assets(grade, subject, chapter, topic);

-- 4. Cached Lessons Table (Fallback table for full curriculum and video structures)
CREATE TABLE IF NOT EXISTS public.cached_lessons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key TEXT NOT NULL UNIQUE,
  grade INT NOT NULL CHECK (grade BETWEEN 8 AND 12),
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  topic TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'English',
  prompt_version TEXT NOT NULL DEFAULT '2.5',
  lesson JSONB NOT NULL,
  asset_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cached_lessons_key ON public.cached_lessons(cache_key);

-- 5. Video Generation Jobs & Analytics Logs
CREATE TABLE IF NOT EXISTS public.video_generation_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cache_key TEXT NOT NULL,
  grade INT NOT NULL CHECK (grade BETWEEN 8 AND 12),
  stream TEXT,
  subject TEXT NOT NULL,
  chapter TEXT NOT NULL,
  topic TEXT NOT NULL,
  language TEXT NOT NULL DEFAULT 'English',
  teacher_avatar_id TEXT NOT NULL DEFAULT 'tupan_prof_primary',
  status TEXT NOT NULL DEFAULT 'completed',
  progress_pct INT NOT NULL DEFAULT 100,
  step_description TEXT NOT NULL DEFAULT 'Ready',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.provider_usage_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id UUID,
  provider TEXT NOT NULL,
  action TEXT NOT NULL,
  tokens_used INT NOT NULL DEFAULT 0,
  duration_seconds INT NOT NULL DEFAULT 0,
  cost_usd NUMERIC(6, 4) NOT NULL DEFAULT 0.0000,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 6. GRANT FULL PERMISSIONS TO ALL ROLES (Fixes 'permission denied' 42501)
GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO postgres, anon, authenticated, service_role;
GRANT ALL ON ALL ROUTINES IN SCHEMA public TO postgres, anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO postgres, anon, authenticated, service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON ROUTINES TO postgres, anon, authenticated, service_role;

-- 7. Configure Row Level Security (RLS)
ALTER TABLE public.video_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cached_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teacher_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.video_generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.provider_usage_logs ENABLE ROW LEVEL SECURITY;

-- Educational video lectures are shared globally across all enrolled students
DROP POLICY IF EXISTS "Public can read video assets" ON public.video_assets;
CREATE POLICY "Public can read video assets" ON public.video_assets FOR SELECT USING (true);

DROP POLICY IF EXISTS "Service role full access video assets" ON public.video_assets;
CREATE POLICY "Service role full access video assets" ON public.video_assets FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read cached lessons" ON public.cached_lessons;
CREATE POLICY "Public can read cached lessons" ON public.cached_lessons FOR SELECT USING (true);

DROP POLICY IF EXISTS "Service role full access cached lessons" ON public.cached_lessons;
CREATE POLICY "Service role full access cached lessons" ON public.cached_lessons FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read teacher avatars" ON public.teacher_avatars;
CREATE POLICY "Public can read teacher avatars" ON public.teacher_avatars FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can read video jobs" ON public.video_generation_jobs;
CREATE POLICY "Public can read video jobs" ON public.video_generation_jobs FOR SELECT USING (true);

DROP POLICY IF EXISTS "Service role full access jobs" ON public.video_generation_jobs;
CREATE POLICY "Service role full access jobs" ON public.video_generation_jobs FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Service role full access usage logs" ON public.provider_usage_logs;
CREATE POLICY "Service role full access usage logs" ON public.provider_usage_logs FOR ALL TO service_role USING (true) WITH CHECK (true);
