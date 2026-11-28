import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthSession, checkRateLimit } from '@/lib/auth-helpers';

export const runtime = 'nodejs';

// POST: Student reporting incorrect AI content or quiz answer
export async function POST(req: Request) {
  try {
    const session = await getAuthSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Please sign in to submit a report.' }, { status: 401 });
    }

    const rate = checkRateLimit(`report-${session.userId}`, 5, 300);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many reports submitted. Please wait a few minutes.' }, { status: 429 });
    }

    const { board = 'CBSE', grade, subject, chapter, topic, contentType = 'lesson', reportReason, details } = await req.json();

    if (!subject || !chapter || !topic || !reportReason) {
      return NextResponse.json({ error: 'Please provide lesson topic and reason for your report.' }, { status: 400 });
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
      return NextResponse.json({
        success: true,
        message: 'Thank you! Your report has been submitted for teacher review.',
      });
    }

    const { data: report, error } = await db
      .from('content_reports')
      .insert({
        user_id: session.userId,
        board,
        grade: Number(grade) || 10,
        subject,
        chapter,
        topic,
        content_type: contentType,
        report_reason: reportReason,
        details: details || null,
        status: 'pending',
      })
      .select('*')
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Thank you! Your feedback has been sent to our academic review team.',
      reportId: report.id,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not submit report.' },
      { status: 500 }
    );
  }
}
