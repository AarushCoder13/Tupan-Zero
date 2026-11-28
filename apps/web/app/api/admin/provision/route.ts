import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireAdmin } from '@/lib/auth-helpers';

export const runtime = 'nodejs';

// POST: Secure role assignment & teacher provisioning (Owner/Admin only)
export async function POST(req: Request) {
  try {
    const adminSession = await requireAdmin(req);
    if (!adminSession) {
      return NextResponse.json({ error: 'Access denied: Admin credentials required.' }, { status: 403 });
    }

    const { targetEmail, newRole, schoolCode, assignments } = await req.json();

    if (!targetEmail || !['student', 'teacher', 'admin'].includes(newRole)) {
      return NextResponse.json({ error: 'Provide targetEmail and valid newRole (student, teacher, admin).' }, { status: 400 });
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
        message: `Simulated role change: ${targetEmail} is now ${newRole}.`,
      });
    }

    // Find target auth user by email
    const { data: userList, error: listError } = await db.auth.admin.listUsers();
    if (listError) throw listError;

    const targetUser = userList.users.find((u) => u.email?.toLowerCase() === targetEmail.trim().toLowerCase());
    if (!targetUser) {
      return NextResponse.json({ error: `User with email "${targetEmail}" not found.` }, { status: 404 });
    }

    // Resolve school if code provided
    let schoolId: string | null = null;
    if (schoolCode) {
      const { data: school } = await db.from('schools').select('id').eq('code', schoolCode.trim().toUpperCase()).maybeSingle();
      if (school) schoolId = school.id;
    }

    // Update profile role
    const updatePayload: Record<string, any> = {
      role: newRole,
      updated_at: new Date().toISOString(),
    };
    if (schoolId) updatePayload.school_id = schoolId;

    const { error: updateError } = await db
      .from('profiles')
      .update(updatePayload)
      .eq('id', targetUser.id);

    if (updateError) throw updateError;

    // If teacher assignments provided, insert into teacher_assignments
    if (newRole === 'teacher' && Array.isArray(assignments) && schoolId) {
      for (const item of assignments) {
        if (item.grade && item.subject) {
          await db.from('teacher_assignments').upsert(
            {
              teacher_id: targetUser.id,
              school_id: schoolId,
              grade: Number(item.grade),
              subject: String(item.subject),
              board: item.board || 'CBSE',
            },
            { onConflict: 'teacher_id,grade,subject,board' }
          );
        }
      }
    }

    return NextResponse.json({
      success: true,
      message: `User ${targetEmail} successfully granted ${newRole} role.`,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not provision role.' },
      { status: 500 }
    );
  }
}
