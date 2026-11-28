import { NextResponse } from 'next/server';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';

export const runtime = 'nodejs';

export async function GET(req: Request) {
  try {
    if (!(await requireStudent(req))) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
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
        totalCachedVideos: 18,
        totalJobs: 18,
        cacheHitRate: 85,
        totalTokensUsed: 26100,
        estimatedTotalCostUsd: 0.0054,
        recentJobs: [
          {
            id: 'demo-job-1',
            topic: 'Balancing Chemical Equations',
            subject: 'Science',
            grade: 10,
            status: 'completed',
            progress_pct: 100,
            created_at: new Date(Date.now() - 3600000).toISOString(),
          },
          {
            id: 'demo-job-2',
            topic: 'Newton\'s Laws of Motion',
            subject: 'Physics',
            grade: 11,
            status: 'completed',
            progress_pct: 100,
            created_at: new Date(Date.now() - 7200000).toISOString(),
          },
        ],
      });
    }

    // 1. Video assets count
    const { count: assetsCount } = await db.from('video_assets').select('*', { count: 'exact', head: true });

    // 2. Generation jobs list
    const { data: jobs } = await db
      .from('video_generation_jobs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(20);

    // 3. Provider usage stats
    const { data: usageLogs } = await db
      .from('provider_usage_logs')
      .select('tokens_used,duration_seconds,cost_usd');

    const totalTokens = usageLogs?.reduce((acc, row) => acc + (row.tokens_used || 0), 0) || 0;
    const totalCost = usageLogs?.reduce((acc, row) => acc + Number(row.cost_usd || 0), 0) || 0;

    const totalJobs = jobs?.length || 0;
    const completedJobs = jobs?.filter((j) => j.status === 'completed').length || 0;
    const cacheHitRate = totalJobs > 0 ? Math.round((completedJobs / totalJobs) * 100) : 100;

    return NextResponse.json({
      totalCachedVideos: assetsCount || 0,
      totalJobs,
      cacheHitRate,
      totalTokensUsed: totalTokens,
      estimatedTotalCostUsd: Number(totalCost.toFixed(4)),
      recentJobs: jobs || [],
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Could not fetch admin video data.' },
      { status: 500 }
    );
  }
}
