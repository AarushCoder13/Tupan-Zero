import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';

export const runtime = 'nodejs';

export interface ActivityEvent {
  id: string;
  studentId: string;
  name: string;
  email: string;
  grade: number;
  board: string;
  eventType: 'login' | 'study' | 'heartbeat';
  subject?: string;
  chapter?: string;
  topic?: string;
  durationSeconds?: number;
  dateKey: string; // YYYY-MM-DD
  timestamp: string;
}

// Lightweight in-memory store (always works even when optional DB table isn't migrated yet)
const MEMORY_EVENTS: ActivityEvent[] = [];
const MAX_MEMORY_EVENTS = 2000;

function todayKey(iso?: string): string {
  return (iso || new Date().toISOString()).slice(0, 10);
}

function getAdminKey(): string {
  return (process.env.ADMIN_ACCESS_KEY || '').trim();
}

function isAuthorizedAdmin(req: Request): boolean {
  const configured = getAdminKey();
  if (!configured) return false;
  const provided = (req.headers.get('x-admin-key') || '').trim();
  return provided.length > 0 && provided === configured;
}

function tryGetDb() {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return null;
  }
  try {
    return getSupabaseAdmin();
  } catch {
    return null;
  }
}

/**
 * POST /api/admin/activity
 * Records student login, topic viewed, and study duration heartbeat.
 */
