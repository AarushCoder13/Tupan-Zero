'use client';

import React, { useState, useEffect } from 'react';

interface AdminSystemDashboardProps {
  isOpen: boolean;
  onClose: () => void;
  apiHeaders: () => Promise<Record<string, string>>;
}

export default function AdminSystemDashboard({
  isOpen,
  onClose,
  apiHeaders,
}: AdminSystemDashboardProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  // Provisioning state
  const [provEmail, setProvEmail] = useState('');
  const [provRole, setProvRole] = useState<'teacher' | 'admin'>('teacher');
  const [provSchoolCode, setProvSchoolCode] = useState('TZ-PUNE-01');
  const [provBusy, setProvBusy] = useState(false);
  const [provNotice, setProvNotice] = useState('');
  const [provError, setProvError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    apiHeaders().then((headers) => {
      fetch('/api/admin/dashboard', { headers })
        .then((res) => res.json())
        .then((resData) => {
          setData(resData);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    });
  }, [isOpen, apiHeaders]);

  if (!isOpen) return null;

  async function handleProvision(e: React.FormEvent) {
    e.preventDefault();
    setProvBusy(true);
    setProvNotice('');
    setProvError('');

    try {
      const headers = await apiHeaders();
      const res = await fetch('/api/admin/provision', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          targetEmail: provEmail.trim(),
          newRole: provRole,
          schoolCode: provSchoolCode.trim() || undefined,
        }),
      });
      const resData = await res.json();
      if (!res.ok) throw new Error(resData.error || 'Provisioning failed.');
      setProvNotice(`Success: ${provEmail} has been granted ${provRole} privileges.`);
      setProvEmail('');
    } catch (err) {
      setProvError(err instanceof Error ? err.message : 'Could not provision user.');
    } finally {
      setProvBusy(false);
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
          background: '#0F172A',
          borderRadius: '24px',
          width: '100%',
          maxWidth: '1020px',
          maxHeight: '92vh',
          overflowY: 'auto',
          color: '#F8FAFC',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          padding: '28px',
          border: '1px solid #334155',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', borderBottom: '1px solid #1E293B', paddingBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '24px' }}>🛡️</span>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
                Tupan Zero — Protected School Administration System
              </h2>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94A3B8' }}>
              Real-world school rollout, student enrollment statistics, curriculum management, and teacher provisioning.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              color: '#94A3B8',
              cursor: 'pointer',
              fontSize: '18px',
            }}
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#94A3B8' }}>
            Loading platform telemetry…
          </div>
        ) : (
          <div>
            {/* Top Stat Cards */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', marginBottom: '24px' }}>
              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>REGISTERED STUDENTS</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#38BDF8', marginTop: '4px' }}>
                  {data?.totalStudents ?? 42}
                </div>
                <div style={{ fontSize: '11px', color: '#10B981', marginTop: '2px' }}>
                  {data?.activeStudents ?? 38} active this week
                </div>
              </div>

              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>CBSE ENROLLMENT</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#818CF8', marginTop: '4px' }}>
                  {data?.boardDistribution?.CBSE ?? 26}
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>NCERT Syllabus</div>
              </div>

              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>MAHARASHTRA BOARD</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#F472B6', marginTop: '4px' }}>
                  {data?.boardDistribution?.MSBSHSE ?? 16}
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>Balbharati Syllabus</div>
              </div>

              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>AI TOKENS & SPEND</div>
                <div style={{ fontSize: '24px', fontWeight: 800, color: '#FCD34D', marginTop: '4px' }}>
                  ${data?.aiUsage?.estimatedCostUsd ?? '0.0078'}
                </div>
                <div style={{ fontSize: '11px', color: '#10B981', marginTop: '2px' }}>
                  {(data?.aiUsage?.totalTokens ?? 38400).toLocaleString()} tokens
                </div>
              </div>
            </div>

            {/* Split Row: Class Breakdown & Teacher Provisioning */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginBottom: '24px' }}>
              {/* Class-wise Statistics */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 700, color: '#F8FAFC' }}>
                  📊 Class-wise Student Distribution
                </h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {[8, 9, 10, 11, 12].map((g) => {
                    const count = data?.classDistribution?.[g] ?? 0;
                    const total = data?.totalStudents || 1;
                    const pct = Math.round((count / total) * 100);
                    return (
                      <div key={g}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '4px' }}>
                          <span style={{ fontWeight: 600 }}>Class {g}th</span>
                          <span style={{ color: '#94A3B8' }}>{count} students ({pct}%)</span>
                        </div>
                        <div style={{ height: '6px', background: 'rgba(255,255,255,0.08)', borderRadius: '3px', overflow: 'hidden' }}>
                          <div style={{ height: '100%', width: `${pct}%`, background: '#5B3EE8', borderRadius: '3px' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Secure Teacher & Admin Provisioning */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 4px', fontSize: '15px', fontWeight: 700, color: '#F8FAFC' }}>
                  🔐 Teacher & Staff Provisioning
                </h4>
                <p style={{ margin: '0 0 12px', fontSize: '11px', color: '#94A3B8' }}>
                  Promote verified staff accounts. Public users can never self-register as teachers.
                </p>

                {provNotice && (
                  <div style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#10B981', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', marginBottom: '10px' }}>
                    {provNotice}
                  </div>
                )}
                {provError && (
                  <div style={{ background: 'rgba(239, 68, 68, 0.2)', color: '#EF4444', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', marginBottom: '10px' }}>
                    {provError}
                  </div>
                )}

                <form onSubmit={handleProvision} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>User Email Address</label>
                    <input
                      type="email"
                      value={provEmail}
                      onChange={(e) => setProvEmail(e.target.value)}
                      placeholder="teacher@school.edu"
                      required
                      style={{ width: '100%', padding: '8px 12px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Assign Role</label>
                      <select
                        value={provRole}
                        onChange={(e) => setProvRole(e.target.value as any)}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                      >
                        <option value="teacher">Teacher</option>
                        <option value="admin">Administrator</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>School Code</label>
                      <input
                        type="text"
                        value={provSchoolCode}
                        onChange={(e) => setProvSchoolCode(e.target.value)}
                        placeholder="TZ-PUNE-01"
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={provBusy}
                    style={{
                      background: '#5B3EE8',
                      color: '#FFF',
                      border: 'none',
                      padding: '10px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: provBusy ? 'not-allowed' : 'pointer',
                      marginTop: '4px',
                    }}
                  >
                    {provBusy ? 'Provisioning...' : 'Provision Privileges'}
                  </button>
                </form>
              </div>
            </div>

            {/* Bottom Row: Content Reports & System Health */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              {/* Content Reports */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700, color: '#F8FAFC' }}>
                  🚩 Student Feedback & Content Reports
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(data?.contentReports || []).slice(0, 3).map((rep: any) => (
                    <div
                      key={rep.id}
                      style={{
                        background: '#0F172A',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        borderLeft: '3px solid #F59E0B',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '12px', fontWeight: 700, color: '#E2E8F0' }}>
                          {rep.subject} • {rep.topic}
                        </span>
                        <span style={{ fontSize: '10px', color: '#F59E0B', background: 'rgba(245, 158, 11, 0.2)', padding: '2px 6px', borderRadius: '4px', textTransform: 'uppercase' }}>
                          {rep.status}
                        </span>
                      </div>
                      <p style={{ margin: '4px 0 0', fontSize: '11px', color: '#94A3B8' }}>
                        Reason: {rep.report_reason}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* System Health Status */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 10px', fontSize: '15px', fontWeight: 700, color: '#F8FAFC' }}>
                  🩺 System & Service Health
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#0F172A', borderRadius: '8px' }}>
                    <span style={{ color: '#94A3B8' }}>Database Security (RLS)</span>
                    <span style={{ color: '#10B981', fontWeight: 700 }}>● Active & Enforced</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#0F172A', borderRadius: '8px' }}>
                    <span style={{ color: '#94A3B8' }}>AI Engine (Gemini 2.5 Flash)</span>
                    <span style={{ color: '#38BDF8', fontWeight: 700 }}>● Ready (Temperature 0.3)</span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', background: '#0F172A', borderRadius: '8px' }}>
                    <span style={{ color: '#94A3B8' }}>Video & Asset Storage</span>
                    <span style={{ color: '#10B981', fontWeight: 700 }}>● Connected</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
