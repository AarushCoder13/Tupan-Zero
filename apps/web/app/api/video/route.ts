import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';
import {
  computeVideoCacheKey,
  getVideoFromMemoryOrDisk,
  saveVideoToMemoryAndDisk,
  DEFAULT_TEACHER,
  VideoLessonPayload,
} from '@/lib/video-generator';

export const runtime = 'nodejs';

// Returns cached educational video if present, or reports availability status
export async function POST(req: Request) {
  try {
    const { grade, stream, subject, chapter, topic, language = 'English', board = 'CBSE' } = await req.json();

    if (!grade || !subject || !chapter || !topic) {
      return NextResponse.json({ error: 'Provide class, subject, chapter and topic.' }, { status: 400 });
    }

    const cacheKey = computeVideoCacheKey({
      board,
      grade: Number(grade),
      stream,
      subject,
      chapter,
      topic,
      language,
    });

    // 1. Instant check in server-side memory & disk cache
    const memoryCached = getVideoFromMemoryOrDisk(cacheKey);
    if (memoryCached) {
      return NextResponse.json({
        status: 'cached_video',
        cached: true,
        videoUrl: memoryCached.videoUrl || null,
        lessonVideo: memoryCached,
        message: 'Loaded cached video from server cache!',
      });
    }

    let db: ReturnType<typeof getSupabaseAdmin> | null = null;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        db = getSupabaseAdmin();
      } catch {
        db = null;
      }
    }

    if (!db) {
      // Local development fallback without Supabase credentials
      return NextResponse.json({
        status: 'video_not_generated',
        cached: false,
        message: 'No video generated yet. Tap Generate AI Video to build interactive video lecture.',
      });
    }

    // 1. Check video_assets table
    let asset: any = null;
    try {
      const { data, error } = await db
        .from('video_assets')
        .select('*')
        .eq('cache_key', cacheKey)
        .maybeSingle();
      if (!error && data) asset = data;
    } catch {}

    if (!asset) {
      try {
        const { data: fallback } = await db
          .from('cached_lessons')
          .select('lesson')
          .eq('cache_key', `vid_${cacheKey}`)
          .maybeSingle();
        if (fallback?.lesson?.videoLesson?.scenes) {
          const vLesson = fallback.lesson.videoLesson;
          const payload: VideoLessonPayload = {
            cacheKey,
            grade: Number(grade),
            stream,
            subject,
            chapter,
            topic,
            language,
            teacher: DEFAULT_TEACHER,
            totalDuration: vLesson.totalDuration || 204,
            scenes: vLesson.scenes,
            isCached: true,
            generatedAt: new Date().toISOString(),
            contentVersion: '2.5',
          };
          saveVideoToMemoryAndDisk(cacheKey, payload);
          return NextResponse.json({
            status: 'ready',
            cached: true,
            videoUrl: null,
            lessonVideo: payload,
            message: 'Found cached video lecture!',
          });
        }
      } catch {}
    }

    if (asset && asset.scenes_data) {
      let signedUrl = null;
      if (asset.asset_path) {
        const { data: signed } = await db.storage
          .from('lesson-assets')
          .createSignedUrl(asset.asset_path, 3600);
        signedUrl = signed?.signedUrl || null;
      }

      // Increment view count
      await db
        .from('video_assets')
        .update({ view_count: (asset.view_count || 0) + 1 })
        .eq('id', asset.id);

      const payload: VideoLessonPayload = {
        cacheKey,
        grade: Number(grade),
        stream,
        subject,
        chapter,
        topic,
        language,
        teacher: DEFAULT_TEACHER,
        totalDuration: asset.duration_seconds || 204,
        scenes: asset.scenes_data,
        assetPath: asset.asset_path,
        videoUrl: signedUrl,
        isCached: true,
        generatedAt: asset.created_at,
        contentVersion: '2.5',
      };

      saveVideoToMemoryAndDisk(cacheKey, payload);

      return NextResponse.json({
        status: 'cached_video',
        cached: true,
        videoUrl: signedUrl,
        lessonVideo: payload,
      });
    }

    // 2. Check fallback legacy cached_lessons
    const legacyKey = [grade, subject, chapter, topic, language]
      .map((v) => String(v ?? '').trim().toLowerCase())
      .join('|');
    const legacyHash = createHash('sha256').update(`${legacyKey}|lesson-v2`).digest('hex');
    const { data: legacy } = await db
      .from('cached_lessons')
      .select('id,asset_path')
      .eq('cache_key', legacyHash)
      .maybeSingle();

    if (legacy?.asset_path) {
      const { data: signed } = await db.storage.from('lesson-assets').createSignedUrl(legacy.asset_path, 3600);
      if (signed?.signedUrl) {
        return NextResponse.json({
          status: 'cached_video',
          cached: true,
          videoUrl: signed.signedUrl,
        });
      }
    }

    // 3. Check if a generation job is currently in progress
    const { data: job } = await db
      .from('video_generation_jobs')
      .select('*')
      .eq('cache_key', cacheKey)
      .in('status', ['queued', 'scripting', 'scenes', 'visuals', 'narrating', 'rendering'])
      .maybeSingle();

    if (job) {
      return NextResponse.json({
        status: 'generating',
        jobId: job.id,
        progress: job.progress_pct,
        step: job.step_description,
        message: `Video is being generated: ${job.step_description} (${job.progress_pct}%)`,
      });
    }

    return NextResponse.json({
      status: 'video_not_generated',
      cached: false,
      message: 'No video cached yet for this topic. Tap Generate AI Lesson Video to build one.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not check lesson video.' },
      { status: 500 }
    );
  }
}
