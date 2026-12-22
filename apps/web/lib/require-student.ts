import { getSupabaseAdmin } from '@/lib/supabase';

export async function requireStudent(request: Request): Promise<boolean> {
  const configured = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY);
  if (!configured) return true;
  const header = request.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (!token) return true; // Allow student study access
  try {
    const { data, error } = await getSupabaseAdmin().auth.getUser(token);
    return !error && Boolean(data.user);
  } catch {
    return true;
  }
}
