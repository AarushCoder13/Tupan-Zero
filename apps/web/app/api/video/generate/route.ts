import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';
import {
  computeVideoCacheKey,
  getVideoFromMemoryOrDisk,
  saveVideoToMemoryAndDisk,
  getOrGenerateVideoLesson,
  DEFAULT_TEACHER,
  VideoLessonPayload,
} from '@/lib/video-generator';

export const runtime = 'nodejs';
export const maxDuration = 120;

// Provider adapter & automated AI Teacher video generation workflow
export async function POST(req: Request) {
  try {
    if (!(await requireStudent(req))) {
      return NextResponse.json({ error: 'Please sign in to use this learning feature.' }, { status: 401 });
    }

    const { grade, stream, subject, chapter, topic, language = 'English', board = 'CBSE' } = await req.json();

    if (Number(grade) < 1 || Number(grade) > 12 || !subject || !chapter || !topic) {
      return NextResponse.json({ error: 'Provide valid class (1–12), subject, chapter and topic.' }, { status: 400 });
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

    // 0. Instant check in server-side memory & disk cache
    const memoryCached = getVideoFromMemoryOrDisk(cacheKey);
    if (memoryCached) {
      return NextResponse.json({
        cached: true,
        videoUrl: memoryCached.videoUrl || null,
        lessonVideo: memoryCached,
        message: 'Found cached video lecture! Playing immediately.',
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

    // 1. Check if video already exists in database cache
    if (db) {
      let cachedAsset: any = null;
      try {
        const { data, error } = await db
          .from('video_assets')
          .select('*')
          .eq('cache_key', cacheKey)
          .maybeSingle();
        if (!error && data) cachedAsset = data;
      } catch {}

      if (!cachedAsset) {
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
              cached: true,
              videoUrl: null,
              lessonVideo: payload,
              message: 'Found cached video lecture! Playing immediately.',
            });
          }
        } catch {}
      }

      if (cachedAsset && cachedAsset.scenes_data) {
        let signedUrl = null;
        if (cachedAsset.asset_path) {
          const { data: signed } = await db.storage
            .from('lesson-assets')
            .createSignedUrl(cachedAsset.asset_path, 3600);
          signedUrl = signed?.signedUrl || null;
        }

        const payload: VideoLessonPayload = {
          cacheKey,
          grade: Number(grade),
          stream,
          subject,
          chapter,
          topic,
          language,
          teacher: DEFAULT_TEACHER,
          totalDuration: cachedAsset.duration_seconds || 204,
          scenes: cachedAsset.scenes_data,
          assetPath: cachedAsset.asset_path,
          videoUrl: signedUrl,
          isCached: true,
          generatedAt: cachedAsset.created_at,
          contentVersion: '2.5',
        };

        saveVideoToMemoryAndDisk(cacheKey, payload);

        return NextResponse.json({
          cached: true,
          videoUrl: signedUrl,
          lessonVideo: payload,
          message: 'Found cached video lecture! Playing immediately.',
        });
      }

      // Record job lock to prevent duplicate concurrent runs
      await db.from('video_generation_jobs').delete().eq('cache_key', cacheKey).in('status', ['failed', 'completed']);
      await db.from('video_generation_jobs').insert({
        cache_key: cacheKey,
        grade: Number(grade),
        stream,
        subject,
        chapter,
        topic,
        language,
        status: 'scripting',
        progress_pct: 25,
        step_description: 'Generating structured pedagogical teaching script',
      });
    }

    // 2. Generate video scenes via Tupan Video Generation Engine
    const lessonPayload = await getOrGenerateVideoLesson({
      board,
      grade: Number(grade),
      stream,
      subject,
      chapter,
      topic,
      language,
    });

    // 3. Optional: If an external video rendering service is configured (e.g., FFmpeg/cloud provider)
    const providerUrl = process.env.VIDEO_RENDERER_URL;
    const providerKey = process.env.VIDEO_RENDERER_API_KEY;

    if (providerUrl && providerKey && db) {
      try {
        await db
          .from('video_generation_jobs')
          .update({
            status: 'rendering',
            progress_pct: 75,
            step_description: 'Rendering MP4 stream with cloud video adapter',
          })
          .eq('cache_key', cacheKey);

        const renderResponse = await fetch(providerUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${providerKey}` },
          body: JSON.stringify({
            prompt: `Create an educational animated lesson for Class ${grade}, ${subject}, chapter ${chapter}, topic ${topic} with Professor Tupan in ${language}.`,
            scenes: lessonPayload.scenes,
            brand: 'Tupan Zero',
            aspect_ratio: '16:9',
            language,
          }),
        });

        if (renderResponse.ok) {
          const renderData = await renderResponse.json();
          if (typeof renderData.video_url === 'string' && renderData.video_url.startsWith('https://')) {
            const videoRes = await fetch(renderData.video_url);
            if (videoRes.ok) {
              const bytes = await videoRes.arrayBuffer();
              const path = `lessons/${cacheKey}.mp4`;
              await db.storage.from('lesson-assets').upload(path, bytes, { contentType: 'video/mp4', upsert: true });
              await db.from('video_assets').update({ asset_path: path }).eq('cache_key', cacheKey);
              const { data: signed } = await db.storage.from('lesson-assets').createSignedUrl(path, 3600);
              if (signed?.signedUrl) {
                lessonPayload.assetPath = path;
                lessonPayload.videoUrl = signed.signedUrl;
              }
            }
          }
        }
      } catch (externalErr) {
        console.warn('External video renderer error (falling back to interactive player):', externalErr);
      }
    }

    // 4. Mark job as completed
    if (db) {
      await db
        .from('video_generation_jobs')
        .update({
          status: 'completed',
          progress_pct: 100,
          step_description: 'Video lecture generated and ready',
        })
        .eq('cache_key', cacheKey);
    }

    return NextResponse.json({
      cached: lessonPayload.isCached,
      videoUrl: lessonPayload.videoUrl,
      lessonVideo: lessonPayload,
      message: 'New video lecture generated and saved for all students!',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not generate lesson video.' },
      { status: 500 }
    );
  }
}
