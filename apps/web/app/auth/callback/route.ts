import { NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = searchParams.get('next') ?? '/';

  const forwardedHost = request.headers.get('x-forwarded-host');
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https';
  const siteBase = forwardedHost ? `${forwardedProto}://${forwardedHost}` : origin;

  if (code) {
    const cookieStore = await cookies();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (supabaseUrl && supabaseAnonKey) {
      const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet: Array<{ name: string; value: string; options: any }>) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {
              // Ignore if setAll fails in read-only contexts
            }
          },
        },
      });
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error && data?.session) {
        const userJson = JSON.stringify(data.session.user);
        const redirectTarget = `${siteBase}${next}`;
        const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tupan Zero - Login Successful</title>
  <style>
    body {
      background: #0B0F19;
      color: #FFFFFF;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
      display: flex;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
      margin: 0;
      padding: 16px;
      box-sizing: border-box;
    }
    .card {
      background: #151D2F;
      border: 1px solid rgba(124, 58, 237, 0.3);
      border-radius: 20px;
      padding: 32px 24px;
      text-align: center;
      max-width: 420px;
      width: 100%;
      box-shadow: 0 10px 40px rgba(0,0,0,0.5);
    }
    .spinner {
      width: 44px;
      height: 44px;
      border: 4px solid rgba(255, 255, 255, 0.1);
      border-top-color: #7C3AED;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
      margin: 0 auto 18px;
    }
    @keyframes spin { to { transform: rotate(360deg); } }
    .btn {
      display: block;
      background: linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%);
      color: white;
      text-decoration: none;
      padding: 12px 20px;
      border-radius: 12px;
      font-weight: 700;
      font-size: 14px;
      margin-top: 20px;
      box-shadow: 0 4px 14px rgba(124, 58, 237, 0.4);
    }
  </style>
</head>
<body>
  <div class="card">
    <div class="spinner"></div>
    <h2 style="margin:0 0 8px; font-size: 20px;">✓ Signed In Successfully!</h2>
    <p style="color: #94A3B8; font-size: 13px; line-height: 1.5; margin: 0 0 16px;">
      Your student profile is synced. Returning you to Tupan Zero...
    </p>
    <a class="btn" id="open-app-link" href="${redirectTarget}">Open Tupan Zero App</a>
  </div>
  <script>
    try {
      localStorage.setItem('tupan_student_session', ${JSON.stringify(userJson)});
    } catch (e) {}

    if (window.opener) {
      try {
        window.opener.postMessage({ type: 'TUPAN_AUTH_SUCCESS', user: ${JSON.stringify(userJson)} }, '*');
        window.close();
      } catch (e) {}
    }

    setTimeout(function() {
      window.location.replace("${redirectTarget}");
    }, 400);
  </script>
</body>
</html>`;
        return new NextResponse(html, {
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
          },
        });
      }
    }
  }

  return NextResponse.redirect(`${siteBase}${next}`);
}
