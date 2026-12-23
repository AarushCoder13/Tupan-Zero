import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Split text into small chunks (< 180 characters) respecting sentence and phrase boundaries,
 * which is optimal for audio streaming and Google Translate TTS chunk size.
 */
/**
 * Normalize text for natural, human-sounding speech (strip emojis, markdown & noisy symbols).
 */
function sanitizeForSpeech(text: string): string {
  return text
    .replace(/\[WHITEBOARD\][\s\S]*?\[\/WHITEBOARD\]/gi, ' ')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/[*_`#>~|]+/g, ' ')
    .replace(/->|→/g, ' gives ')
    .replace(/\be\.g\.\s*/gi, 'for example, ')
    .replace(/\bi\.e\.\s*/gi, 'that is, ')
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
    .replace(/[\r\n\t]+/g, '. ')
    .replace(/\.{2,}/g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function normalizeLangCode(raw: string | null | undefined): string {
  const low = (raw || 'en').toLowerCase();
  if (low.startsWith('hi')) return 'hi';
  if (low.startsWith('mr')) return 'mr';
  // Use Indian English accent (much warmer & clearer for school learners)
  return 'en-IN';
}

function splitTextIntoChunks(text: string, maxLen = 185): string[] {
  const cleanText = sanitizeForSpeech(text);
  if (!cleanText) return [];

  // Match sentences or clauses
  const sentences = cleanText.match(/[^.!?।;:,]+[.!?।;:,]?/g) || [cleanText];
  const chunks: string[] = [];
  let currentChunk = '';

  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (!trimmed) continue;

    if ((currentChunk + ' ' + trimmed).trim().length <= maxLen) {
      currentChunk = (currentChunk + ' ' + trimmed).trim();
    } else {
      if (currentChunk) {
        chunks.push(currentChunk);
      }
      if (trimmed.length <= maxLen) {
        currentChunk = trimmed;
      } else {
        // Break long sentence by words
        const words = trimmed.split(' ');
        let wordChunk = '';
        for (const word of words) {
          if ((wordChunk + ' ' + word).trim().length <= maxLen) {
            wordChunk = (wordChunk + ' ' + word).trim();
          } else {
            if (wordChunk) chunks.push(wordChunk);
            wordChunk = word;
          }
        }
        currentChunk = wordChunk;
      }
    }
  }

  if (currentChunk) {
    chunks.push(currentChunk);
  }

  return chunks.filter((c) => c.trim().length > 0);
}

/**
 * Fetch a single audio chunk from Google Translate TTS
 */
async function fetchTtsChunk(chunk: string, lang: string): Promise<Buffer> {
  const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
    chunk
  )}&tl=${encodeURIComponent(lang)}&client=tw-ob`;

  const res = await fetch(url, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      Accept: '*/*',
      Referer: 'https://translate.google.com/',
    },
  });

  if (!res.ok) {
    throw new Error(`TTS chunk fetch failed with status ${res.status}`);
  }

  const arrayBuffer = await res.arrayBuffer();
  return Buffer.from(arrayBuffer);
}

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const text = searchParams.get('text') || '';
    const lang = normalizeLangCode(searchParams.get('lang'));

    if (!text.trim()) {
      return new NextResponse('Missing text parameter', { status: 400 });
    }

    const chunks = splitTextIntoChunks(text, 160);
    if (chunks.length === 0) {
      return new NextResponse('Empty text after processing', { status: 400 });
    }

    // Fetch chunks sequentially to guarantee correct playback order
    const audioBuffers: Buffer[] = [];
    for (const chunk of chunks) {
      try {
        const buf = await fetchTtsChunk(chunk, lang);
        audioBuffers.push(buf);
      } catch (err) {
        console.error('Error fetching TTS chunk:', chunk, err);
      }
    }

    if (audioBuffers.length === 0) {
      return new NextResponse('Failed to generate audio stream', { status: 502 });
    }

    // Concatenate all MP3 buffers into a single continuous MP3 stream
    const combinedBuffer = Buffer.concat(audioBuffers);

    return new NextResponse(combinedBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': combinedBuffer.length.toString(),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=604800, immutable', // Cache for 7 days
      },
    });
  } catch (error: any) {
    console.error('TTS API Error:', error);
    return new NextResponse(error?.message || 'Internal TTS Error', { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const text = body.text || '';
    const lang = normalizeLangCode(body.lang);

    if (!text.trim()) {
      return NextResponse.json({ error: 'Missing text in body' }, { status: 400 });
    }

    const chunks = splitTextIntoChunks(text, 160);
    const audioBuffers: Buffer[] = [];
    for (const chunk of chunks) {
      try {
        const buf = await fetchTtsChunk(chunk, lang);
        audioBuffers.push(buf);
      } catch (err) {
        console.error('Error fetching TTS chunk:', chunk, err);
      }
    }

    if (audioBuffers.length === 0) {
      return NextResponse.json({ error: 'Failed to generate audio' }, { status: 502 });
    }

    const combinedBuffer = Buffer.concat(audioBuffers);

    return new NextResponse(combinedBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': combinedBuffer.length.toString(),
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'public, max-age=604800, immutable',
      },
    });
  } catch (error: any) {
    console.error('TTS API POST Error:', error);
    return NextResponse.json({ error: error?.message || 'Internal TTS Error' }, { status: 500 });
  }
}
