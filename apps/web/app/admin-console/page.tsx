'use client';

import React, { useEffect, useState } from 'react';

interface StudentRow {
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
  daysPresent: number;
  attendanceDates: string[];
  presentToday: boolean;
}

interface DailyRow {
  date: string;
  uniqueStudents: number;
  totalStudySeconds: number;
  logins: number;
}

interface AdminPayload {
  source: string;
  summary: {
    totalStudents: number;
    activeToday: number;
    totalStudySeconds: number;
    totalEvents: number;
  };
  students: StudentRow[];
  dailyAttendance: DailyRow[];
}

function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.round(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${rem}s`;
  return `${rem}s`;
}

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

export default function HiddenAdminConsolePage() {
  const [adminKey, setAdminKey] = useState('');
  const [unlockedKey, setUnlockedKey] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [data, setData] = useState<AdminPayload | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem('tz_admin_key');
      if (saved) {
        setUnlockedKey(saved);
        fetchDashboard(saved);
      }
    } catch {}
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fetchDashboard(keyToUse: string) {
    setBusy(true);
    setError('');
    try {
      const res = await fetch('/api/admin/activity', {
        headers: { 'x-admin-key': keyToUse },
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not load admin dashboard.');
      setData(json);
      setUnlockedKey(keyToUse);
      try {
        sessionStorage.setItem('tz_admin_key', keyToUse);
      } catch {}
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Access denied.');
      setData(null);
    } finally {
      setBusy(false);
    }
  }

  function handleLock() {
    try {
      sessionStorage.removeItem('tz_admin_key');
    } catch {}
    setUnlockedKey('');
    setAdminKey('');
    setData(null);
  }

  if (!data) {
    return (
      <main
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '20px',
          background: 'linear-gradient(135deg, #FFF7F0 0%, #F5F0FF 100%)',
          fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        }}
      >
        <div
          style={{
            width: '100%',
            maxWidth: '400px',
            background: '#FFFFFF',
            border: '1.5px solid #E9D5FF',
            borderRadius: '24px',
            padding: '28px',
            boxShadow: '0 16px 40px rgba(109, 40, 217, 0.12)',
          }}
        >
          <h1 style={{ margin: '0 0 6px', fontSize: '20px', color: '#1F1426' }}>
            Admin Access
          </h1>
          <p style={{ margin: '0 0 18px', fontSize: '13px', color: '#6F5F73' }}>
            Enter your private admin key to view logins, study activity, duration, and daily attendance.
          </p>
          {error && (
            <div
              style={{
                marginBottom: '14px',
                padding: '10px 12px',
                borderRadius: '12px',
                background: '#FEF2F2',
                border: '1px solid #FECACA',
                color: '#B91C1C',
                fontSize: '12.5px',
              }}
            >
              {error}
            </div>
          )}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (adminKey.trim()) fetchDashboard(adminKey.trim());
            }}
            style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}
          >
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Enter ADMIN_ACCESS_KEY"
              style={{
                height: '44px',
                padding: '0 14px',
                borderRadius: '12px',
                border: '1.5px solid #E7D3C5',
                fontSize: '14px',
                color: '#1F1426',
                outline: 'none',
              }}
            />
            <button
              type="submit"
              disabled={busy || !adminKey.trim()}
              style={{
                height: '44px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #6D28D9 0%, #C026D3 100%)',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '14px',
                border: 'none',
                cursor: 'pointer',
                opacity: busy || !adminKey.trim() ? 0.6 : 1,
              }}
            >
              {busy ? 'Unlocking…' : 'Unlock Dashboard'}
            </button>
          </form>
        </div>
      </main>
    );
  }

  return (
    <main
      style={{
        minHeight: '100vh',
        padding: '24px 16px 48px',
        background: 'linear-gradient(180deg, #FFF7F0 0%, #FAF5FF 100%)',
        fontFamily: "'Plus Jakarta Sans', system-ui, sans-serif",
        color: '#29202D',
      }}
    >
      <div style={{ maxWidth: '1080px', margin: '0 auto' }}>
        <header
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
            marginBottom: '20px',
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: '24px', color: '#1F1426' }}>
              Tupan Zero · Private Admin Console
            </h1>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#6F5F73' }}>
              Data source: <strong>{data.source}</strong> · Hidden from students &amp; navigation.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              onClick={() => fetchDashboard(unlockedKey)}
              style={{
                padding: '9px 14px',
                borderRadius: '12px',
                background: '#FFFFFF',
                border: '1.5px solid #E9D5FF',
                color: '#6D28D9',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              ↺ Refresh
            </button>
            <button
              type="button"
              onClick={handleLock}
              style={{
                padding: '9px 14px',
                borderRadius: '12px',
                background: '#6D28D9',
                border: 'none',
                color: '#FFFFFF',
                fontWeight: 700,
                fontSize: '13px',
                cursor: 'pointer',
              }}
            >
              Lock
            </button>
          </div>
        </header>

        {/* KPI Cards */}
        <section
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
            gap: '12px',
            marginBottom: '22px',
          }}
        >
          {[
            { label: 'Total Students', value: data.summary.totalStudents, accent: '#6D28D9' },
            { label: 'Present Today', value: data.summary.activeToday, accent: '#10B981' },
            { label: 'Total Study Time', value: formatDuration(data.summary.totalStudySeconds), accent: '#F97316' },
            { label: 'Logged Events', value: data.summary.totalEvents, accent: '#C026D3' },
          ].map((kpi) => (
            <div
              key={kpi.label}
              style={{
                background: '#FFFFFF',
                border: '1.5px solid #F2E4DC',
                borderRadius: '18px',
                padding: '16px',
                boxShadow: '0 6px 18px rgba(109, 40, 217, 0.06)',
              }}
            >
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#6F5F73' }}>{kpi.label}</div>
              <div style={{ fontSize: '26px', fontWeight: 800, color: kpi.accent, marginTop: '4px' }}>
                {kpi.value}
              </div>
            </div>
          ))}
        </section>

        {/* Student Logins, Topics & Study Time */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #F2E4DC',
            borderRadius: '20px',
            padding: '18px',
            marginBottom: '20px',
            overflowX: 'auto',
          }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: '17px', color: '#1F1426' }}>
            Students · Logins, Topics Studied &amp; Time
          </h2>
          {data.students.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13px', color: '#6F5F73' }}>
              No activity recorded yet. Once students log in or open a lesson, they will appear here.
            </p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '640px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1.5px solid #F2E4DC', color: '#6F5F73' }}>
                  <th style={{ padding: '10px 8px' }}>Student</th>
                  <th style={{ padding: '10px 8px' }}>Class / Board</th>
                  <th style={{ padding: '10px 8px' }}>Attendance</th>
                  <th style={{ padding: '10px 8px' }}>Study Time</th>
                  <th style={{ padding: '10px 8px' }}>Last Login</th>
                  <th style={{ padding: '10px 8px' }}>What They Studied</th>
                </tr>
              </thead>
              <tbody>
                {data.students.map((s) => (
                  <tr key={s.email + s.studentId} style={{ borderBottom: '1px solid #F5E8E0', verticalAlign: 'top' }}>
                    <td style={{ padding: '10px 8px' }}>
                      <strong>{s.name}</strong>
                      <div style={{ fontSize: '11.5px', color: '#6F5F73' }}>{s.email}</div>
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      Class {s.grade} · {s.board}
                    </td>
                    <td style={{ padding: '10px 8px' }}>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '3px 9px',
                          borderRadius: '999px',
                          fontSize: '11px',
                          fontWeight: 700,
                          background: s.presentToday ? '#ECFDF5' : '#FEF3C7',
                          color: s.presentToday ? '#065F46' : '#92400E',
                        }}
                      >
                        {s.presentToday ? '✓ Present Today' : 'Absent Today'}
                      </span>
                      <div style={{ fontSize: '11px', color: '#6F5F73', marginTop: '3px' }}>
                        {s.daysPresent} day{s.daysPresent !== 1 ? 's' : ''} total · {s.loginCount} login{s.loginCount !== 1 ? 's' : ''}
                      </div>
                    </td>
                    <td style={{ padding: '10px 8px', fontWeight: 700, color: '#6D28D9' }}>
                      {formatDuration(s.totalStudySeconds)}
                    </td>
                    <td style={{ padding: '10px 8px', fontSize: '12px', color: '#6F5F73' }}>
                      {formatTime(s.lastLogin)}
                    </td>
                    <td style={{ padding: '10px 8px', fontSize: '12px', maxWidth: '280px' }}>
                      {s.topicsStudied.length > 0 ? s.topicsStudied.join(' · ') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>

        {/* Daily Attendance Breakdown */}
        <section
          style={{
            background: '#FFFFFF',
            border: '1.5px solid #F2E4DC',
            borderRadius: '20px',
            padding: '18px',
            overflowX: 'auto',
          }}
        >
          <h2 style={{ margin: '0 0 12px', fontSize: '17px', color: '#1F1426' }}>
            Daily Attendance
          </h2>
          {data.dailyAttendance.length === 0 ? (
            <p style={{ margin: 0, fontSize: '13px', color: '#6F5F73' }}>No attendance days recorded yet.</p>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', minWidth: '420px' }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1.5px solid #F2E4DC', color: '#6F5F73' }}>
                  <th style={{ padding: '10px 8px' }}>Date</th>
                  <th style={{ padding: '10px 8px' }}>Unique Students</th>
                  <th style={{ padding: '10px 8px' }}>Logins</th>
                  <th style={{ padding: '10px 8px' }}>Total Study Time</th>
                </tr>
              </thead>
              <tbody>
                {data.dailyAttendance.map((d) => (
                  <tr key={d.date} style={{ borderBottom: '1px solid #F5E8E0' }}>
                    <td style={{ padding: '10px 8px', fontWeight: 700 }}>{d.date}</td>
                    <td style={{ padding: '10px 8px' }}>{d.uniqueStudents}</td>
                    <td style={{ padding: '10px 8px' }}>{d.logins}</td>
                    <td style={{ padding: '10px 8px', color: '#F97316', fontWeight: 700 }}>
                      {formatDuration(d.totalStudySeconds)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </main>
  );
}
