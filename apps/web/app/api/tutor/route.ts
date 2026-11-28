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
    const subject = typeof body.subject === 'string' ? body.subject.trim() : 'General';
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const history = Array.isArray(body.history) ? body.history.slice(-8) : [];
    if (![8, 9, 10, 11, 12].includes(grade)) return NextResponse.json({ error: 'Choose a class from 8 to 12.' }, { status: 400 });
    if (!question) return NextResponse.json({ error: 'Please enter a question.' }, { status: 400 });
    if (question.length > 4000) return NextResponse.json({ error: 'Question is too long.' }, { status: 400 });
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return NextResponse.json({ error: 'Add GEMINI_API_KEY to apps/web/.env.local to activate the AI tutor.' }, { status: 503 });

    const normalized = [grade, subject.toLowerCase(), question.toLowerCase().replace(/\s+/g, ' ').trim(), 'tutor-v2'].join('|');
    const cacheKey = createHash('sha256').update(normalized).digest('hex');
    let db: ReturnType<typeof getSupabaseAdmin> | null = null;
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try { db = getSupabaseAdmin(); } catch { db = null; }
    }
    if (db) {
      const { data } = await db.from('tutor_answer_cache').select('answer').eq('cache_key', cacheKey).maybeSingle();
      if (data?.answer) return NextResponse.json({ answer: data.answer, cached: true });
    }

    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const system = `You are Tupan, a kind, highly capable school tutor for Indian students in Class ${grade}, subject ${subject}. Teach accurately at the student's level. Explain in clear steps, define new words, use a worked example when useful, and finish with one short check-your-understanding question. Use simple English unless the student asks for another language. Never invent textbook quotations. If the question is ambiguous, ask a clarifying question. Format with short headings and readable paragraphs.`;
    const contents = [
      ...history.filter((m: any) => ['user', 'model'].includes(m.role) && typeof m.text === 'string').map((m: any) => ({ role: m.role, parts: [{ text: m.text.slice(0, 2500) }] })),
      { role: 'user', parts: [{ text: question }] },
    ];
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ systemInstruction: { parts: [{ text: system }] }, contents, generationConfig: { temperature: 0.35, maxOutputTokens: 1400 } }),
    });
    const payload = await response.json();
    if (!response.ok) return NextResponse.json({ error: payload.error?.message || 'Gemini request failed.' }, { status: 502 });
    const answer = payload.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('').trim();
    if (!answer) return NextResponse.json({ error: 'The tutor could not produce an answer. Please try again.' }, { status: 502 });
    if (db) await db.from('tutor_answer_cache').upsert({ cache_key: cacheKey, grade, subject, question, answer }, { onConflict: 'cache_key' });
    return NextResponse.json({ answer, cached: false });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid request.' }, { status: 400 });
  }
}
