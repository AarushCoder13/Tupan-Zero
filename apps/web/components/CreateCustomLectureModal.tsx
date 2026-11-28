'use client';

import React, { useState } from 'react';
import type { FormEvent } from 'react';
import type { VideoLessonPayload } from '@/lib/video-types';

export interface OwnLecture {
  id: string;
  topic: string;
  subject: string;
  chapter: string;
  grade: number;
  board: string;
  created_at: string;
  videoLesson?: VideoLessonPayload;
}

interface CreateCustomLectureModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultGrade?: number;
  defaultBoard?: string;
  apiHeaders: () => Promise<Record<string, string>>;
  onCreated: (lecture: OwnLecture) => void;
}

const COMMON_SUBJECTS = [
  'Science',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'English',
  'Social Science',
  'History',
  'Geography',
  'Economics',
  'Computer Science',
  'General Knowledge',
];

export default function CreateCustomLectureModal({
  isOpen,
  onClose,
  defaultGrade = 10,
  defaultBoard = 'CBSE',
  apiHeaders,
  onCreated,
}: CreateCustomLectureModalProps) {
  const [topic, setTopic] = useState('');
  const [subject, setSubject] = useState('Science');
  const [customSubject, setCustomSubject] = useState('');
  const [grade, setGrade] = useState<number>(defaultGrade);
  const [board, setBoard] = useState<string>(defaultBoard);
  const [focusArea, setFocusArea] = useState('');

  const [busy, setBusy] = useState(false);
  const [statusStep, setStatusStep] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const actualSubject = subject === 'Other' ? (customSubject.trim() || 'General Science') : subject;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const cleanTopic = topic.trim();
    if (!cleanTopic) {
      setError('Please enter a lecture topic title.');
      return;
    }

    setBusy(true);
    setError('');
    setStatusStep('Initializing AI Teacher Studio…');

    try {
      setStatusStep('Synthesizing blackboard curriculum, teacher gestures & formulas…');

      const headers = await apiHeaders();
      const body = {
        grade,
        board,
        subject: actualSubject,
        chapter: cleanTopic,
        topic: cleanTopic,
        focus: focusArea.trim() || undefined,
      };

      const res = await fetch('/api/video/generate', {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (!res.ok || !data.lessonVideo) {
        throw new Error(data.error || data.message || 'Could not generate the custom video lecture.');
      }

      setStatusStep('Saving to your "Own Lectures" category…');

      const newLecture: OwnLecture = {
        id: `own_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        topic: cleanTopic,
        subject: actualSubject,
        chapter: cleanTopic,
        grade,
        board,
        created_at: new Date().toISOString(),
        videoLesson: data.lessonVideo,
      };

      // Save to localStorage for persistence
      try {
        const raw = localStorage.getItem('tupan_own_lectures');
        const list: OwnLecture[] = raw ? JSON.parse(raw) : [];
        const filtered = list.filter((l) => l.topic.toLowerCase() !== cleanTopic.toLowerCase());
        const updated = [newLecture, ...filtered];
        localStorage.setItem('tupan_own_lectures', JSON.stringify(updated));
      } catch {}

      onCreated(newLecture);
      onClose();
    } catch (err: any) {
      setError(err?.message || 'Something went wrong while generating the lecture. Please try again.');
    } finally {
      setBusy(false);
      setStatusStep('');
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(15, 23, 42, 0.75)',
        backdropFilter: 'blur(8px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div
        style={{
          background: '#FFFFFF',
          borderRadius: '24px',
          width: '100%',
          maxWidth: '560px',
          padding: '32px',
          boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
          position: 'relative',
          overflow: 'hidden',
          border: '1px solid #E2E8F0',
        }}
      >
        {/* Header Ribbon */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div
              style={{
                width: '42px',
                height: '42px',
                borderRadius: '12px',
                background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
                display: 'grid',
                placeItems: 'center',
                color: '#FFFFFF',
                fontSize: '20px',
              }}
            >
              🎓
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '19px', fontWeight: 800, color: '#0F172A' }}>
                Create Custom AI Lecture
              </h3>
              <span style={{ fontSize: '12px', color: '#64748B' }}>
                Stored in your dedicated <strong>"Own Lectures"</strong> category
              </span>
            </div>
          </div>

          {!busy && (
            <button
              onClick={onClose}
              style={{
                background: '#F1F5F9',
                border: 'none',
                width: '32px',
                height: '32px',
                borderRadius: '50%',
                fontSize: '16px',
                color: '#64748B',
                cursor: 'pointer',
                display: 'grid',
                placeItems: 'center',
              }}
            >
              ✕
            </button>
          )}
        </div>

        <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, margin: '0 0 20px' }}>
          Have a topic that isn&apos;t in your syllabus or school curriculum? Tell Professor Tupan what you want to learn.
          He will compose an interactive 3D video lecture complete with whiteboard diagrams and spoken explanations.
        </p>

        {error && (
          <div
            style={{
              padding: '12px 14px',
              background: '#FEF2F2',
              border: '1px solid #FCA5A5',
              borderRadius: '10px',
              color: '#B91C1C',
              fontSize: '13px',
              marginBottom: '16px',
            }}
          >
            ⚠️ {error}
          </div>
        )}

        {busy ? (
          <div style={{ padding: '36px 16px', textAlign: 'center' }}>
            <div
              style={{
                width: '54px',
                height: '54px',
                borderRadius: '50%',
                border: '4px solid #E2E8F0',
                borderTopColor: '#7C3AED',
                animation: 'spin 1s linear infinite',
                margin: '0 auto 20px',
              }}
            />
            <h4 style={{ margin: '0 0 8px', color: '#0F172A', fontSize: '16px' }}>
              Synthesizing Your AI Lecture…
            </h4>
            <p style={{ margin: 0, fontSize: '13px', color: '#7C3AED', fontWeight: 600 }}>
              {statusStep || 'Generating pedagogical scenes and blackboard formulas…'}
            </p>
            <span style={{ display: 'block', fontSize: '11px', color: '#94A3B8', marginTop: '12px' }}>
              Professor Tupan is structuring the blackboard notes and vocal delivery.
            </span>
            <style jsx>{`
              @keyframes spin {
                from {
                  transform: rotate(0deg);
                }
                to {
                  transform: rotate(360deg);
                }
              }
            `}</style>
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Topic Input */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Lecture Topic Title <span style={{ color: '#EF4444' }}>*</span>
              </label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g., Quantum Tunneling, Integration Tricks, French Revolution, AI Basics"
                required
                style={{
                  width: '100%',
                  padding: '11px 14px',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  fontSize: '14px',
                  color: '#0F172A',
                  outline: 'none',
                  boxSizing: 'border-box',
                }}
              />
            </div>

            {/* Subject & Class Selection */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Subject
                </label>
                <select
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    color: '#0F172A',
                    background: '#FFFFFF',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                >
                  {COMMON_SUBJECTS.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="Other">Other / Custom</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Grade / Class
                </label>
                <select
                  value={grade}
                  onChange={(e) => setGrade(Number(e.target.value))}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    color: '#0F172A',
                    background: '#FFFFFF',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                >
                  {[6, 7, 8, 9, 10, 11, 12].map((g) => (
                    <option key={g} value={g}>
                      Class {g}th
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {subject === 'Other' && (
              <div>
                <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                  Custom Subject Name
                </label>
                <input
                  type="text"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  placeholder="e.g. Robotics, Astronomy, Psychology"
                  style={{
                    width: '100%',
                    padding: '10px 14px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            )}

            {/* Focus area or specific questions */}
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '6px' }}>
                Key Focus / Doubts (Optional)
              </label>
              <textarea
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                placeholder="e.g. Explain step-by-step with visual diagrams and numerical formulas for exam preparation."
                rows={2}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  borderRadius: '10px',
                  border: '1px solid #CBD5E1',
                  fontSize: '13px',
                  fontFamily: 'inherit',
                  outline: 'none',
                  boxSizing: 'border-box',
                  resize: 'none',
                }}
              />
            </div>

            {/* Submit Buttons */}
            <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
              <button
                type="button"
                onClick={onClose}
                style={{
                  flex: '1',
                  padding: '11px',
                  borderRadius: '12px',
                  border: '1px solid #CBD5E1',
                  background: '#F8FAFC',
                  color: '#475569',
                  fontSize: '13px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>
              <button
                type="submit"
                style={{
                  flex: '2',
                  padding: '11px',
                  borderRadius: '12px',
                  border: 'none',
                  background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(124, 58, 237, 0.3)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                }}
              >
                <span>✨</span>
                <span>Generate & Save Lecture</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
