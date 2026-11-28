import { getSupabaseAdmin } from './supabase';

export type UserRole = 'student' | 'teacher' | 'admin';

export interface UserProfile {
  id: string;
  displayName: string;
  email?: string;
  grade: number;
  board: 'CBSE' | 'MSBSHSE';
  preferredLanguage: string;
  stream?: string | null;
  role: UserRole;
  schoolId?: string | null;
  status: 'active' | 'suspended' | 'deleted';
}

export interface AuthSessionResult {
  userId: string;
  email: string;
  role: UserRole;
  profile: UserProfile | null;
}

// In-memory rate limiting map for sensitive endpoints
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, maxRequests: number = 20, windowSeconds: number = 60): { allowed: boolean; remaining: number } {
  const now = Date.now();
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return { allowed: true, remaining: maxRequests - 1 };
  }

  if (entry.count >= maxRequests) {
    return { allowed: false, remaining: 0 };
  }

  entry.count += 1;
  return { allowed: true, remaining: maxRequests - entry.count };
}

/**
 * Extracts and verifies the authenticated user and profile from Supabase
 */
export async function getAuthSession(request: Request): Promise<AuthSessionResult | null> {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);

  // Check for admin setup secret header (for initial setup & emergency provisioning)
  const adminKey = request.headers.get('x-admin-key') || '';
  const expectedAdminSecret = process.env.ADMIN_SETUP_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (expectedAdminSecret && adminKey === expectedAdminSecret) {
    return {
      userId: 'system-owner-admin',
      email: 'admin@tupanzero.edu',
      role: 'admin',
      profile: {
        id: 'system-owner-admin',
        displayName: 'Tupan Zero Owner',
        email: 'admin@tupanzero.edu',
        grade: 10,
        board: 'CBSE',
        preferredLanguage: 'English',
        role: 'admin',
        status: 'active',
      },
    };
  }

  if (!configured) {
    if (process.env.NODE_ENV !== 'production') {
      return {
        userId: 'dev-user-01',
        email: 'dev@tupanzero.local',
        role: 'admin',
        profile: {
          id: 'dev-user-01',
          displayName: 'Dev Administrator',
          email: 'dev@tupanzero.local',
          grade: 10,
          board: 'CBSE',
          preferredLanguage: 'English',
          role: 'admin',
          status: 'active',
        },
      };
    }
    return null;
  }

  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return null;

  try {
    const admin = getSupabaseAdmin();
    const { data: authData, error: authError } = await admin.auth.getUser(token);
    if (authError || !authData.user) return null;

    const user = authData.user;
    const { data: profile } = await admin
      .from('profiles')
      .select('*')
      .eq('id', user.id)
      .maybeSingle();

    const role: UserRole = (profile?.role === 'admin' || profile?.role === 'teacher') ? profile.role : 'student';

    return {
      userId: user.id,
      email: user.email || '',
      role,
      profile: profile
        ? {
            id: profile.id,
            displayName: profile.display_name || 'Student',
            email: user.email,
            grade: profile.grade || 10,
            board: profile.board || 'CBSE',
            preferredLanguage: profile.preferred_language || 'English',
            stream: profile.stream,
            role,
            schoolId: profile.school_id,
            status: profile.status || 'active',
          }
        : null,
    };
  } catch {
    return null;
  }
}

/**
 * Validates that the request has one of the allowed roles
 */
export async function requireRole(request: Request, allowedRoles: UserRole[]): Promise<AuthSessionResult | null> {
  const session = await getAuthSession(request);
  if (!session) return null;
  if (!allowedRoles.includes(session.role)) return null;
  return session;
}

export async function requireAdmin(request: Request): Promise<AuthSessionResult | null> {
  return requireRole(request, ['admin']);
}

export async function requireTeacher(request: Request): Promise<AuthSessionResult | null> {
  return requireRole(request, ['teacher', 'admin']);
}
