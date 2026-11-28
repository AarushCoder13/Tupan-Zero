'use client';

import React, { useState } from 'react';
import { BOARDS, BoardName, StreamName } from '@/lib/course-catalog';
import { getSupabaseBrowser } from '@/lib/supabase-browser';

interface SchoolAuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (user: any) => void;
  initialMode?: 'signin' | 'signup' | 'forgot';
}

export default function SchoolAuthModal({
  isOpen,
  onClose,
  onSuccess,
  initialMode = 'signin',
}: SchoolAuthModalProps) {
  const [mode, setMode] = useState<'signin' | 'signup' | 'forgot' | 'verification_sent' | 'reset_sent'>(initialMode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [successNotice, setSuccessNotice] = useState('');

  // Form Fields
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [grade, setGrade] = useState<number>(10);
  const [board, setBoard] = useState<BoardName>('CBSE');
  const [preferredLanguage, setPreferredLanguage] = useState<string>('English');
  const [stream, setStream] = useState<StreamName>('Science');
  const [parentConsent, setParentConsent] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);

  if (!isOpen) return null;

  async function handleAuthSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSuccessNotice('');
    setBusy(true);

    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setError('Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local.');
      setBusy(false);
      return;
    }

    try {
      if (mode === 'signup') {
        if (!parentConsent) {
          throw new Error('Parental or guardian consent is required for students under 18.');
        }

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
              stream: (grade === 11 || grade === 12) ? stream : null,
            },
          },
        });

        if (signUpError) throw signUpError;

        if (data.user && !data.session) {
          // Attempt immediate sign-in in case email confirmation is turned off in Supabase
          try {
            const { data: loginData } = await supabase.auth.signInWithPassword({
              email: email.trim(),
              password,
            });
            if (loginData?.user && loginData.session) {
              onSuccess(loginData.user);
              onClose();
              return;
            }
          } catch {}

          setMode('verification_sent');
        } else if (data.user && data.session) {
          onSuccess(data.user);
          onClose();
        }
      } else if (mode === 'signin') {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });

        if (signInError) throw signInError;
        if (data.user) {
          onSuccess(data.user);
          onClose();
        }
      } else if (mode === 'forgot') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: typeof window !== 'undefined' ? `${window.location.origin}/#reset-password` : undefined,
        });

        if (resetError) throw resetError;
        setMode('reset_sent');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication process failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(6px)',
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '24px',
          width: '100%',
          maxWidth: mode === 'signup' ? '560px' : '440px',
          maxHeight: '92vh',
          overflowY: 'auto',
          color: '#0F172A',
          boxShadow: '0 25px 50px -12px rgba(91, 62, 232, 0.25)',
          padding: '32px',
          position: 'relative',
        }}
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute',
            top: '20px',
            right: '20px',
            background: '#F1F4FD',
            border: 'none',
            borderRadius: '50%',
            width: '32px',
            height: '32px',
            cursor: 'pointer',
            fontSize: '16px',
            color: '#64748B',
          }}
        >
          ✕
        </button>

        {/* Brand Header */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #6C5CE7 0%, #8E44AD 100%)',
              color: '#FFF',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontWeight: 900,
              fontSize: '18px',
              marginBottom: '10px',
            }}
          >
            TZ
          </div>
          <h2 style={{ margin: '0 0 6px', fontSize: '20px', fontWeight: 800, color: '#0F1222' }}>
            {mode === 'signin' && 'Welcome Back to Tupan Zero'}
            {mode === 'signup' && 'Student Self-Registration'}
            {mode === 'forgot' && 'Reset Your Password'}
            {mode === 'verification_sent' && 'Check Your Email'}
            {mode === 'reset_sent' && 'Password Reset Link Sent'}
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#626A84' }}>
            {mode === 'signin' && 'Sign in to access your course syllabus, AI teacher, and personal notes.'}
            {mode === 'signup' && 'Create your student learner account. Strictly syllabus-aligned.'}
            {mode === 'forgot' && 'Enter your student email address to receive password reset instructions.'}
            {mode === 'verification_sent' && `We sent a confirmation link to ${email}.`}
            {mode === 'reset_sent' && `We sent a secure password recovery link to ${email}.`}
          </p>
        </div>

        {/* Error Notice */}
        {error && (
          <div
            style={{
              background: '#FFF0F0',
              border: '1px solid #FFCDCD',
              borderRadius: '12px',
              padding: '10px 14px',
              color: '#E02424',
              fontSize: '12px',
              marginBottom: '16px',
            }}
          >
            {error}
          </div>
        )}

        {/* Success Notice */}
        {successNotice && (
          <div
            style={{
              background: '#ECFDF5',
              border: '1px solid #A7F3D0',
              borderRadius: '12px',
              padding: '10px 14px',
              color: '#065F46',
              fontSize: '12px',
              marginBottom: '16px',
            }}
          >
            {successNotice}
          </div>
        )}

        {/* Verification Sent Confirmation State */}
        {mode === 'verification_sent' ? (
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>📬</div>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.6, marginBottom: '20px' }}>
              Please check your inbox at <strong>{email}</strong> and tap the verification link to activate your student account.
            </p>
            <button
              onClick={() => setMode('signin')}
              style={{
                background: '#5B3EE8',
                color: '#FFF',
                padding: '12px 24px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              Return to Sign In
            </button>
          </div>
        ) : mode === 'reset_sent' ? (
          <div style={{ textAlign: 'center', padding: '16px 0' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>🔑</div>
            <p style={{ fontSize: '14px', color: '#334155', lineHeight: 1.6, marginBottom: '20px' }}>
              Follow the instructions in your email to reset your password.
            </p>
            <button
              onClick={() => setMode('signin')}
              style={{
                background: '#5B3EE8',
                color: '#FFF',
                padding: '12px 24px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '14px',
                cursor: 'pointer',
                width: '100%',
              }}
            >
              Back to Sign In
            </button>
          </div>
        ) : (
          /* Form Elements */
          <form onSubmit={handleAuthSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Full Name (Sign Up only) */}
            {mode === 'signup' && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                  Student Full Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Aarav Sharma"
                  required
                  style={{
                    width: '100%',
                    padding: '11px 14px',
                    borderRadius: '12px',
                    border: '1px solid #D5DCF7',
                    fontSize: '13px',
                    outline: 'none',
                  }}
                />
              </div>
            )}

            {/* Email Address */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Email Address *
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@school.edu or personal email"
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '12px',
                  border: '1px solid #D5DCF7',
                  fontSize: '13px',
                  outline: 'none',
                }}
              />
            </div>

            {/* Password (Sign In & Sign Up) */}
            {mode !== 'forgot' && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '5px' }}>
                  <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                    Password *
                  </label>
                  {mode === 'signin' && (
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      style={{ fontSize: '11px', color: '#5B3EE8', fontWeight: 600 }}
                    >
                      Forgot password?
                    </button>
                  )}
                </div>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    minLength={6}
                    required
                    style={{
                      width: '100%',
                      padding: '11px 40px 11px 14px',
                      borderRadius: '12px',
                      border: '1px solid #D5DCF7',
                      fontSize: '13px',
                      outline: 'none',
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
                      fontSize: '14px',
                      color: '#94A3B8',
                    }}
                  >
                    {showPassword ? '👁️' : '🔒'}
                  </button>
                </div>
              </div>
            )}

            {/* Sign-Up Specific Fields: Board, Class, Language, Stream, School Code */}
            {mode === 'signup' && (
              <>
                {/* Board Selection (CBSE vs Maharashtra State Board) */}
                <div>
                  <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                    Education Board * (Independent Curriculum)
                  </label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    {BOARDS.map((b) => (
                      <button
                        type="button"
                        key={b.id}
                        onClick={() => setBoard(b.id)}
                        style={{
                          padding: '12px',
                          borderRadius: '12px',
                          border: board === b.id ? '2px solid #5B3EE8' : '1px solid #E2E8F0',
                          background: board === b.id ? '#F3F0FF' : '#FFFFFF',
                          textAlign: 'left',
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ fontSize: '16px', marginBottom: '4px' }}>{b.icon}</div>
                        <div style={{ fontSize: '12px', fontWeight: 800, color: board === b.id ? '#5B3EE8' : '#0F172A' }}>
                          {b.name}
                        </div>
                        <div style={{ fontSize: '10px', color: '#64748B', marginTop: '2px' }}>
                          {b.subtitle}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Class Selection & Preferred Language */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                      Class / Grade *
                    </label>
                    <select
                      value={grade}
                      onChange={(e) => setGrade(Number(e.target.value))}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '12px',
                        border: '1px solid #D5DCF7',
                        fontSize: '13px',
                        background: '#FFFFFF',
                      }}
                    >
                      <option value={8}>Class 8th</option>
                      <option value={9}>Class 9th</option>
                      <option value={10}>Class 10th (Board)</option>
                      <option value={11}>Class 11th</option>
                      <option value={12}>Class 12th (Board)</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                      Teaching Language *
                    </label>
                    <select
                      value={preferredLanguage}
                      onChange={(e) => setPreferredLanguage(e.target.value)}
                      style={{
                        width: '100%',
                        padding: '10px 12px',
                        borderRadius: '12px',
                        border: '1px solid #D5DCF7',
                        fontSize: '13px',
                        background: '#FFFFFF',
                      }}
                    >
                      <option value="English">English</option>
                      <option value="Hindi">Hindi (हिंदी)</option>
                      <option value="Marathi">Marathi (मराठी)</option>
                    </select>
                  </div>
                </div>

                {/* Stream (Classes 11 & 12 only) */}
                {(grade === 11 || grade === 12) && (
                  <div>
                    <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                      Academic Stream *
                    </label>
                    <div style={{ display: 'flex', gap: '10px' }}>
                      {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                        <button
                          type="button"
                          key={st}
                          onClick={() => setStream(st)}
                          style={{
                            flex: 1,
                            padding: '9px',
                            borderRadius: '10px',
                            border: stream === st ? '2px solid #5B3EE8' : '1px solid #D5DCF7',
                            background: stream === st ? '#F3F0FF' : '#FFF',
                            color: stream === st ? '#5B3EE8' : '#334155',
                            fontWeight: 700,
                            fontSize: '12px',
                          }}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Consent & Privacy Notice */}
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', marginTop: '4px' }}>
                  <input
                    type="checkbox"
                    id="parent-consent"
                    checked={parentConsent}
                    onChange={(e) => setParentConsent(e.target.checked)}
                    style={{ marginTop: '3px' }}
                  />
                  <label htmlFor="parent-consent" style={{ fontSize: '11px', color: '#64748B', lineHeight: 1.4 }}>
                    I confirm that I have parental or guardian consent to use Tupan Zero for academic study under the{' '}
                    <button
                      type="button"
                      onClick={() => setPrivacyModalOpen(true)}
                      style={{ color: '#5B3EE8', textDecoration: 'underline', fontWeight: 600 }}
                    >
                      Student Privacy Notice
                    </button>
                    .
                  </label>
                </div>
              </>
            )}

            {/* Submit Button */}
            <button
              type="submit"
              disabled={busy}
              style={{
                background: busy ? '#94A3B8' : 'linear-gradient(135deg, #5B3EE8 0%, #7C3AED 100%)',
                color: '#FFFFFF',
                padding: '13px',
                borderRadius: '12px',
                fontSize: '14px',
                fontWeight: 800,
                cursor: busy ? 'not-allowed' : 'pointer',
                marginTop: '6px',
                boxShadow: '0 8px 20px -4px rgba(91, 62, 232, 0.4)',
              }}
            >
              {busy ? 'Please wait…' : mode === 'signin' ? 'Sign In to Tupan Zero' : mode === 'signup' ? 'Complete Student Registration' : 'Send Reset Link'}
            </button>

            {/* Switch Mode Links */}
            <div style={{ textAlign: 'center', marginTop: '10px' }}>
              {mode === 'signin' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setError('');
                  }}
                  style={{ fontSize: '12px', color: '#5B3EE8', fontWeight: 600 }}
                >
                  New student? Register for free ➔
                </button>
              )}
              {mode === 'signup' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                  style={{ fontSize: '12px', color: '#5B3EE8', fontWeight: 600 }}
                >
                  Already have an account? Sign In ➔
                </button>
              )}
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                  }}
                  style={{ fontSize: '12px', color: '#5B3EE8', fontWeight: 600 }}
                >
                  Remembered your password? Back to Sign In
                </button>
              )}
            </div>
          </form>
        )}

        {/* Student Privacy Policy Modal */}
        {privacyModalOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.6)',
              zIndex: 10000,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
          >
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '20px',
                padding: '24px',
                maxWidth: '480px',
                color: '#1E293B',
              }}
            >
              <h3 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 800 }}>
                Tupan Zero Student Privacy Notice
              </h3>
              <p style={{ fontSize: '12px', color: '#475569', lineHeight: 1.6, marginBottom: '14px' }}>
                We collect only minimal educational information: your name, email, board, and grade. Your study progress and personal notes are completely private and never shared with advertisers or third parties. AI interactions are strictly educational.
              </p>
              <button
                type="button"
                onClick={() => setPrivacyModalOpen(false)}
                style={{
                  background: '#5B3EE8',
                  color: '#FFF',
                  padding: '8px 16px',
                  borderRadius: '8px',
                  fontWeight: 700,
                  fontSize: '12px',
                  cursor: 'pointer',
                  width: '100%',
                }}
              >
                Close Notice
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
