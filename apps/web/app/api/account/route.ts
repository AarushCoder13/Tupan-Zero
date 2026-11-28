import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { getAuthSession, checkRateLimit } from '@/lib/auth-helpers';

export const runtime = 'nodejs';

// GET: Retrieve authenticated user profile, settings and school details
export async function GET(req: Request) {
  try {
    const session = await getAuthSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Please sign in.' }, { status: 401 });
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
        profile: session.profile,
        school: null,
      });
    }

    const { data: profile } = await db
      .from('profiles')
      .select('*')
      .eq('id', session.userId)
      .maybeSingle();

    let school = null;
    if (profile?.school_id) {
      const { data: schoolData } = await db
        .from('schools')
        .select('*')
        .eq('id', profile.school_id)
        .maybeSingle();
      school = schoolData;
    }

    return NextResponse.json({
      profile: profile || session.profile,
      school,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not fetch account settings.' },
      { status: 500 }
    );
  }
}

// PUT: Update account settings (Board, Grade, Language, Stream, School Code)
export async function PUT(req: Request) {
  try {
    const session = await getAuthSession(req);
    if (!session) {
      return NextResponse.json({ error: 'Please sign in to update account.' }, { status: 401 });
    }

    const rate = checkRateLimit(`account-update-${session.userId}`, 10, 60);
    if (!rate.allowed) {
      return NextResponse.json({ error: 'Too many updates. Please wait a minute.' }, { status: 429 });
    }

    const body = await req.json();
    const { name, grade, board, preferredLanguage, stream, schoolCode } = body;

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
        message: 'Account settings updated.',
        profile: {
          ...session.profile,
          displayName: name || session.profile?.displayName,
          grade: Number(grade) || session.profile?.grade,
          board: board || session.profile?.board,
          preferredLanguage: preferredLanguage || session.profile?.preferredLanguage,
          stream: stream || session.profile?.stream,
        },
      });
    }

    let schoolId = undefined;
    if (typeof schoolCode === 'string' && schoolCode.trim() !== '') {
      const { data: foundSchool } = await db
        .from('schools')
        .select('id')
        .eq('code', schoolCode.trim().toUpperCase())
        .maybeSingle();
      if (foundSchool) {
        schoolId = foundSchool.id;
      } else {
        return NextResponse.json({ error: 'Invalid school code. Please check with your school administrator.' }, { status: 400 });
      }
    }

    const updates: Record<string, any> = {
      updated_at: new Date().toISOString(),
    };

    if (name) updates.display_name = String(name).trim().slice(0, 80);
    if ([8, 9, 10, 11, 12].includes(Number(grade))) updates.grade = Number(grade);
    if (['CBSE', 'MSBSHSE'].includes(board)) updates.board = board;
    if (['English', 'Hindi', 'Marathi'].includes(preferredLanguage)) updates.preferred_language = preferredLanguage;
    if (stream && ['Science', 'Commerce', 'Arts'].includes(stream)) updates.stream = stream;
    if (schoolId !== undefined) updates.school_id = schoolId;

    const { data: updated, error } = await db
      .from('profiles')
      .upsert({ id: session.userId, ...updates }, { onConflict: 'id' })
      .select('*')
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      message: 'Account profile updated successfully.',
      profile: updated,
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not update account.' },
      { status: 500 }
    );
  }
}
