import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';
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
    const apiKey = process.env.GEMINI_API_KEY;
    if (db) {
      const { data: cached, error } = await db.from('cached_lessons').select('*').eq('cache_key', cacheKey).maybeSingle();
      if (error) throw error;
      if (cached) return NextResponse.json({ cached: true, lesson: cached });
      if (!apiKey) return NextResponse.json({ error: 'Add GEMINI_API_KEY to apps/web/.env.local to generate lessons.' }, { status: 503 });
      await db.from('generation_jobs').delete().eq('cache_key', cacheKey).in('status', ['failed', 'complete']);
      await db.from('generation_jobs').delete().eq('cache_key', cacheKey).eq('status', 'generating').lt('created_at', new Date(Date.now() - 10 * 60 * 1000).toISOString());
      const { error: lockError } = await db.from('generation_jobs').insert({ cache_key: cacheKey, status: 'generating' });
      if (lockError) {
        const { data: existing } = await db.from('cached_lessons').select('*').eq('cache_key', cacheKey).maybeSingle();
        if (existing) return NextResponse.json({ cached: true, lesson: existing });
        return NextResponse.json({ status: 'generating', message: 'This exact lesson is already being prepared. Retry in a few seconds.' }, { status: 202 });
      }
    }
    if (!apiKey) return NextResponse.json({ error: 'Add GEMINI_API_KEY to apps/web/.env.local to generate lessons.' }, { status: 503 });
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const prompt = `Create an original, accurate and engaging school lesson for Class ${grade}, subject ${subject}, chapter ${chapter}, topic ${topic}, language ${language}. Return valid JSON only with: title (string), learning_objectives (array of 3 strings), explanation (string with clear sections), worked_example (string), diagram_description (string describing a diagram), diagram (object with nodes array of 3-5 {id,label,detail} and edges array of {from,to,label}), key_points (array of 4-6 strings), quiz (array of 4 objects with question, options (array of 4 strings), answer (string that exactly matches one of the options), explanation (string)). Make it age-appropriate and syllabus-aligned. Do not copy proprietary course material. Avoid markdown fences.`;
      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { responseMimeType: 'application/json', temperature: 0.25, maxOutputTokens: 3500 } }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error?.message || 'Gemini lesson generation failed.');
      const raw = payload.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '{}';
      const lesson = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim());
      if (db) {
        const { data: saved, error } = await db.from('cached_lessons').upsert({ cache_key: cacheKey, grade, subject, chapter, topic, language, prompt_version: version, lesson }, { onConflict: 'cache_key' }).select('*').single();
        if (error) throw error;
        await db.from('generation_jobs').update({ status: 'complete' }).eq('cache_key', cacheKey);
        return NextResponse.json({ cached: false, lesson: saved, cacheEnabled: true });
      }
      return NextResponse.json({ cached: false, lesson: { grade, subject, chapter, topic, language, lesson }, cacheEnabled: false, cacheMessage: 'Configure Supabase to persist and reuse generated lessons.' });
    } catch (error) {
      if (db) await db.from('generation_jobs').update({ status: 'failed' }).eq('cache_key', cacheKey);
      throw error;
    }
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Could not generate lesson.' }, { status: 500 });
  }
}
