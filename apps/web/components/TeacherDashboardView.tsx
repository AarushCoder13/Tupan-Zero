'use client';

import React, { useState, useEffect } from 'react';

interface TeacherDashboardViewProps {
  isOpen: boolean;
  onClose: () => void;
  apiHeaders: () => Promise<Record<string, string>>;
}

export default function TeacherDashboardView({
  isOpen,
  onClose,
  apiHeaders,
}: TeacherDashboardViewProps) {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [recSubject, setRecSubject] = useState('Science');
  const [recChapter, setRecChapter] = useState('');
  const [recTopic, setRecTopic] = useState('');
  const [recGrade, setRecGrade] = useState(10);
  const [recNote, setRecNote] = useState('');
  const [recBusy, setRecBusy] = useState(false);
  const [recSuccess, setRecSuccess] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    apiHeaders().then((headers) => {
      fetch('/api/teacher/dashboard', { headers })
        .then((res) => res.json())
        .then((resData) => {
          setData(resData);
          setLoading(false);
        })
        .catch(() => setLoading(false));
    });
  }, [isOpen, apiHeaders]);

  if (!isOpen) return null;

  async function handleCreateRecommendation(e: React.FormEvent) {
    e.preventDefault();
    if (!recTopic || !recChapter) return;
    setRecBusy(true);
    setRecSuccess('');

    try {
      const headers = await apiHeaders();
      const res = await fetch('/api/teacher/recommend', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          board: 'CBSE',
          grade: recGrade,
          subject: recSubject,
          chapter: recChapter,
          topic: recTopic,
          customNote: recNote,
        }),
      });
      const resData = await res.json();
      if (res.ok) {
        setRecSuccess('Lesson pinned to student dashboards!');
        setRecTopic('');
        setRecNote('');
      }
    } catch {
      // Handle error
    } finally {
      setRecBusy(false);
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
          maxWidth: '960px',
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
              <span style={{ fontSize: '24px' }}>👨‍🏫</span>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
                Tupan Zero — Teacher Academic Dashboard
              </h2>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94A3B8' }}>
              Monitor authorized student performance, pin curriculum lessons, and review reported content.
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
            Loading authorized class telemetry…
          </div>
        ) : (
          <div>
            {/* Top Metrics Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '24px' }}>
              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>ASSIGNED STUDENTS</div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#38BDF8', marginTop: '4px' }}>
                  {data?.totalAssignedStudents ?? 24}
                </div>
                <div style={{ fontSize: '11px', color: '#10B981', marginTop: '2px' }}>Authorized in your classes</div>
              </div>

              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>AVERAGE COMPLETION</div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#10B981', marginTop: '4px' }}>
                  {data?.averageClassProgress ?? 68}%
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>Syllabus topics mastered</div>
              </div>

              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>ACTIVE RECOMMENDATIONS</div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#FCD34D', marginTop: '4px' }}>
                  {data?.activeRecommendations?.length ?? 1}
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>Pinned for weekly study</div>
              </div>

              <div style={{ background: '#1E293B', padding: '16px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>ACADEMIC REPORTS</div>
                <div style={{ fontSize: '26px', fontWeight: 800, color: '#F87171', marginTop: '4px' }}>
                  {data?.flaggedContentReports?.length ?? 0}
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '2px' }}>Student doubt flags</div>
              </div>
            </div>

            {/* Main Content Split: Recommend Lesson & Student Progress Feed */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              {/* Left: Pin / Recommend Lesson Form */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 700, color: '#F8FAFC' }}>
                  📌 Pin & Recommend Lesson to Students
                </h4>

                {recSuccess && (
                  <div style={{ background: 'rgba(16, 185, 129, 0.2)', color: '#10B981', padding: '8px 12px', borderRadius: '8px', fontSize: '12px', marginBottom: '12px' }}>
                    {recSuccess}
                  </div>
                )}

                <form onSubmit={handleCreateRecommendation} style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Class</label>
                      <select
                        value={recGrade}
                        onChange={(e) => setRecGrade(Number(e.target.value))}
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                      >
                        <option value={8}>Class 8th</option>
                        <option value={9}>Class 9th</option>
                        <option value={10}>Class 10th</option>
                        <option value={11}>Class 11th</option>
                        <option value={12}>Class 12th</option>
                      </select>
                    </div>

                    <div>
                      <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Subject</label>
                      <input
                        type="text"
                        value={recSubject}
                        onChange={(e) => setRecSubject(e.target.value)}
                        placeholder="e.g. Science"
                        style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                      />
                    </div>
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Chapter</label>
                    <input
                      type="text"
                      value={recChapter}
                      onChange={(e) => setRecChapter(e.target.value)}
                      placeholder="e.g. Chemical Reactions and Equations"
                      required
                      style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Topic</label>
                    <input
                      type="text"
                      value={recTopic}
                      onChange={(e) => setRecTopic(e.target.value)}
                      placeholder="e.g. Balancing Chemical Equations"
                      required
                      style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                    />
                  </div>

                  <div>
                    <label style={{ fontSize: '11px', color: '#94A3B8', fontWeight: 600 }}>Teacher's Note for Students</label>
                    <textarea
                      value={recNote}
                      onChange={(e) => setRecNote(e.target.value)}
                      placeholder="e.g. Focus on balancing steps and stoichiometry calculations."
                      rows={2}
                      style={{ width: '100%', padding: '8px', borderRadius: '8px', background: '#0F172A', color: '#FFF', border: '1px solid #334155', fontSize: '12px' }}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={recBusy}
                    style={{
                      background: '#5B3EE8',
                      color: '#FFF',
                      border: 'none',
                      padding: '10px',
                      borderRadius: '8px',
                      fontSize: '12px',
                      fontWeight: 700,
                      cursor: recBusy ? 'not-allowed' : 'pointer',
                    }}
                  >
                    {recBusy ? 'Publishing...' : 'Pin Recommendation'}
                  </button>
                </form>
              </div>

              {/* Right: Real-time Student Learning Progress Feed */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 12px', fontSize: '15px', fontWeight: 700, color: '#F8FAFC' }}>
                  📈 Recent Authorized Student Activity
                </h4>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {(data?.recentStudentProgress || []).map((st: any, i: number) => (
                    <div
                      key={i}
                      style={{
                        background: '#0F172A',
                        padding: '10px 14px',
                        borderRadius: '10px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#F1F5F9' }}>
                          {st.studentName}
                        </div>
                        <div style={{ fontSize: '11px', color: '#94A3B8' }}>
                          Class {st.grade} • {st.subject} • {st.topic}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            background: st.status === 'completed' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                            color: st.status === 'completed' ? '#10B981' : '#F59E0B',
                            padding: '2px 8px',
                            borderRadius: '4px',
                            fontSize: '10px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                          }}
                        >
                          {st.status}
                        </span>
                        {st.quiz_score !== null && st.quiz_score !== undefined && (
                          <div style={{ fontSize: '10px', color: '#38BDF8', marginTop: '2px' }}>
                            Quiz: {st.quiz_score}%
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
