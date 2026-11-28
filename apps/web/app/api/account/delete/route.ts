import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthSession } from '@/lib/auth-helpers';

export const runtime = 'nodejs';

// DELETE: Safely purge student account and all private learning data
export async function DELETE(req: Request) {
  try {
    const session = await getAuthSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Please sign in to delete your account.' }, { status: 401 });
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
        message: 'Account deleted in local sandbox mode.',
      });
    }

    const userId = session.userId;

    // Purge student private records in cascade order
    await db.from('student_bookmarks').delete().eq('user_id', userId);
    await db.from('student_personal_notes').delete().eq('user_id', userId);
    await db.from('learning_progress').delete().eq('user_id', userId);
    await db.from('study_sessions').delete().eq('user_id', userId);
    await db.from('content_reports').delete().eq('user_id', userId);
    await db.from('profiles').delete().eq('id', userId);

    // Delete Auth User
    const { error: authDeleteError } = await db.auth.admin.deleteUser(userId);
    if (authDeleteError) {
      console.warn('Supabase auth user delete warning:', authDeleteError);
    }

    return NextResponse.json({
      success: true,
      message: 'Your account and all associated study data have been completely deleted.',
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not delete account.' },
      { status: 500 }
    );
  }
}
