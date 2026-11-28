'use client';

import React, { useState } from 'react';
import { BoardName, StreamName } from '@/lib/course-catalog';
import { getSupabaseBrowser } from '@/lib/supabase-browser';

interface StudentLoginPageProps {
  onSuccess: (
    user: any,
    profileDetails?: {
      board?: BoardName;
      grade?: number;
      stream?: StreamName;
      language?: string;
      name?: string;
    }
  ) => void;
  defaultBoard?: BoardName;
  defaultGrade?: number;
}

export default function StudentLoginPage({
  onSuccess,
  defaultBoard = 'CBSE',
  defaultGrade = 10,
}: StudentLoginPageProps) {
  const [tab, setTab] = useState<'signin' | 'signup' | 'forgot'>('signin');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState<number>(defaultGrade);
  const [board, setBoard] = useState<BoardName>(defaultBoard);
  const [stream, setStream] = useState<StreamName>('Science');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [parentConsent, setParentConsent] = useState(true);

  // 1. Google OAuth Sign-In
  async function handleGoogleLogin() {
    setError('');
    setSuccessNotice('');
    setGoogleBusy(true);

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError(
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local, or click "Explore as Demo Student" below to enter immediately.'
      );
      setGoogleBusy(false);
      return;
    }

    try {
      const redirectUri = typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectUri,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (oauthError) throw oauthError;
    } catch (err: any) {
      setError(err?.message || 'Could not initiate Google Sign-In.');
      setGoogleBusy(false);
    }
  }

  // 0. Quick In-App Student Access (stays inside app without external browser redirects)
  function handleQuickAccess(e?: React.FormEvent) {
    if (e) e.preventDefault();
    const guestUser = {
      id: `student_${Date.now()}`,
      email: email.trim() || 'student@tupan.zero',
      user_metadata: {
        name: name.trim() || 'Student',
        board,
        grade,
        stream: grade === 11 || grade === 12 ? stream : undefined,
        preferred_language: preferredLanguage,
      },
      app_metadata: { provider: 'local' },
      aud: 'authenticated',
      created_at: new Date().toISOString(),
    };

    try {
      localStorage.setItem('tupan_student_session', JSON.stringify(guestUser));
      localStorage.setItem('tupan_selected_board', board);
      localStorage.setItem('tupan_selected_grade', String(grade));
      if (grade === 11 || grade === 12) {
        localStorage.setItem('tupan_selected_stream', stream);
      }
    } catch {}

    onSuccess(guestUser, {
      board,
      grade,
      stream: grade === 11 || grade === 12 ? stream : undefined,
      language: preferredLanguage,
      name: name.trim() || 'Student',
    });
  }

  // 2. Manual Sign-In (Email & Password)
  async function handleManualSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessNotice('');
    setBusy(true);

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      // Fallback to local student sign-in if Supabase is offline
      handleQuickAccess();
      setBusy(false);
      return;
    }

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (signInError) throw signInError;
      if (data.user) {
        try {
          localStorage.setItem('tupan_student_session', JSON.stringify(data.user));
          if (data.session?.access_token) {
            localStorage.setItem('tupan_auth_token', data.session.access_token);
          }
        } catch {}
        const meta = data.user.user_metadata || {};
        onSuccess(data.user, {
          board: meta.board as BoardName | undefined,
          grade: meta.grade ? Number(meta.grade) : undefined,
          stream: meta.stream as StreamName | undefined,
          language: meta.preferred_language,
          name: meta.name,
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  }

  // 3. Manual Sign-Up (New Student Registration)
  async function handleManualSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessNotice('');

    if (!parentConsent) {
      setError('Student or parental confirmation is required for learner registration.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setBusy(true);

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError(
        'Supabase is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local, or click "Explore as Demo Student" below to enter immediately.'
      );
      setBusy(false);
      return;
    }

    try {
      const redirectUrl = typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined;
      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: redirectUrl,
          data: {
            name: name.trim() || 'Student',
            grade,
            board,
            preferred_language: preferredLanguage,
            stream: grade === 11 || grade === 12 ? stream : null,
          },
        },
      });

      if (signUpError) throw signUpError;

      if (data.user && !data.session) {
        // Attempt immediate sign-in in case email confirmation is not required
        try {
          const { data: loginData } = await supabase.auth.signInWithPassword({
            email: email.trim(),
            password,
          });
          if (loginData?.user && loginData.session) {
            try {
              localStorage.setItem('tupan_student_session', JSON.stringify(loginData.user));
              if (loginData.session.access_token) {
                localStorage.setItem('tupan_auth_token', loginData.session.access_token);
              }
            } catch {}
            onSuccess(loginData.user, {
              board,
              grade,
              stream: grade === 11 || grade === 12 ? stream : undefined,
              language: preferredLanguage,
              name: name.trim() || 'Student',
            });
            return;
          }
        } catch {}

        setSuccessNotice(
          `Registration successful! A verification email was sent to ${email}. Please check your inbox or spam folder.`
        );
      } else if (data.user && data.session) {
        try {
          localStorage.setItem('tupan_student_session', JSON.stringify(data.user));
          if (data.session.access_token) {
            localStorage.setItem('tupan_auth_token', data.session.access_token);
          }
        } catch {}
        onSuccess(data.user, {
          board,
          grade,
          stream: grade === 11 || grade === 12 ? stream : undefined,
          language: preferredLanguage,
          name: name.trim() || 'Student',
        });
      }
    } catch (err: any) {
      setError(err?.message || 'Registration failed. Please try again.');
    } finally {
      setBusy(false);
    }
  }

  // 4. Password Reset
  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessNotice('');
    setBusy(true);

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError('Supabase is not configured yet. Add your keys to apps/web/.env.local.');
      setBusy(false);
      return;
    }

    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/#reset-password` : undefined,
      });

      if (resetError) throw resetError;
      setSuccessNotice(`Password recovery link sent to ${email}. Check your email.`);
    } catch (err: any) {
      setError(err?.message || 'Failed to send recovery email.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        minHeight: '100vh',
        width: '100%',
        backgroundColor: '#0F172A',
        backgroundImage: 'radial-gradient(circle at 15% 20%, rgba(91, 62, 232, 0.25) 0%, transparent 40%), radial-gradient(circle at 85% 80%, rgba(124, 58, 237, 0.2) 0%, transparent 45%)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '24px 16px',
        fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
        color: '#FFFFFF',
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '1060px',
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))',
          gap: '24px',
          alignItems: 'center',
          boxSizing: 'border-box',
        }}
      >
        {/* LEFT COLUMN: HERO & BRANDING */}
        <div style={{ padding: '16px' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: 'rgba(91, 62, 232, 0.25)',
              border: '1px solid rgba(139, 92, 246, 0.4)',
              borderRadius: '999px',
              padding: '6px 14px',
              fontSize: '12px',
              fontWeight: 700,
              color: '#DDD6FE',
              marginBottom: '20px',
            }}
          >
            <span>⚡</span>
            <span>Classes 8–12 · CBSE & Balbharati</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '20px' }}>
            <img
              src="/logo.png"
              alt="Tupan Zero"
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '18px',
                boxShadow: '0 8px 30px rgba(124, 58, 237, 0.45)',
                flexShrink: 0,
              }}
            />
            <div>
              <h1
                style={{
                  fontSize: '38px',
                  fontWeight: 800,
                  lineHeight: 1.1,
                  margin: 0,
                  background: 'linear-gradient(135deg, #FFFFFF 0%, #C4B5FD 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                TUPAN ZERO
              </h1>
              <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '1.2px', color: '#A78BFA', marginTop: '2px' }}>
                AI 1-1 TUTOR PLATFORM
              </div>
            </div>
          </div>

          <p
            style={{
              fontSize: '17px',
              lineHeight: 1.6,
              color: '#94A3B8',
              margin: '0 0 32px',
              maxWidth: '460px',
            }}
          >
            Your AI-powered 1-1 personal tutor. Step-by-step doubt resolution, interactive 3D video lectures, NCERT & Maharashtra State Board alignment.
          </p>

          {/* Features list */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', marginBottom: '32px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(59, 130, 246, 0.15)',
                  border: '1px solid rgba(59, 130, 246, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                }}
              >
                🤖
              </div>
              <div>
                <strong style={{ fontSize: '14px', color: '#F8FAFC' }}>24/7 AI Master Tutor</strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#94A3B8' }}>Ask any doubt in Science, Math, Physics, Chemistry, Biology & more.</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(168, 85, 247, 0.15)',
                  border: '1px solid rgba(168, 85, 247, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                }}
              >
                🏛️
              </div>
              <div>
                <strong style={{ fontSize: '14px', color: '#F8FAFC' }}>Strictly Syllabus-Aligned</strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#94A3B8' }}>Chapter-by-chapter curriculum for CBSE / NCERT & Maharashtra Board.</p>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
              <div
                style={{
                  width: '42px',
                  height: '42px',
                  borderRadius: '12px',
                  backgroundColor: 'rgba(16, 185, 129, 0.15)',
                  border: '1px solid rgba(16, 185, 129, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '20px',
                }}
              >
                🎬
              </div>
              <div>
                <strong style={{ fontSize: '14px', color: '#F8FAFC' }}>Interactive 3D Video Lectures</strong>
                <p style={{ margin: 0, fontSize: '12px', color: '#94A3B8' }}>Animated AI teacher explanations with blackboard notes & quizzes.</p>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: LOGIN / REGISTER CARD */}
        <div
          style={{
            backgroundColor: '#1E293B',
            borderRadius: '24px',
            border: '1px solid rgba(148, 163, 184, 0.2)',
            boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            padding: '32px 28px',
          }}
        >
          {/* Card Header */}
          <div style={{ marginBottom: '24px', display: 'flex', alignItems: 'center', gap: '14px' }}>
            <img
              src="/logo.png"
              alt="Tupan Zero"
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '13px',
                boxShadow: '0 4px 16px rgba(124, 58, 237, 0.35)',
                flexShrink: 0,
              }}
            />
            <div>
              <h2 style={{ margin: '0 0 4px', fontSize: '20px', fontWeight: 800 }}>
                {tab === 'signin' && 'Student Sign In'}
                {tab === 'signup' && 'Create Student Account'}
                {tab === 'forgot' && 'Reset Password'}
              </h2>
              <p style={{ margin: 0, fontSize: '12px', color: '#94A3B8' }}>
                {tab === 'signin' && 'Sign in to access your course syllabus, AI teacher, and personal notes.'}
                {tab === 'signup' && 'Select your class and board to get a personalized syllabus.'}
                {tab === 'forgot' && 'Enter your email to receive recovery instructions.'}
              </p>
            </div>
          </div>

          {/* Error & Success Messages */}
          {error && (
            <div
              style={{
                backgroundColor: 'rgba(239, 68, 68, 0.15)',
                border: '1px solid rgba(239, 68, 68, 0.4)',
                borderRadius: '12px',
                padding: '12px 14px',
                color: '#FCA5A5',
                fontSize: '12px',
                lineHeight: 1.5,
                marginBottom: '18px',
              }}
            >
              ⚠️ {error}
            </div>
          )}

          {successNotice && (
            <div
              style={{
                backgroundColor: 'rgba(16, 185, 129, 0.15)',
                border: '1px solid rgba(16, 185, 129, 0.4)',
                borderRadius: '12px',
                padding: '12px 14px',
                color: '#6EE7B7',
                fontSize: '12px',
                lineHeight: 1.5,
                marginBottom: '18px',
              }}
            >
              ✓ {successNotice}
            </div>
          )}

          {/* FAST IN-APP 1-TAP LOGIN (RECOMMENDED FOR APPS) */}
          {tab !== 'forgot' && (
            <div
              style={{
                background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.16) 0%, rgba(79, 70, 229, 0.1) 100%)',
                border: '1px solid rgba(139, 92, 246, 0.35)',
                borderRadius: '16px',
                padding: '16px',
                marginBottom: '16px',
                textAlign: 'center',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  fontSize: '13px',
                  fontWeight: 800,
                  color: '#DDD6FE',
                  marginBottom: '4px',
                }}
              >
                <span>📱</span>
                <span>OPENING FROM APP OR MOBILE?</span>
              </div>
              <p style={{ fontSize: '12px', color: '#94A3B8', margin: '0 0 12px', lineHeight: 1.4 }}>
                Stay inside the app! 1-tap instant student access with zero browser redirects.
              </p>
              <button
                type="button"
                onClick={() => handleQuickAccess()}
                style={{
                  width: '100%',
                  padding: '12px 16px',
                  borderRadius: '12px',
                  background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
                  color: '#FFFFFF',
                  fontSize: '14px',
                  fontWeight: 800,
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 4px 14px rgba(124, 58, 237, 0.4)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <span>⚡</span>
                <span>Instant 1-Tap Student Access</span>
              </button>
            </div>
          )}

          {/* GOOGLE SIGN-IN BUTTON */}
          {tab !== 'forgot' && (
            <div style={{ marginBottom: '20px' }}>
              <button
                type="button"
                onClick={handleGoogleLogin}
                disabled={googleBusy || busy}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '12px',
                  backgroundColor: '#FFFFFF',
                  color: '#1E293B',
                  fontWeight: 700,
                  fontSize: '14px',
                  padding: '13px 18px',
                  borderRadius: '14px',
                  border: '1px solid #E2E8F0',
                  cursor: googleBusy ? 'not-allowed' : 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 4px rgba(0, 0, 0, 0.1)',
                }}
              >
                {/* Official Google G SVG */}
                <svg width="20" height="20" viewBox="0 0 24 24">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.66-5.17 3.66-9.17z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.1-6.72-4.93H1.25v3.15C3.26 21.36 7.35 24 12 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.28 14.27c-.25-.72-.38-1.49-.38-2.27s.13-1.55.38-2.27V6.58H1.25C.45 8.16 0 9.97 0 12s.45 3.84 1.25 5.42l4.03-3.15z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.35 0 3.26 2.64 1.25 6.58l4.03 3.15c.95-2.83 3.6-4.98 6.72-4.98z"
                  />
                </svg>
                <span>{googleBusy ? 'Connecting with Google...' : 'Continue with Google'}</span>
              </button>
              <p style={{ fontSize: '11px', color: '#64748B', textAlign: 'center', margin: '8px 0 0', lineHeight: 1.4 }}>
                Tip: Google OAuth opens in an external browser. For the best app experience, use 1-Tap Access above or Email below.
              </p>

              {/* DIVIDER */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  margin: '20px 0',
                  gap: '12px',
                }}
              >
                <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(148, 163, 184, 0.25)' }} />
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748B', letterSpacing: '0.5px' }}>
                  OR CONTINUE WITH EMAIL
                </span>
                <div style={{ flex: 1, height: '1px', backgroundColor: 'rgba(148, 163, 184, 0.25)' }} />
              </div>

              {/* TAB SELECTOR: SIGN IN VS SIGN UP */}
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: '6px',
                  backgroundColor: '#0F172A',
                  padding: '4px',
                  borderRadius: '12px',
                  marginBottom: '20px',
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setError('');
                    setSuccessNotice('');
                  }}
                  style={{
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: tab === 'signin' ? '#5B3EE8' : 'transparent',
                    color: tab === 'signin' ? '#FFFFFF' : '#94A3B8',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setError('');
                    setSuccessNotice('');
                  }}
                  style={{
                    padding: '8px',
                    borderRadius: '8px',
                    fontSize: '13px',
                    fontWeight: 700,
                    border: 'none',
                    cursor: 'pointer',
                    backgroundColor: tab === 'signup' ? '#5B3EE8' : 'transparent',
                    color: tab === 'signup' ? '#FFFFFF' : '#94A3B8',
                    transition: 'all 0.15s ease',
                  }}
                >
                  Create Account
                </button>
              </div>
            </div>
          )}

          {/* FORM: MANUAL SIGN IN */}
          {tab === 'signin' && (
            <form onSubmit={handleManualSignIn} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Student Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#CBD5E1' }}>
                    Password
                  </label>
                  <button
                    type="button"
                    onClick={() => setTab('forgot')}
                    style={{
                      background: 'none',
                      border: 'none',
                      padding: 0,
                      color: '#A78BFA',
                      fontSize: '12px',
                      cursor: 'pointer',
                    }}
                  >
                    Forgot Password?
                  </button>
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    style={{
                      width: '100%',
                      padding: '11px 14px',
                      paddingRight: '40px',
                      borderRadius: '12px',
                      backgroundColor: '#0F172A',
                      border: '1px solid rgba(148, 163, 184, 0.3)',
                      color: '#FFFFFF',
                      fontSize: '14px',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    style={{
                      position: 'absolute',
                      right: '12px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'none',
                      border: 'none',
                      color: '#94A3B8',
                      cursor: 'pointer',
                      fontSize: '13px',
                    }}
                  >
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: '14px',
                  backgroundColor: '#5B3EE8',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '14px',
                  border: 'none',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 12px rgba(91, 62, 232, 0.35)',
                  marginTop: '8px',
                }}
              >
                {busy ? 'Signing In...' : 'Sign In as Student →'}
              </button>
            </form>
          )}

          {/* FORM: MANUAL SIGN UP */}
          {tab === 'signup' && (
            <form onSubmit={handleManualSignUp} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Student Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Student Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Password (min 6 characters)
                </label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create a secure password"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '12px',
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    color: '#FFFFFF',
                    fontSize: '13px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              {/* Education Board Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Education Board
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setBoard('CBSE')}
                    style={{
                      padding: '10px',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontWeight: 700,
                      border: board === 'CBSE' ? '1px solid #7C3AED' : '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: board === 'CBSE' ? 'rgba(124, 58, 237, 0.25)' : '#0F172A',
                      color: board === 'CBSE' ? '#DDD6FE' : '#94A3B8',
                      cursor: 'pointer',
                    }}
                  >
                    🏛️ CBSE / NCERT
                  </button>
                  <button
                    type="button"
                    onClick={() => setBoard('MSBSHSE')}
                    style={{
                      padding: '10px',
                      borderRadius: '10px',
                      fontSize: '12px',
                      fontWeight: 700,
                      border: board === 'MSBSHSE' ? '1px solid #7C3AED' : '1px solid rgba(148, 163, 184, 0.25)',
                      backgroundColor: board === 'MSBSHSE' ? 'rgba(124, 58, 237, 0.25)' : '#0F172A',
                      color: board === 'MSBSHSE' ? '#DDD6FE' : '#94A3B8',
                      cursor: 'pointer',
                    }}
                  >
                    🚩 Maharashtra Board
                  </button>
                </div>
              </div>

              {/* Class Selection */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Class / Grade Level
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
                  {[8, 9, 10, 11, 12].map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGrade(g)}
                      style={{
                        padding: '8px 4px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 700,
                        border: grade === g ? '1px solid #7C3AED' : '1px solid rgba(148, 163, 184, 0.25)',
                        backgroundColor: grade === g ? 'rgba(124, 58, 237, 0.25)' : '#0F172A',
                        color: grade === g ? '#DDD6FE' : '#94A3B8',
                        cursor: 'pointer',
                      }}
                    >
                      {g}th
                    </button>
                  ))}
                </div>
              </div>

              {/* Stream Selection (Classes 11 & 12 only) */}
              {(grade === 11 || grade === 12) && (
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                    Senior Stream
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                    {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStream(st)}
                        style={{
                          padding: '8px 4px',
                          borderRadius: '8px',
                          fontSize: '12px',
                          fontWeight: 700,
                          border: stream === st ? '1px solid #7C3AED' : '1px solid rgba(148, 163, 184, 0.25)',
                          backgroundColor: stream === st ? 'rgba(124, 58, 237, 0.25)' : '#0F172A',
                          color: stream === st ? '#DDD6FE' : '#94A3B8',
                          cursor: 'pointer',
                        }}
                      >
                        {st}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Preferred Language */}
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  AI Tutor Explanation Language
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px' }}>
                  {['English', 'Hinglish', 'Marathi', 'Hindi'].map((lng) => (
                    <button
                      key={lng}
                      type="button"
                      onClick={() => setPreferredLanguage(lng)}
                      style={{
                        padding: '8px 2px',
                        borderRadius: '8px',
                        fontSize: '11px',
                        fontWeight: 700,
                        border: preferredLanguage === lng ? '1px solid #7C3AED' : '1px solid rgba(148, 163, 184, 0.25)',
                        backgroundColor: preferredLanguage === lng ? 'rgba(124, 58, 237, 0.25)' : '#0F172A',
                        color: preferredLanguage === lng ? '#DDD6FE' : '#94A3B8',
                        cursor: 'pointer',
                      }}
                    >
                      {lng}
                    </button>
                  ))}
                </div>
              </div>

              {/* Consent Checkbox */}
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '4px' }}>
                <input
                  type="checkbox"
                  id="consent"
                  checked={parentConsent}
                  onChange={(e) => setParentConsent(e.target.checked)}
                  style={{ marginTop: '3px' }}
                />
                <label htmlFor="consent" style={{ fontSize: '11px', color: '#94A3B8', lineHeight: 1.4 }}>
                  I confirm student or parental consent for using Tupan Zero educational AI services.
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: '14px',
                  backgroundColor: '#5B3EE8',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '14px',
                  border: 'none',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 12px rgba(91, 62, 232, 0.35)',
                  marginTop: '8px',
                }}
              >
                {busy ? 'Creating Account...' : 'Create Student Account →'}
              </button>
            </form>
          )}

          {/* FORM: FORGOT PASSWORD */}
          {tab === 'forgot' && (
            <form onSubmit={handleForgotPassword} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#CBD5E1', marginBottom: '6px' }}>
                  Registered Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@example.com"
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    backgroundColor: '#0F172A',
                    border: '1px solid rgba(148, 163, 184, 0.3)',
                    color: '#FFFFFF',
                    fontSize: '14px',
                    boxSizing: 'border-box',
                  }}
                />
              </div>

              <button
                type="submit"
                disabled={busy}
                style={{
                  width: '100%',
                  padding: '13px',
                  borderRadius: '14px',
                  backgroundColor: '#5B3EE8',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '14px',
                  border: 'none',
                  cursor: busy ? 'not-allowed' : 'pointer',
                  boxShadow: '0 4px 12px rgba(91, 62, 232, 0.35)',
                }}
              >
                {busy ? 'Sending Instructions...' : 'Send Recovery Link'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTab('signin');
                  setError('');
                  setSuccessNotice('');
                }}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#A78BFA',
                  fontSize: '13px',
                  cursor: 'pointer',
                  textAlign: 'center',
                }}
              >
                ← Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
