'use client';

import React, { useState } from 'react';

interface ContentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  topic: string;
  subject: string;
  chapter: string;
  grade: number;
  board: string;
  apiHeaders: () => Promise<Record<string, string>>;
}

export default function ContentReportModal({
  isOpen,
  onClose,
  topic,
  subject,
  chapter,
  grade,
  board,
  apiHeaders,
}: ContentReportModalProps) {
  const [contentType, setContentType] = useState<'lesson' | 'quiz' | 'video'>('lesson');
  const [reason, setReason] = useState('Typo or scientific inaccuracy');
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setSuccess('');

    try {
      const headers = await apiHeaders();
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          board,
          grade,
          subject,
          chapter,
          topic,
          contentType,
          reportReason: reason,
          details,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Submission failed.');

      setSuccess('Thank you! Your feedback has been sent for teacher and academic review.');
      setTimeout(() => {
        onClose();
      }, 1800);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.65)',
        backdropFilter: 'blur(4px)',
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
          width: '100%',
          maxWidth: '460px',
          padding: '24px',
          color: '#0F172A',
          boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 800 }}>
            🚩 Report Academic Content
          </h3>
          <button
            onClick={onClose}
            style={{
              background: '#F1F5F9',
              border: 'none',
              borderRadius: '50%',
              width: '28px',
              height: '28px',
              cursor: 'pointer',
              color: '#64748B',
            }}
          >
            ✕
          </button>
        </div>

        <p style={{ margin: '0 0 14px', fontSize: '12px', color: '#64748B' }}>
          Reporting topic: <strong>{topic}</strong> (Class {grade} {subject} • {board})
        </p>

        {success ? (
          <div style={{ background: '#ECFDF5', color: '#065F46', padding: '12px', borderRadius: '10px', fontSize: '13px', textAlign: 'center' }}>
            ✓ {success}
          </div>
        ) : (
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {error && (
              <div style={{ background: '#FFF0F0', color: '#E02424', padding: '8px 12px', borderRadius: '8px', fontSize: '12px' }}>
                {error}
              </div>
            )}

            <div>
              <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Content Element
              </label>
              <select
                value={contentType}
                onChange={(e) => setContentType(e.target.value as any)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              >
                <option value="lesson">Lesson Explanation / Definitions</option>
                <option value="quiz">Concept Check Quiz Question / Answer</option>
                <option value="video">AI Teacher Video Lecture / Diagram</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Reason for Report
              </label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '13px' }}
              >
                <option value="Typo or scientific inaccuracy">Scientific inaccuracy or syllabus discrepancy</option>
                <option value="Quiz answer key incorrect">Quiz answer option seems incorrect</option>
                <option value="Diagram or formula error">Diagram labeling or formula typo</option>
                <option value="Explanation too complex">Explanation not suitable for this class level</option>
              </select>
            </div>

            <div>
              <label style={{ fontSize: '11px', fontWeight: 700, color: '#334155', marginBottom: '4px', display: 'block' }}>
                Additional Details (Optional)
              </label>
              <textarea
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Describe what needs correction..."
                rows={3}
                style={{ width: '100%', padding: '9px 12px', borderRadius: '8px', border: '1px solid #CBD5E1', fontSize: '12px' }}
              />
            </div>

            <button
              type="submit"
              disabled={busy}
              style={{
                background: '#5B3EE8',
                color: '#FFF',
                border: 'none',
                padding: '11px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 700,
                cursor: busy ? 'not-allowed' : 'pointer',
                marginTop: '4px',
              }}
            >
              {busy ? 'Submitting...' : 'Send Feedback to Teachers'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
