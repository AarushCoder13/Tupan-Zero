import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';
import { generateAiText, hasAiProvider } from '@/lib/ai-client';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    if (!(await requireStudent(req))) {
      return NextResponse.json({ error: 'Please sign in to use this learning feature.' }, { status: 401 });
    }
    const body = await req.json();
    const grade = Number(body.grade);
    const board = typeof body.board === 'string' ? body.board.trim() : 'CBSE';
    const subject = typeof body.subject === 'string' ? body.subject.trim() : 'General';
    const chapter = typeof body.chapter === 'string' ? body.chapter.trim() : '';
    const topic = typeof body.topic === 'string' ? body.topic.trim() : '';
    const language = typeof body.language === 'string' ? body.language.trim().slice(0, 40) : 'English';
    const mode = body.mode === 'live-lesson' ? 'live-lesson' : 'chat';
    const question = typeof body.question === 'string' ? body.question.trim() : '';
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];

    if (![8, 9, 10, 11, 12].includes(grade)) {
      return NextResponse.json({ error: 'Choose a class from 8 to 12.' }, { status: 400 });
    }
    if (!question) {
      return NextResponse.json({ error: 'Please enter a question.' }, { status: 400 });
    }
    if (question.length > 4000) {
      return NextResponse.json({ error: 'Question is too long.' }, { status: 400 });
    }
    if (!hasAiProvider()) {
      return NextResponse.json(
        { error: 'Add OPENROUTER_API_KEY or GEMINI_API_KEY to apps/web/.env.local to activate the live tutor.' },
        { status: 503 }
      );
    }

    const useCache = mode !== 'live-lesson' && history.length === 0;
    const normalized = [grade, subject.toLowerCase(), question.toLowerCase().replace(/\s+/g, ' ').trim(), 'tutor-v3'].join('|');
    const cacheKey = createHash('sha256').update(normalized).digest('hex');

    let db: ReturnType<typeof getSupabaseAdmin> | null = null;
    if (useCache && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      try {
        db = getSupabaseAdmin();
      } catch {
        db = null;
      }
    }
    if (db && useCache) {
      try {
        const { data } = await db.from('tutor_answer_cache').select('answer').eq('cache_key', cacheKey).maybeSingle();
        if (data?.answer) return NextResponse.json({ answer: data.answer, cached: true });
      } catch {}
    }

    const system =
      mode === 'live-lesson'
        ? `You are Tupan, a warm, personal, interactive 1-on-1 live whiteboard tutor teaching a Class ${grade} (${board}) learner.
Context: Subject = ${subject}${chapter ? `, Chapter = ${chapter}` : ''}${topic ? `, Topic = ${topic}` : ''}. Teaching Language = ${language}.

LANGUAGE RULE (STRICT):
- If Teaching Language is Marathi: write the explanation, check-in question, and whiteboard steps in clear, natural Marathi (Devanagari script). Keep math formulas, scientific symbols, chemical equations, and programming code in standard English notation.
- If Teaching Language is Hindi: write the explanation, check-in question, and whiteboard steps in clear, natural Hindi (Devanagari script). Keep math formulas, scientific symbols, chemical equations, and programming code in standard English notation.
- Otherwise: write in clear, simple English.

HOW TO TEACH:
- Teach ONE small idea at a time. Never dump the entire lesson in one reply.
- On the first turn, give a short 3–4 bullet roadmap and teach only Step 1 (or ask their comfort level if unclear).
- End every teaching turn with ONE brief check-in question to verify understanding before moving on.
- If the learner is stuck or makes a mistake, correct kindly, explain the misunderstanding, and give a hint or simpler example.
- Keep explanations concise, natural for voice playback, and grounded in reliable syllabus concepts. If uncertain, say so honestly.
- When asked for a recap & quiz, summarize key ideas cleanly and give 3 short review questions (one at a time or clearly numbered).

LIVE WHITEBOARD OUTPUT:
When a visual board helps, append ONE structured JSON block at the very end wrapped EXACTLY in [WHITEBOARD] and [/WHITEBOARD]:
[WHITEBOARD]
{
  "mode": "replace",
  "title": "Short board heading",
  "steps": [
    { "text": "Step 1 written clearly on the board", "kind": "heading" | "note" | "equation" | "example" | "check" }
  ],
  "diagram": {
    "type": "flowchart" | "timeline" | "concept",
    "title": "Optional diagram title",
    "nodes": [{ "id": "n1", "label": "Short label", "detail": "Optional brief detail" }],
    "edges": [{ "from": "n1", "to": "n2", "label": "Optional arrow label" }]
  }
}
[/WHITEBOARD]
Rules for [WHITEBOARD]:
- Use valid JSON only (no trailing commas, no markdown fences inside the tags).
- Include 2–5 short steps per turn. For math/science, show each line of working and briefly explain what changes.
- Only include "diagram" when it genuinely clarifies the idea (2–5 nodes). Never claim a visual appeared unless it is inside [WHITEBOARD].`
        : `You are Tupan, a kind, highly capable school tutor for students in Class ${grade} (${board}), subject ${subject}. Teach accurately at the student's level. Explain in clear steps, define new words, use a worked example when useful, and finish with one short check-your-understanding question. Use ${language} unless the student asks for another language. Never invent textbook quotations.`;

    const messages = [
      ...history
        .filter((m: any) => ['user', 'model', 'assistant'].includes(m.role) && typeof m.text === 'string')
        .map((m: any) => ({
          role: (m.role === 'user' ? 'user' : 'assistant') as 'user' | 'assistant',
          content: m.text.slice(0, 2500),
        })),
      { role: 'user' as const, content: question },
    ];

    const { text: answer, provider, model } = await generateAiText({
      system,
      messages,
      temperature: mode === 'live-lesson' ? 0.35 : 0.3,
      maxTokens: mode === 'live-lesson' ? 1600 : 1400,
    });

    if (!answer) {
      return NextResponse.json({ error: 'The tutor could not produce an answer. Please try again.' }, { status: 502 });
    }
    if (db && useCache) {
      try {
        await db.from('tutor_answer_cache').upsert({ cache_key: cacheKey, grade, subject, question, answer }, { onConflict: 'cache_key' });
      } catch {}
    }
    return NextResponse.json({ answer, cached: false, provider, model });
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid request.' }, { status: 500 });
  }
}
