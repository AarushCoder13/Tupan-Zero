import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

interface TtsLanguageOption {
  code: string;
  ttsCode: string;
  name: string;
  native: string;
  flag: string;
}

const SUPPORTED_LANGUAGES: Record<string, TtsLanguageOption> = {
  en: { code: 'en', ttsCode: 'en', name: 'English', native: 'English', flag: '🇬🇧' },
  hi: { code: 'hi', ttsCode: 'hi', name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
  mr: { code: 'mr', ttsCode: 'mr', name: 'Marathi', native: 'मराठी', flag: '🇮🇳' },
  gu: { code: 'gu', ttsCode: 'gu', name: 'Gujarati', native: 'ગુજરાતી', flag: '🇮🇳' },
  bn: { code: 'bn', ttsCode: 'bn', name: 'Bengali', native: 'বাংলা', flag: '🇮🇳' },
  ta: { code: 'ta', ttsCode: 'ta', name: 'Tamil', native: 'தமிழ்', flag: '🇮🇳' },
  te: { code: 'te', ttsCode: 'te', name: 'Telugu', native: 'తెలుగు', flag: '🇮🇳' },
  kn: { code: 'kn', ttsCode: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', flag: '🇮🇳' },
  ml: { code: 'ml', ttsCode: 'ml', name: 'Malayalam', native: 'മലയാളം', flag: '🇮🇳' },
  pa: { code: 'pa', ttsCode: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', flag: '🇮🇳' },
  ur: { code: 'ur', ttsCode: 'ur', name: 'Urdu', native: 'اردو', flag: '🇵🇰' },
  sa: { code: 'sa', ttsCode: 'hi', name: 'Sanskrit', native: 'संस्कृतम्', flag: '🇮🇳' },
  es: { code: 'es', ttsCode: 'es', name: 'Spanish', native: 'Español', flag: '🇪🇸' },
  fr: { code: 'fr', ttsCode: 'fr', name: 'French', native: 'Français', flag: '🇫🇷' },
  de: { code: 'de', ttsCode: 'de', name: 'German', native: 'Deutsch', flag: '🇩🇪' },
};

/**
 * Normalizes input language string into a valid supported TTS language code
 */
function resolveLangCode(input: string): TtsLanguageOption {
  if (!input) return SUPPORTED_LANGUAGES.en;
  const lower = input.trim().toLowerCase();

  // Direct match on code
  if (SUPPORTED_LANGUAGES[lower]) {
    return SUPPORTED_LANGUAGES[lower];
  }

  // Name match
  for (const key of Object.keys(SUPPORTED_LANGUAGES)) {
    const item = SUPPORTED_LANGUAGES[key];
    if (
      item.name.toLowerCase() === lower ||
      item.native.toLowerCase() === lower ||
      lower.startsWith(item.code)
    ) {
      return item;
    }
  }

  return SUPPORTED_LANGUAGES.en;
}

/**
 * Translates text into target language if it is not already in target script
 */
async function translateTextIfNeeded(text: string, targetLang: string): Promise<string> {
  if (targetLang === 'en' || !text.trim()) return text;

  // Check if text already contains native script matching target language
  const hasDevanagari = /[\u0900-\u097F]/.test(text);
  if ((targetLang === 'hi' || targetLang === 'mr' || targetLang === 'sa') && hasDevanagari) {
    return text;
  }
  const hasTamil = /[\u0B80-\u0BFF]/.test(text);
  if (targetLang === 'ta' && hasTamil) return text;
  const hasTelugu = /[\u0C00-\u0C7F]/.test(text);
  if (targetLang === 'te' && hasTelugu) return text;
  const hasGujarati = /[\u0A80-\u0AFF]/.test(text);
  if (targetLang === 'gu' && hasGujarati) return text;
  const hasBengali = /[\u0980-\u09FF]/.test(text);
  if (targetLang === 'bn' && hasBengali) return text;
  const hasKannada = /[\u0C80-\u0CFF]/.test(text);
  if (targetLang === 'kn' && hasKannada) return text;
  const hasMalayalam = /[\u0D00-\u0D7F]/.test(text);
  if (targetLang === 'ml' && hasMalayalam) return text;
  const hasGurmukhi = /[\u0A00-\u0A7F]/.test(text);
  if (targetLang === 'pa' && hasGurmukhi) return text;
  const hasArabic = /[\u0600-\u06FF]/.test(text);
  if (targetLang === 'ur' && hasArabic) return text;

  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(
      targetLang
    )}&dt=t&q=${encodeURIComponent(text)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      },
    });
    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data) && Array.isArray(data[0])) {
        const translated = data[0].map((item: any) => item[0]).join('');
        if (translated && translated.trim()) {
          return translated;
        }
      }
    }
  } catch (err) {
    console.error('TTS translation error:', err);
  }
  return text;
}

/**
 * Split text into small chunks (< 180 characters) respecting sentence and phrase boundaries,
 * which is optimal for audio streaming and Google Translate TTS chunk size.
 */
function splitTextIntoChunks(text: string, maxLen = 170): string[] {
  const cleanText = text.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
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
    const rawText = searchParams.get('text') || '';
    const langParam = searchParams.get('lang') || 'en';

    if (!rawText.trim()) {
      return new NextResponse('Missing text parameter', { status: 400 });
    }

    const langInfo = resolveLangCode(langParam);

    // Dynamically translate narration if target language is not English
    const finalText = await translateTextIfNeeded(rawText, langInfo.code);

    const chunks = splitTextIntoChunks(finalText, 160);
    if (chunks.length === 0) {
      return new NextResponse('Empty text after processing', { status: 400 });
    }

    // Fetch chunks sequentially to guarantee correct playback order
    const audioBuffers: Buffer[] = [];
    for (const chunk of chunks) {
      try {
        const buf = await fetchTtsChunk(chunk, langInfo.ttsCode);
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
        'Cache-Control': 'public, max-age=604800, immutable',
        'X-Tts-Language': langInfo.code,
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
    const rawText = body.text || '';
    const langParam = body.lang || 'en';

    if (!rawText.trim()) {
      return NextResponse.json({ error: 'Missing text in body' }, { status: 400 });
    }

    const langInfo = resolveLangCode(langParam);
    const finalText = await translateTextIfNeeded(rawText, langInfo.code);

    const chunks = splitTextIntoChunks(finalText, 160);
    const audioBuffers: Buffer[] = [];
    for (const chunk of chunks) {
      try {
        const buf = await fetchTtsChunk(chunk, langInfo.ttsCode);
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
        'X-Tts-Language': langInfo.code,
      },
    });
  } catch (error: any) {
    console.error('TTS API POST Error:', error);
    return NextResponse.json({ error: error?.message || 'Internal TTS Error' }, { status: 500 });
  }
}
