'use client';

import React, { useState } from 'react';
import { BOARDS, BoardName, StreamName } from '@/lib/course-catalog';
import { getSupabaseBrowser } from '@/lib/supabase-browser';

interface AccountSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: any;
  currentBoard: BoardName;
  currentGrade: number;
  currentStream: StreamName;
  currentLanguage: string;
  onProfileUpdated: (updates: any) => void;
  onAccountDeleted: () => void;
  apiHeaders: () => Promise<Record<string, string>>;
}

export default function AccountSettingsModal({
  isOpen,
  onClose,
  student,
  currentBoard,
  currentGrade,
  currentStream,
  currentLanguage,
  onProfileUpdated,
  onAccountDeleted,
  apiHeaders,
}: AccountSettingsModalProps) {
  const [name, setName] = useState(student?.user_metadata?.name || student?.displayName || '');
  const [board, setBoard] = useState<BoardName>(currentBoard || 'CBSE');
  const [grade, setGrade] = useState<number>(currentGrade || 10);
  const [stream, setStream] = useState<StreamName>(currentStream || 'Science');
  const [preferredLanguage, setPreferredLanguage] = useState(currentLanguage || 'English');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);

  if (!isOpen) return null;

  async function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');

    try {
      const headers = await apiHeaders();
      const res = await fetch('/api/account', {
        method: 'PUT',
        headers,
        body: JSON.stringify({
          name: name.trim(),
          grade,
          board,
          preferredLanguage,
          stream: (grade === 11 || grade === 12) ? stream : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update account.');

      setMessage('Account settings saved! Your curriculum library is updated.');
      onProfileUpdated({
        name,
        grade,
        board,
        preferredLanguage,
        stream,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save settings.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteAccount() {
    setDeleteBusy(true);
    try {
      const headers = await apiHeaders();
      const res = await fetch('/api/account/delete', {
        method: 'DELETE',
        headers,
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete account.');

      const supabase = getSupabaseBrowser();
      if (supabase) await supabase.auth.signOut();
      onAccountDeleted();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account deletion failed.');
      setDeleteConfirmOpen(false);
    } finally {
      setDeleteBusy(false);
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
          maxWidth: '540px',
          maxHeight: '92vh',
          overflowY: 'auto',
          color: '#0F172A',
          boxShadow: '0 25px 50px -12px rgba(91, 62, 232, 0.25)',
          padding: '28px',
          position: 'relative',
        }}
      >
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

        <div style={{ marginBottom: '20px' }}>
          <h2 style={{ margin: '0 0 6px', fontSize: '20px', fontWeight: 800 }}>
            Student Account & Curriculum Settings
          </h2>
          <p style={{ margin: 0, fontSize: '13px', color: '#626A84' }}>
            Switch education boards, update class level, or manage your student profile and privacy.
          </p>
        </div>

        {error && (
          <div style={{ background: '#FFF0F0', border: '1px solid #FFCDCD', borderRadius: '12px', padding: '10px 14px', color: '#E02424', fontSize: '12px', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {message && (
          <div style={{ background: '#ECFDF5', border: '1px solid #A7F3D0', borderRadius: '12px', padding: '10px 14px', color: '#065F46', fontSize: '12px', marginBottom: '14px' }}>
            {message}
          </div>
        )}

        <form onSubmit={handleSaveSettings} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Student Name */}
          <div>
            <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
              Full Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: '12px',
                border: '1px solid #D5DCF7',
                fontSize: '13px',
              }}
            />
          </div>

          {/* Education Board (CBSE vs Maharashtra State Board) */}
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label style={{ fontSize: '12px', fontWeight: 700, color: '#334155' }}>
                Education Board Curriculum
              </label>
              <span style={{ fontSize: '11px', color: '#10B981', fontWeight: 600 }}>
                ✓ Preserves Previous History
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
              {BOARDS.map((b) => (
                <button
                  type="button"
                  key={b.id}
                  onClick={() => setBoard(b.id)}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '12px',
                    border: board === b.id ? '2px solid #5B3EE8' : '1px solid #E2E8F0',
                    background: board === b.id ? '#F3F0FF' : '#FFFFFF',
                    textAlign: 'left',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ fontSize: '14px' }}>{b.icon}</div>
                  <div style={{ fontSize: '12px', fontWeight: 800, color: board === b.id ? '#5B3EE8' : '#0F172A', marginTop: '2px' }}>
                    {b.name}
                  </div>
                  <div style={{ fontSize: '10px', color: '#64748B' }}>
                    {b.subtitle}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Class Level & Teaching Language */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Class / Standard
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
                Teaching Language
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

          {/* Stream (Classes 11 & 12) */}
          {(grade === 11 || grade === 12) && (
            <div>
              <label style={{ display: 'block', fontSize: '12px', fontWeight: 700, color: '#334155', marginBottom: '5px' }}>
                Stream
              </label>
              <div style={{ display: 'flex', gap: '8px' }}>
                {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                  <button
                    type="button"
                    key={st}
                    onClick={() => setStream(st)}
                    style={{
                      flex: 1,
                      padding: '8px',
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

          {/* Save Button */}
          <button
            type="submit"
            disabled={busy}
            style={{
              background: '#5B3EE8',
              color: '#FFFFFF',
              padding: '12px',
              borderRadius: '12px',
              fontSize: '14px',
              fontWeight: 800,
              cursor: busy ? 'not-allowed' : 'pointer',
              marginTop: '4px',
            }}
          >
            {busy ? 'Saving...' : 'Save Settings'}
          </button>
        </form>

        {/* Danger Zone: Account Deletion */}
        <div style={{ marginTop: '24px', paddingTop: '18px', borderTop: '1px solid #E2E8F0' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#DC2626' }}>
                Delete Student Account
              </div>
              <div style={{ fontSize: '11px', color: '#64748B' }}>
                Permanently erase your study progress, personal notes, and bookmarks.
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDeleteConfirmOpen(true)}
              style={{
                background: '#FEE2E2',
                color: '#DC2626',
                border: '1px solid #FCA5A5',
                padding: '6px 12px',
                borderRadius: '8px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
              }}
            >
              Delete Account
            </button>
          </div>
        </div>

        {/* Delete Confirmation Dialog */}
        {deleteConfirmOpen && (
          <div
            style={{
              position: 'fixed',
              inset: 0,
              backgroundColor: 'rgba(0,0,0,0.6)',
              zIndex: 10001,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
          >
            <div
              style={{
                background: '#FFFFFF',
                borderRadius: '16px',
                padding: '24px',
                maxWidth: '420px',
                color: '#1E293B',
              }}
            >
              <h3 style={{ margin: '0 0 10px', fontSize: '16px', fontWeight: 800, color: '#DC2626' }}>
                ⚠️ Confirm Permanent Account Deletion
              </h3>
              <p style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5, marginBottom: '18px' }}>
                This action cannot be undone. All your completed chapters, quiz scores, personal notes, and account data will be permanently wiped from the database.
              </p>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  onClick={() => setDeleteConfirmOpen(false)}
                  disabled={deleteBusy}
                  style={{
                    flex: 1,
                    background: '#F1F5F9',
                    color: '#475569',
                    padding: '10px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDeleteAccount}
                  disabled={deleteBusy}
                  style={{
                    flex: 1,
                    background: '#DC2626',
                    color: '#FFF',
                    padding: '10px',
                    borderRadius: '8px',
                    fontWeight: 700,
                    fontSize: '12px',
                    cursor: 'pointer',
                  }}
                >
                  {deleteBusy ? 'Deleting...' : 'Yes, Delete Permanently'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
