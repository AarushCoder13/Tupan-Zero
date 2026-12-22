import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';
import { generateAiText, hasAiProvider, extractJson } from '@/lib/ai-client';
export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    if (!(await requireStudent(req))) return NextResponse.json({ error: 'Please sign in to use this learning feature.' }, { status: 401 });
    const body = await req.json();
    const grade = Number(body.grade);
    const subject = typeof body.subject === 'string' ? body.subject.trim() : '';
    const chapter = typeof body.chapter === 'string' ? body.chapter.trim() : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const language = typeof body.language === 'string' ? body.language.trim().slice(0, 30) : 'English';
    if (![8, 9, 10, 11, 12].includes(grade) || !subject || !chapter || !topic) {
      return NextResponse.json({ error: 'Provide class (8–12), subject, chapter and topic.' }, { status: 400 });
    }
    if ([subject, chapter, topic].some(v => v.length > 120)) return NextResponse.json({ error: 'Lesson fields must be under 120 characters.' }, { status: 400 });
    const version = 'lesson-v2';
    const normalized = [grade, subject.toLowerCase(), chapter.toLowerCase(), topic.toLowerCase(), language.toLowerCase(), version].join('|');
    const cacheKey = createHash('sha256').update(normalized).digest('hex');
    let db: ReturnType<typeof getSupabaseAdmin> | null = null;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try { db = getSupabaseAdmin(); } catch { db = null; }
    }
    const aiConfigured = hasAiProvider();
    let useCache = Boolean(db);
    if (db) {
      try {
        const { data: cached, error } = await db.from('cached_lessons').select('*').eq('cache_key', cacheKey).maybeSingle();
        if (!error && cached) return NextResponse.json({ cached: true, lesson: cached });
        if (error) useCache = false;
      } catch {
        useCache = false;
      }
      if (!aiConfigured) return NextResponse.json({ error: 'Add OPENROUTER_API_KEY or GEMINI_API_KEY to apps/web/.env.local to generate lessons.' }, { status: 503 });
      if (useCache) {
        try {
          await db.from('generation_jobs').delete().eq('cache_key', cacheKey).in('status', ['failed', 'complete']);
          await db.from('generation_jobs').delete().eq('cache_key', cacheKey).eq('status', 'generating').lt('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());
          const { error: lockError } = await db.from('generation_jobs').insert({ cache_key: cacheKey, status: 'generating' });
          if (lockError) {
            const { data: existing } = await db.from('cached_lessons').select('*').eq('cache_key', cacheKey).maybeSingle();
            if (existing) return NextResponse.json({ cached: true, lesson: existing });
          }
        } catch {
          useCache = false;
        }
      }
    }
    if (!aiConfigured) return NextResponse.json({ error: 'Add OPENROUTER_API_KEY or GEMINI_API_KEY to apps/web/.env.local to generate lessons.' }, { status: 503 });
    try {
      const prompt = `Create an original, accurate and engaging school lesson for Class ${grade}, subject ${subject}, chapter ${chapter}, topic ${topic}, language ${language}. Return valid JSON only with: title (string), learning_objectives (array of 3 strings), explanation (string with clear sections), worked_example (string), diagram_description (string describing a diagram), diagram (object with nodes array of 3-5 {id,label,detail} and edges array of {from,to,label}), key_points (array of 4-6 strings), quiz (array of 4 objects with question, options (array of 4 strings), answer (string that exactly matches one of the options), explanation (string)). Make it age-appropriate and syllabus-aligned. Do not copy proprietary course material. Avoid markdown fences.`;
      const { text: raw, provider, model } = await generateAiText({
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.25,
        maxTokens: 3500,
        jsonMode: true,
      });
      const lesson = JSON.parse(extractJson(raw || '{}'));
      if (db && useCache) {
        try {
          const { data: saved, error } = await db.from('cached_lessons').upsert({ cache_key: cacheKey, grade, subject, chapter, topic, language, prompt_version: version, lesson }, { onConflict: 'cache_key' }).select('*').single();
          if (!error && saved) {
            await db.from('generation_jobs').update({ status: 'complete' }).eq('cache_key', cacheKey);
            return NextResponse.json({ cached: false, lesson: saved, cacheEnabled: true, provider, model });
          }
        } catch {}
      }
      return NextResponse.json({ cached: false, lesson: { grade, subject, chapter, topic, language, lesson }, cacheEnabled: false, provider, model });
    } catch (error) {
      if (db && useCache) {
        try { await db.from('generation_jobs').update({ status: 'failed' }).eq('cache_key', cacheKey); } catch {}
      }
      throw error;
    }
  } catch (error: any) {
    const message =
      error instanceof Error
        ? error.message
        : typeof error?.message === 'string'
          ? error.message
          : 'Could not generate lesson.';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
