'use client';

import React, { useEffect, useState } from 'react';
import { type BoardName, type StreamName } from '@/lib/course-catalog';

interface StudentOnboardingModalProps {
  isOpen: boolean;
  initialName?: string;
  initialGrade?: number;
  initialBoard?: BoardName;
  initialStream?: StreamName;
  onComplete: (profile: {
    name: string;
    grade: number;
    board: BoardName;
    stream?: StreamName;
  }) => void;
}

export default function StudentOnboardingModal({
  isOpen,
  initialName = '',
  initialGrade = 10,
  initialBoard = 'CBSE',
  initialStream = 'Science',
  onComplete,
}: StudentOnboardingModalProps) {
  const [name, setName] = useState(initialName);
  const [grade, setGrade] = useState<number>(initialGrade);
  const [board, setBoard] = useState<BoardName>(initialBoard);
  const [stream, setStream] = useState<StreamName>(initialStream);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setName(initialName);
      setGrade(initialGrade);
      setBoard(initialBoard);
      setStream(initialStream);
      setError('');
    }
  }, [isOpen, initialName, initialGrade, initialBoard, initialStream]);

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const cleanName = name.trim();
    if (!cleanName) {
      setError('Please enter your name to continue.');
      return;
    }
    onComplete({
      name: cleanName,
      grade,
      board,
      stream: grade >= 11 ? stream : undefined,
    });
  }

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: 'rgba(24, 24, 37, 0.58)',
        backdropFilter: 'blur(6px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tz-onboard-title"
    >
      <div
        style={{
          width: '100%',
          maxWidth: '430px',
          background: '#FFFFFF',
          borderRadius: '24px',
          border: '1px solid #DDD6FE',
          boxShadow: '0 24px 60px rgba(109, 40, 217, 0.22)',
          padding: '26px 22px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
          <div className="lwt-avatar" style={{ width: 42, height: 42 }} aria-hidden="true">
            <div className="lwt-avatar-eyes">
              <span />
              <span />
            </div>
          </div>
          <div>
            <h2 id="tz-onboard-title" style={{ margin: 0, fontSize: '20px', color: '#181825' }}>
              Quick Setup
            </h2>
            <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: '#6B7280' }}>
              Tell us your details — you can change them anytime in Profile.
            </p>
          </div>
        </div>

        {error && (
          <div
            style={{
              marginBottom: '12px',
              padding: '9px 12px',
              borderRadius: '12px',
              background: '#FEF2F2',
              border: '1px solid #FECACA',
              color: '#B91C1C',
              fontSize: '12.5px',
              fontWeight: 600,
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1F2033', marginBottom: '6px' }}>
              Your Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Aarush, Riya, Kabir"
              autoFocus
              style={{
                width: '100%',
                height: '44px',
                padding: '0 14px',
                borderRadius: '12px',
                border: '1.5px solid #DDD6FE',
                fontSize: '14px',
                color: '#181825',
                outline: 'none',
              }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1F2033', marginBottom: '6px' }}>
              Standard (Class)
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '6px' }}>
              {[8, 9, 10, 11, 12].map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGrade(g)}
                  style={{
                    height: '42px',
                    borderRadius: '12px',
                    fontSize: '13px',
                    fontWeight: 800,
                    background: grade === g ? '#6D28D9' : '#F3EEFF',
                    color: grade === g ? '#FFFFFF' : '#5B21B6',
                    border: grade === g ? '1.5px solid #6D28D9' : '1.5px solid #DDD6FE',
                  }}
                >
                  {g}th
                </button>
              ))}
            </div>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1F2033', marginBottom: '6px' }}>
              Board
            </label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              {([
                { id: 'CBSE', label: 'CBSE / NCERT' },
                { id: 'MSBSHSE', label: 'State Board (MSBSHSE)' },
              ] as const).map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBoard(b.id)}
                  style={{
                    minHeight: '44px',
                    padding: '8px 10px',
                    borderRadius: '12px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    background: board === b.id ? '#6D28D9' : '#F3EEFF',
                    color: board === b.id ? '#FFFFFF' : '#5B21B6',
                    border: board === b.id ? '1.5px solid #6D28D9' : '1.5px solid #DDD6FE',
                  }}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          {grade >= 11 && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#1F2033', marginBottom: '6px' }}>
                Stream
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStream(st)}
                    style={{
                      height: '40px',
                      borderRadius: '12px',
                      fontSize: '12.5px',
                      fontWeight: 700,
                      background: stream === st ? '#6D28D9' : '#F3EEFF',
                      color: stream === st ? '#FFFFFF' : '#5B21B6',
                      border: stream === st ? '1.5px solid #6D28D9' : '1.5px solid #DDD6FE',
                    }}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="submit"
            style={{
              height: '46px',
              marginTop: '4px',
              borderRadius: '14px',
              background: '#6D28D9',
              color: '#FFFFFF',
              fontSize: '14.5px',
              fontWeight: 800,
              boxShadow: '0 8px 20px rgba(109, 40, 217, 0.28)',
            }}
          >
            Save &amp; Start Learning →
          </button>
        </form>
      </div>
    </div>
  );
}
