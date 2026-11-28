import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireTeacher } from '@/lib/auth-helpers';

export const runtime = 'nodejs';

// GET: Teacher dashboard telemetry (scoped strictly to teacher's authorized school and assigned grades)
export async function GET(req: Request) {
  try {
    const teacherSession = await requireTeacher(req);
    if (!teacherSession) {
      return NextResponse.json({ error: 'Access denied: Teacher permissions required.' }, { status: 403 });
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
      // Local development fallback
      return NextResponse.json({
        teacherName: teacherSession.profile?.displayName || 'Teacher',
        schoolName: 'Tupan Zero Model School Pune',
        assignedGrades: [9, 10],
        totalAssignedStudents: 24,
        averageClassProgress: 68,
        activeRecommendations: [
          {
            id: 'rec-1',
            board: 'CBSE',
            grade: 10,
            subject: 'Science',
            chapter: 'Chemical Reactions and Equations',
            topic: 'Balancing Chemical Equations',
            custom_note: 'Please complete before Friday concept test!',
            due_date: new Date(Date.now() + 86400000 * 3).toISOString(),
          },
        ],
        recentStudentProgress: [
          {
            studentName: 'Aarav Sharma',
            grade: 10,
            subject: 'Science',
            topic: 'Balancing Chemical Equations',
            status: 'completed',
            quiz_score: 90,
            updated_at: new Date(Date.now() - 7200000).toISOString(),
          },
          {
            studentName: 'Ananya Deshmukh',
            grade: 10,
            subject: 'Mathematics',
            topic: 'Quadratic Equations',
            status: 'started',
            quiz_score: null,
            updated_at: new Date(Date.now() - 14400000).toISOString(),
          },
        ],
        flaggedContentReports: [
          {
            id: 'flag-1',
            board: 'CBSE',
            grade: 10,
            subject: 'Science',
            topic: 'Balancing Chemical Equations',
            content_type: 'quiz',
            report_reason: 'Explanation clarification needed for option B',
            status: 'pending',
            created_at: new Date(Date.now() - 3600000).toISOString(),
          },
        ],
      });
    }

    const teacherId = teacherSession.userId;
    const schoolId = teacherSession.profile?.schoolId;

    // 1. Fetch teacher assignments
    const { data: assignments } = await db
      .from('teacher_assignments')
      .select('grade,subject,board,school_id')
      .eq('teacher_id', teacherId);

    const assignedGrades = Array.from(new Set(assignments?.map((a) => a.grade) || [teacherSession.profile?.grade || 10]));

    // 2. Query students in authorized grades & school
    let studentsQuery = db.from('profiles').select('id,display_name,grade,board,stream').in('grade', assignedGrades).eq('role', 'student');
    if (schoolId) {
      studentsQuery = studentsQuery.eq('school_id', schoolId);
    }
    const { data: students } = await studentsQuery;

    const studentIds = students?.map((s) => s.id) || [];

    // 3. Query progress for authorized students
    const { data: progressRows } = await db
      .from('learning_progress')
      .select('user_id,grade,subject,chapter,topic,status,quiz_score,updated_at')
      .in('user_id', studentIds.length > 0 ? studentIds : ['00000000-0000-0000-0000-000000000000'])
      .order('updated_at', { ascending: false })
      .limit(20);

    // Map student display name to progress rows
    const studentMap = new Map(students?.map((s) => [s.id, s.display_name]));
    const formattedProgress = (progressRows || []).map((row) => ({
      ...row,
      studentName: studentMap.get(row.user_id) || 'Student',
    }));

    // 4. Query active teacher recommendations
    const { data: recs } = await db
      .from('lesson_recommendations')
      .select('*')
      .eq('teacher_id', teacherId)
      .order('created_at', { ascending: false });

    // 5. Query content reports in assigned grades
    const { data: reports } = await db
      .from('content_reports')
      .select('*')
      .in('grade', assignedGrades)
      .order('created_at', { ascending: false })
      .limit(10);

    const completedCount = progressRows?.filter((p) => p.status === 'completed').length || 0;
    const avgProgress = progressRows && progressRows.length > 0 ? Math.round((completedCount / progressRows.length) * 100) : 0;

    return NextResponse.json({
      teacherName: teacherSession.profile?.displayName || 'Teacher',
      schoolName: 'Tupan Zero Partner School',
      assignedGrades,
      totalAssignedStudents: students?.length || 0,
      averageClassProgress: avgProgress,
      activeRecommendations: recs || [],
      recentStudentProgress: formattedProgress,
      flaggedContentReports: reports || [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not fetch teacher dashboard.' },
      { status: 500 }
    );
  }
}
