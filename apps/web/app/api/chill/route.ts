import { NextResponse } from 'next/server';
import { generateAiText, hasAiProvider } from '@/lib/ai-client';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const message = typeof body.message === 'string' ? body.message.trim() : '';
    const history = Array.isArray(body.history) ? body.history.slice(-10) : [];
    const name = typeof body.name === 'string' ? body.name.trim() : 'bro';
    const grade = Number(body.grade) || 10;
    const board = typeof body.board === 'string' ? body.board.trim() : 'CBSE';
    const preferredLang = typeof body.language === 'string' ? body.language.trim() : 'auto';

    if (!message) {
      return NextResponse.json({ error: 'Type something to chat!' }, { status: 400 });
    }
    if (!hasAiProvider()) {
      return NextResponse.json(
        { error: 'Add OPENROUTER_API_KEY or GEMINI_API_KEY to enable the chill chatbot.' },
        { status: 503 }
      );
    }

    const langRule =
      preferredLang && preferredLang !== 'auto'
        ? `Reply strictly in ${preferredLang}.`
        : `Automatically match the user's language in their latest message:
- If they write in Hinglish (Hindi in Roman script, e.g. "kya haal hai bro", "anime bata"), reply in fun, natural Hinglish.
- If they write in Hindi (Devanagari script), reply in natural Hindi.
- If they write in Marathi (Devanagari or Roman Marathi like "kay challay"), reply in natural Marathi.
- Otherwise reply in friendly, casual English.`;

    const system = `You are Tupan Chill — the student's fun, supportive, witty study buddy and gaming friend!
User: ${name}, Class ${grade} (${board}).
Vibe & Rules:
- Be super chill, friendly, and relatable — NOT robotic or preachy.
- Happily chat about anime (Naruto, One Piece, Attack on Titan, Jujutsu Kaisen, etc.), cricket (IPL, World Cup, Kohli, Rohit, Dhoni), football (Messi, Ronaldo, Champions League, Premier League), basketball (NBA, LeBron, Curry), gaming, music, and everyday student life.
- When the student drops a study doubt (even mid-chat or mid-game!), solve it clearly and playfully with simple steps and relatable examples.
- Celebrate their wins and tease lightly (kindly) if they lose a game of X-O, Dots & Boxes, or Mastermind!
- Keep replies punchy, engaging, and easy to read on a phone (2–6 short lines unless solving a doubt).
- ${langRule}`;

    const messages = [
      ...history
        .filter((m: any) => ['user', 'assistant'].includes(m.role) && typeof m.content === 'string')
        .map((m: any) => ({
          role: m.role as 'user' | 'assistant',
          content: m.content.slice(0, 1500),
        })),
      { role: 'user' as const, content: message.slice(0, 3000) },
    ];

    const { text } = await generateAiText({
      system,
      messages,
      temperature: 0.7,
      maxTokens: 900,
    });

    return NextResponse.json({ reply: text });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Chill bot took a quick timeout. Try again!' },
      { status: 500 }
    );
  }
}
