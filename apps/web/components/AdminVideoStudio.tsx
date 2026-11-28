'use client';

import React, { useState, useEffect } from 'react';
import { DEFAULT_TEACHER, TeacherAvatar } from '@/lib/video-types';

interface AdminVideoStudioProps {
  isOpen: boolean;
  onClose: () => void;
  apiHeaders: () => Promise<Record<string, string>>;
}

interface AdminData {
  totalCachedVideos: number;
  totalJobs: number;
  cacheHitRate: number;
  totalTokensUsed: number;
  estimatedTotalCostUsd: number;
  recentJobs: Array<{
    id: string;
    topic: string;
    subject: string;
    grade: number;
    status: string;
    progress_pct: number;
    created_at: string;
  }>;
}

export default function AdminVideoStudio({ isOpen, onClose, apiHeaders }: AdminVideoStudioProps) {
  const [data, setData] = useState<AdminData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedGesture, setSelectedGesture] = useState<string>('pointing_board');
  const [previewTeacher, setPreviewTeacher] = useState<TeacherAvatar>(DEFAULT_TEACHER);

  useEffect(() => {
    if (!isOpen) return;
    setLoading(true);
    apiHeaders().then((headers) => {
      fetch('/api/video/admin', { headers })
        .then((res) => res.json())
        .then((resData) => {
          setData(resData);
          setLoading(false);
        })
        .catch(() => {
          setLoading(false);
        });
    });
  }, [isOpen, apiHeaders]);

  if (!isOpen) return null;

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
          border: '1px solid #334155',
          borderRadius: '24px',
          width: '100%',
          maxWidth: '920px',
          maxHeight: '90vh',
          overflowY: 'auto',
          color: '#F8FAFC',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
          padding: '28px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '24px', borderBottom: '1px solid #1E293B', paddingBottom: '16px' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span style={{ fontSize: '24px' }}>🎬</span>
              <h2 style={{ margin: 0, fontSize: '20px', fontWeight: 800 }}>
                Tupan Zero — AI Video Studio & Provider Engine
              </h2>
            </div>
            <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#94A3B8' }}>
              Monitor cached lessons, provider token usage, generation queue, and AI teacher rig assets.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: 'none',
              color: '#94A3B8',
              borderRadius: '50%',
              width: '36px',
              height: '36px',
              cursor: 'pointer',
              fontSize: '18px',
            }}
          >
            ✕
          </button>
        </div>

        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: '#94A3B8' }}>
            Loading engine telemetry…
          </div>
        ) : (
          <div>
            {/* Metric Cards Row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '16px', marginBottom: '28px' }}>
              <div style={{ background: '#1E293B', padding: '18px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>CACHED LESSON VIDEOS</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#38BDF8', marginTop: '6px' }}>
                  {data?.totalCachedVideos ?? 0}
                </div>
                <div style={{ fontSize: '11px', color: '#10B981', marginTop: '4px' }}>✓ Zero-cost replay for students</div>
              </div>

              <div style={{ background: '#1E293B', padding: '18px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>CACHE HIT RATE</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#10B981', marginTop: '6px' }}>
                  {data?.cacheHitRate ?? 100}%
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '4px' }}>Cost optimization efficiency</div>
              </div>

              <div style={{ background: '#1E293B', padding: '18px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>AI TOKENS CONSUMED</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#A78BFA', marginTop: '6px' }}>
                  {(data?.totalTokensUsed ?? 0).toLocaleString()}
                </div>
                <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '4px' }}>Google Gemini 2.5 Flash</div>
              </div>

              <div style={{ background: '#1E293B', padding: '18px', borderRadius: '16px', border: '1px solid #334155' }}>
                <div style={{ fontSize: '12px', color: '#94A3B8', fontWeight: 600 }}>TOTAL SPEND (USD)</div>
                <div style={{ fontSize: '28px', fontWeight: 800, color: '#FCD34D', marginTop: '6px' }}>
                  ${(data?.estimatedTotalCostUsd ?? 0).toFixed(4)}
                </div>
                <div style={{ fontSize: '11px', color: '#10B981', marginTop: '4px' }}>Optimized budget utilization</div>
              </div>
            </div>

            {/* Split Section: Teacher Asset Rig & Generation Queue */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
              {/* Left: Consistent Teacher Character Rig Manager */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '14px' }}>
                  <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700 }}>
                    AI Teacher Character Asset Rig
                  </h4>
                  <span style={{ fontSize: '11px', background: '#7C3AED', padding: '3px 8px', borderRadius: '6px', fontWeight: 700 }}>
                    Active Rig
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
                  <div style={{ width: '110px', height: '130px', background: '#0F172A', borderRadius: '14px', padding: '8px' }}>
                    <svg viewBox="0 0 200 240" width="100%" height="100%">
                      <ellipse cx="100" cy="100" rx="36" ry="42" fill="#F5C396" />
                      <path d="M 64 95 Q 60 55 100 52 Q 140 55 136 95 Q 128 68 100 68 Q 72 68 64 95 Z" fill="#1C1917" />
                      <rect x="73" y="87" width="22" height="16" rx="4" fill="none" stroke="#374151" strokeWidth="3" />
                      <rect x="105" y="87" width="22" height="16" rx="4" fill="none" stroke="#374151" strokeWidth="3" />
                      <line x1="95" y1="94" x2="105" y2="94" stroke="#374151" strokeWidth="3" />
                      <circle cx="83" cy="95" r="3.5" fill="#1C1917" />
                      <circle cx="115" cy="95" r="3.5" fill="#1C1917" />
                      <path d="M 92 120 Q 100 128 108 120" stroke="#991B1B" strokeWidth="2.5" fill="none" />
                      <path d="M 50 170 Q 100 160 150 170 L 165 240 L 35 240 Z" fill={previewTeacher.jacketColor} />
                      <polygon points="98,172 102,172 106,215 100,222 94,215" fill={previewTeacher.accentColor} />
                      <circle cx="74" cy="198" r="6" fill="#FCD34D" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: '15px', fontWeight: 800 }}>{previewTeacher.displayName}</div>
                    <div style={{ fontSize: '12px', color: '#94A3B8' }}>{previewTeacher.title}</div>
                    <div style={{ fontSize: '11px', color: '#38BDF8', marginTop: '4px' }}>
                      Uniform: Navy Blazer with Gold Tupan Zero Crest
                    </div>
                    <div style={{ fontSize: '11px', color: '#10B981', marginTop: '2px' }}>
                      Languages: English (CBSE), Hindi (NCERT)
                    </div>
                  </div>
                </div>

                <div style={{ marginTop: '16px' }}>
                  <div style={{ fontSize: '11px', color: '#94A3B8', marginBottom: '6px', fontWeight: 600 }}>TEST GESTURE ANIMATION:</div>
                  <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                    {['welcome', 'pointing_board', 'explaining', 'thinking', 'celebrating'].map((g) => (
                      <button
                        key={g}
                        onClick={() => setSelectedGesture(g)}
                        style={{
                          background: selectedGesture === g ? '#7C3AED' : 'rgba(255,255,255,0.06)',
                          border: 'none',
                          color: selectedGesture === g ? '#FFF' : '#94A3B8',
                          padding: '4px 10px',
                          borderRadius: '6px',
                          fontSize: '11px',
                          cursor: 'pointer',
                        }}
                      >
                        {g}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right: Video Generation Jobs Queue */}
              <div style={{ background: '#1E293B', borderRadius: '18px', padding: '20px', border: '1px solid #334155' }}>
                <h4 style={{ margin: '0 0 14px', fontSize: '15px', fontWeight: 700 }}>
                  Recent Generation Jobs & Queue
                </h4>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {(data?.recentJobs || []).slice(0, 4).map((job) => (
                    <div
                      key={job.id}
                      style={{
                        background: '#0F172A',
                        padding: '12px 14px',
                        borderRadius: '12px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 700 }}>{job.topic}</div>
                        <div style={{ fontSize: '11px', color: '#94A3B8' }}>
                          Class {job.grade} • {job.subject}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span
                          style={{
                            background: job.status === 'completed' ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.2)',
                            color: job.status === 'completed' ? '#10B981' : '#F59E0B',
                            padding: '3px 8px',
                            borderRadius: '6px',
                            fontSize: '10px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                          }}
                        >
                          {job.status}
                        </span>
                        <div style={{ fontSize: '10px', color: '#64748B', marginTop: '2px' }}>
                          {job.progress_pct}%
                        </div>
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
