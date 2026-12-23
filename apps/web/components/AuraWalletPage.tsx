'use client';

import React, { useEffect, useState } from 'react';
import { getAuraHistory, getAuraPoints, subscribeAuraUpdates, type AuraEvent } from '@/lib/aura';

interface AuraWalletPageProps {
  onBack: () => void;
  onPlayGames: () => void;
}

export default function AuraWalletPage({ onBack, onPlayGames }: AuraWalletPageProps) {
  const [aura, setAura] = useState<number>(() => getAuraPoints());
  const [history, setHistory] = useState<AuraEvent[]>(() => getAuraHistory());
  const [redeemNotice, setRedeemNotice] = useState(false);

  useEffect(() => {
    setAura(getAuraPoints());
    setHistory(getAuraHistory());
    return subscribeAuraUpdates((pts) => {
      setAura(pts);
      setHistory(getAuraHistory());
    });
  }, []);

  const totalEarned = history.filter((e) => e.delta > 0).reduce((sum, e) => sum + e.delta, 0);
  const totalSpentOrLost = history.filter((e) => e.delta < 0).reduce((sum, e) => sum + Math.abs(e.delta), 0);

  return (
    <div style={{ width: '100%', maxWidth: '820px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="lwt-secondary-btn"
          style={{ minHeight: '40px', padding: '6px 14px', fontSize: '13px' }}
          onClick={onBack}
        >
          ← Back
        </button>
        <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#6B7280' }}>
          Aura Points Wallet
        </span>
      </div>

      {/* Hero Balance Card */}
      <div
        style={{
          background: 'linear-gradient(135deg, #5B21B6 0%, #7C3AED 100%)',
          borderRadius: '24px',
          padding: '26px 22px',
          color: '#FFFFFF',
          boxShadow: '0 14px 32px rgba(109, 40, 217, 0.24)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '16px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.6px', textTransform: 'uppercase', color: '#DDD6FE' }}>
            ✨ Your Total Balance
          </div>
          <div style={{ fontSize: '42px', fontWeight: 800, lineHeight: 1.1, marginTop: '6px' }}>
            {aura} <span style={{ fontSize: '20px', fontWeight: 700, color: '#EDE6FF' }}>Aura</span>
          </div>
          <div style={{ marginTop: '8px', fontSize: '12.5px', color: '#EDE6FF' }}>
            Earned: <strong>+{totalEarned}</strong> &nbsp;·&nbsp; Lost: <strong>-{totalSpentOrLost}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: '190px' }}>
          <button
            type="button"
            onClick={() => setRedeemNotice(true)}
            style={{
              height: '46px',
              padding: '0 18px',
              borderRadius: '14px',
              background: '#FFFFFF',
              color: '#5B21B6',
              fontSize: '14px',
              fontWeight: 800,
              boxShadow: '0 6px 16px rgba(24, 24, 37, 0.14)',
            }}
          >
            🎁 Redeem Coming Soon
          </button>
          <button
            type="button"
            onClick={onPlayGames}
            style={{
              height: '40px',
              padding: '0 16px',
              borderRadius: '12px',
              background: 'rgba(255,255,255,0.16)',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.28)',
              fontSize: '13px',
              fontWeight: 700,
            }}
          >
            🎮 Play Games to Earn More
          </button>
        </div>
      </div>

      {redeemNotice && (
        <div
          role="status"
          style={{
            padding: '12px 16px',
            borderRadius: '14px',
            background: '#EFF6FF',
            border: '1px solid #BFDBFE',
            color: '#1E3A8A',
            fontSize: '13px',
            fontWeight: 600,
          }}
        >
          Keep collecting Aura Points! Rewards &amp; redeeming store will unlock soon.
        </div>
      )}

      {/* How Aura Works */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E8E5F0',
          borderRadius: '20px',
          padding: '18px',
        }}
      >
        <h3 style={{ margin: '0 0 12px', fontSize: '16px', color: '#181825' }}>How Aura Points Work</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '10px' }}>
          {[
            { label: 'Complete a Lesson', value: '+30 Aura', positive: true },
            { label: 'Ask a Doubt (Chill)', value: '+5 Aura', positive: true },
            { label: 'X-O Game', value: '+25 / +5 / -10', positive: true },
            { label: 'Dot & Line', value: '+35 / +10 / -15', positive: true },
            { label: 'Mastermind', value: '+40 / -15', positive: true },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                background: '#F7F4FF',
                border: '1px solid #E2D9F9',
                borderRadius: '14px',
                padding: '12px',
              }}
            >
              <div style={{ fontSize: '12px', color: '#6B7280', fontWeight: 600 }}>{item.label}</div>
              <div style={{ fontSize: '14px', color: '#5B21B6', fontWeight: 800, marginTop: '3px' }}>{item.value}</div>
            </div>
          ))}
        </div>
      </div>

      {/* History List */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E8E5F0',
          borderRadius: '20px',
          padding: '18px',
        }}
      >
        <h3 style={{ margin: '0 0 12px', fontSize: '16px', color: '#181825' }}>Aura History</h3>
        {history.length === 0 ? (
          <p style={{ margin: 0, fontSize: '13px', color: '#6B7280' }}>
            No Aura activity yet. Study a lesson or play a game to start building your balance!
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {history.map((ev) => (
              <div
                key={ev.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  padding: '10px 12px',
                  borderRadius: '14px',
                  background: '#FCFBFF',
                  border: '1px solid #EAE6F2',
                }}
              >
                <div>
                  <div style={{ fontSize: '13.5px', fontWeight: 700, color: '#181825' }}>{ev.reason}</div>
                  <div style={{ fontSize: '11.5px', color: '#6B7280', marginTop: '2px' }}>
                    {new Date(ev.timestamp).toLocaleString()}
                  </div>
                </div>
                <strong
                  style={{
                    fontSize: '14px',
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: ev.delta >= 0 ? '#ECFDF5' : '#FEF2F2',
                    color: ev.delta >= 0 ? '#065F46' : '#991B1B',
                  }}
                >
                  {ev.delta >= 0 ? `+${ev.delta}` : ev.delta}
                </strong>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