export async function POST(req: Request) {
  try {
    const body = await req.json();
    const studentId = String(body.studentId || 'guest').slice(0, 120);
    const name = String(body.name || 'Student').slice(0, 120);
    const email = String(body.email || '').slice(0, 160);
    const grade = Number(body.grade) || 10;
    const board = String(body.board || 'CBSE').slice(0, 20);
    const eventType: ActivityEvent['eventType'] =
      body.eventType === 'login' || body.eventType === 'heartbeat' ? body.eventType : 'study';
    const subject = typeof body.subject === 'string' ? body.subject.slice(0, 80) : undefined;
    const chapter = typeof body.chapter === 'string' ? body.chapter.slice(0, 120) : undefined;
    const topic = typeof body.topic === 'string' ? body.topic.slice(0, 120) : undefined;
    const durationSeconds = Math.max(0, Math.min(3600, Number(body.durationSeconds) || 0));
    const timestamp = new Date().toISOString();
    const dateKey = todayKey(timestamp);

    const event: ActivityEvent = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      studentId,
      name,
      email,
      grade,
      board,
      eventType,
      subject,
      chapter,
      topic,
      durationSeconds,
      dateKey,
      timestamp,
    };

    MEMORY_EVENTS.unshift(event);
    if (MEMORY_EVENTS.length > MAX_MEMORY_EVENTS) {
      MEMORY_EVENTS.length = MAX_MEMORY_EVENTS;
    }

    // Best-effort persistence to Supabase if the optional table exists
    const db = tryGetDb();
    if (db) {
      try {
        await db.from('student_activity_logs').insert({
          student_id: studentId,
          student_name: name,
          student_email: email,
          grade,
          board,
          event_type: eventType,
          subject: subject || null,
          chapter: chapter || null,
          topic: topic || null,
          duration_seconds: durationSeconds,
          date_key: dateKey,
        });
      } catch {
        // Optional table may not be created yet; in-memory tracking still succeeds.
      }
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

/**
 * GET /api/admin/activity
 * Protected by x-admin-key header matching ADMIN_ACCESS_KEY env var.
 * Returns aggregated logins, topics studied, time spent, and daily attendance.
 */
export async function GET(req: Request) {
  const configured = getAdminKey();
  if (!configured) {
    return NextResponse.json(
      { error: 'Set ADMIN_ACCESS_KEY in your environment variables (Vercel / .env.local) to unlock this dashboard.' },
      { status: 503 }
    );
  }
  if (!isAuthorizedAdmin(req)) {
    return NextResponse.json({ error: 'Unauthorized. Invalid admin access key.' }, { status: 401 });
  }

  let events: ActivityEvent[] = [...MEMORY_EVENTS];
  let source = 'memory';

  // Merge persisted rows from Supabase if available
  const db = tryGetDb();
  if (db) {
    try {
      const { data, error } = await db
        .from('student_activity_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(1000);
      if (!error && Array.isArray(data) && data.length > 0) {
        source = 'supabase';
        events = data.map((row: any) => ({
          id: String(row.id),
          studentId: String(row.student_id || 'guest'),
          name: String(row.student_name || 'Student'),
          email: String(row.student_email || ''),
          grade: Number(row.grade) || 10,
          board: String(row.board || 'CBSE'),
          eventType: row.event_type || 'study',
          subject: row.subject || undefined,
          chapter: row.chapter || undefined,
          topic: row.topic || undefined,
          durationSeconds: Number(row.duration_seconds) || 0,
          dateKey: String(row.date_key || todayKey(row.created_at)),
          timestamp: String(row.created_at || new Date().toISOString()),
        }));
      }
    } catch {
      // Fall back to in-memory events
    }

    // Also pull registered profiles from Supabase if present
    try {
      const { data: profiles } = await db
        .from('profiles')
        .select('id, email, full_name, name, grade, board, created_at')
        .order('created_at', { ascending: false })
        .limit(200);
      if (Array.isArray(profiles) && profiles.length > 0) {
        for (const p of profiles) {
          const exists = events.some((e) => e.studentId === String(p.id));
          if (!exists) {
            events.push({
              id: `profile-${p.id}`,
              studentId: String(p.id),
              name: String((p as any).full_name || (p as any).name || 'Student'),
              email: String((p as any).email || ''),
              grade: Number((p as any).grade) || 10,
              board: String((p as any).board || 'CBSE'),
              eventType: 'login',
              dateKey: todayKey((p as any).created_at),
              timestamp: String((p as any).created_at || new Date().toISOString()),
            });
          }
        }
      }
    } catch {}
  }

  // Aggregate per student
  const studentMap = new Map<
    string,
    {
      studentId: string;
      name: string;
      email: string;
      grade: number;
      board: string;
      lastLogin: string;
      lastActive: string;
      totalStudySeconds: number;
      loginCount: number;
      topicsStudied: string[];
      attendanceDates: Set<string>;
      presentToday: boolean;
    }
  >();

  const attendanceMap = new Map<string, { date: string; students: Set<string>; studySeconds: number; logins: number }>();
  const today = todayKey();

  for (const ev of events) {
    const key = ev.email || ev.studentId;
    if (!studentMap.has(key)) {
      studentMap.set(key, {
        studentId: ev.studentId,
        name: ev.name,
        email: ev.email || 'Guest / 1-Tap',
        grade: ev.grade,
        board: ev.board,
        lastLogin: ev.timestamp,
        lastActive: ev.timestamp,
        totalStudySeconds: 0,
        loginCount: 0,
        topicsStudied: [],
        attendanceDates: new Set(),
        presentToday: false,
      });
    }
    const stu = studentMap.get(key)!;
    if (ev.timestamp > stu.lastActive) stu.lastActive = ev.timestamp;
    if (ev.eventType === 'login') {
      stu.loginCount += 1;
      if (ev.timestamp > stu.lastLogin) stu.lastLogin = ev.timestamp;
    }
    stu.totalStudySeconds += ev.durationSeconds || 0;
    if (ev.topic) {
      const label = ev.subject ? `${ev.subject}: ${ev.topic}` : ev.topic;
      if (!stu.topicsStudied.includes(label) && stu.topicsStudied.length < 15) {
        stu.topicsStudied.push(label);
      }
    }
    stu.attendanceDates.add(ev.dateKey);
    if (ev.dateKey === today) stu.presentToday = true;

    if (!attendanceMap.has(ev.dateKey)) {
      attendanceMap.set(ev.dateKey, { date: ev.dateKey, students: new Set(), studySeconds: 0, logins: 0 });
    }
    const day = attendanceMap.get(ev.dateKey)!;
    day.students.add(key);
    day.studySeconds += ev.durationSeconds || 0;
    if (ev.eventType === 'login') day.logins += 1;
  }

  const students = Array.from(studentMap.values())
    .map((s) => ({
      ...s,
      daysPresent: s.attendanceDates.size,
      attendanceDates: Array.from(s.attendanceDates).sort().reverse(),
    }))
    .sort((a, b) => b.lastActive.localeCompare(a.lastActive));

  const dailyAttendance = Array.from(attendanceMap.values())
    .map((d) => ({
      date: d.date,
      uniqueStudents: d.students.size,
      totalStudySeconds: d.studySeconds,
      logins: d.logins,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  const totalStudySeconds = students.reduce((sum, s) => sum + s.totalStudySeconds, 0);
  const activeTodayCount = students.filter((s) => s.presentToday).length;

  return NextResponse.json({
    source,
    summary: {
      totalStudents: students.length,
      activeToday: activeTodayCount,
      totalStudySeconds,
      totalEvents: events.length,
    },
    students,
    dailyAttendance,
    recentEvents: events.slice(0, 50),
  });
}
