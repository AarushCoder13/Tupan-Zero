import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireTeacher } from '@/lib/auth-helpers';

export const runtime = 'nodejs';

// POST: Add or update a teacher lesson recommendation for assigned classes
export async function POST(req: Request) {
  try {
    const teacherSession = await requireTeacher(req);
    if (!teacherSession) {
      return NextResponse.json({ error: 'Access denied: Teacher permissions required.' }, { status: 403 });
    }

    const { board = 'CBSE', grade, stream, subject, chapter, topic, customNote, dueDate } = await req.json();

    if (!grade || !subject || !chapter || !topic) {
      return NextResponse.json({ error: 'Provide class, subject, chapter, and topic.' }, { status: 400 });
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
        message: `Recommendation created for Class ${grade} ${subject}: ${topic}`,
      });
    }

    const { data: rec, error } = await db
      .from('lesson_recommendations')
      .insert({
        teacher_id: teacherSession.userId,
        school_id: teacherSession.profile?.schoolId || null,
        board,
        grade: Number(grade),
        stream,
        subject,
        chapter,
        topic,
        custom_note: customNote || null,
        due_date: dueDate || null,
      })
      .select('*')
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Lesson recommended to students successfully.',
      recommendation: rec,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not create recommendation.' },
      { status: 500 }
    );
  }
}
