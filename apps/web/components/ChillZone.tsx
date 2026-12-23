'use client';

import React, { useEffect, useRef, useState } from 'react';
import { addAuraPoints, getAuraHistory, getAuraPoints, subscribeAuraUpdates, type AuraEvent } from '@/lib/aura';

interface ChillZoneProps {
  name?: string;
  grade: number;
  board: string;
}

type ChillTab = 'chat' | 'xo' | 'dots' | 'mastermind';
type ChatMsg = { role: 'user' | 'assistant'; content: string; attachmentName?: string };

const MM_COLORS = [
  { id: 'P', label: 'Purple', hex: '#7C3AED' },
  { id: 'B', label: 'Blue', hex: '#3B82F6' },
  { id: 'G', label: 'Green', hex: '#10B981' },
  { id: 'A', label: 'Amber', hex: '#F59E0B' },
  { id: 'R', label: 'Rose', hex: '#EF4444' },
  { id: 'C', label: 'Teal', hex: '#14B8A6' },
];

function checkXoWinner(cells: (string | null)[]): 'X' | 'O' | 'draw' | null {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) return cells[a] as 'X' | 'O';
  }
  return cells.every(Boolean) ? 'draw' : null;
}

function makeMastermindCode(): string[] {
  return Array.from({ length: 4 }, () => MM_COLORS[Math.floor(Math.random() * MM_COLORS.length)].id);
}

// Dots & Boxes: 3x3 dots => 2x2 boxes
const DOTS_N = 3;
const BOX_COUNT = (DOTS_N - 1) * (DOTS_N - 1);

export default function ChillZone({ name = 'Student', grade, board }: ChillZoneProps) {
  const [tab, setTab] = useState<ChillTab>('chat');
  const [aura, setAura] = useState<number>(() => getAuraPoints());
  const [toast, setToast] = useState<string>('');
  const [showAuraPanel, setShowAuraPanel] = useState(false);
  const [history, setHistory] = useState<AuraEvent[]>([]);

  // Chat state (voice INPUT only — NO voice output)
  const [chatLang, setChatLang] = useState<'auto' | 'Hinglish' | 'Hindi' | 'English' | 'Marathi'>('auto');
  const [messages, setMessages] = useState<ChatMsg[]>([
    {
      role: 'assistant',
      content: `Yo ${name}! Main hoon Tupan Chill 😎\nAnime, cricket, football, basketball — ya koi study doubt — kisi bhi language mein baat kar (Hinglish, Hindi, English, Marathi). Upar se X-O, Dot & Line, ya Mastermind khel aur Aura points jeet!`,
    },
  ]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [chatError, setChatError] = useState('');
  const [listening, setListening] = useState(false);
  const [attachedFile, setAttachedFile] = useState<{ name: string; type: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const recRef = useRef<any>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // X-O state
  const [xoCells, setXoCells] = useState<(string | null)[]>(Array(9).fill(null));
  const [xoStatus, setXoStatus] = useState<string>('Your turn (X). Win +25 Aura, Lose -10 Aura.');
  const [xoDone, setXoDone] = useState(false);

  // Dots & Boxes state
  const [hLines, setHLines] = useState<boolean[]>(Array(DOTS_N * (DOTS_N - 1)).fill(false));
  const [vLines, setVLines] = useState<boolean[]>(Array((DOTS_N - 1) * DOTS_N).fill(false));
  const [boxes, setBoxes] = useState<(null | 'U' | 'B')[]>(Array(BOX_COUNT).fill(null));
  const [dotsTurn, setDotsTurn] = useState<'U' | 'B'>('U');
  const [dotsStatus, setDotsStatus] = useState('Tap any dotted line to claim boxes! Win +35 Aura, Lose -15 Aura.');
  const [dotsDone, setDotsDone] = useState(false);

  // Mastermind state
  const [mmSecret, setMmSecret] = useState<string[]>(() => makeMastermindCode());
  const [mmGuess, setMmGuess] = useState<string[]>(['P', 'B', 'G', 'A']);
  const [mmTries, setMmTries] = useState<{ guess: string[]; exact: number; partial: number }[]>([]);
  const [mmDone, setMmDone] = useState(false);
  const [mmStatus, setMmStatus] = useState('Crack the 4-color code in 8 tries! Win +40 Aura, Lose -15 Aura.');

  useEffect(() => {
    setAura(getAuraPoints());
    setHistory(getAuraHistory());
    return subscribeAuraUpdates((pts, last) => {
      setAura(pts);
      setHistory(getAuraHistory());
      if (last) {
        const sign = last.delta >= 0 ? `+${last.delta}` : `${last.delta}`;
        setToast(`${sign} Aura · ${last.reason}`);
        setTimeout(() => setToast(''), 2600);
      }
    });
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, busy]);

  function award(delta: number, reason: string) {
    addAuraPoints(delta, reason);
  }

  // --- CHILL CHAT ---
  async function sendChill(textOverride?: string) {
    const base = (textOverride ?? draft).trim();
    const content = base || (attachedFile ? `Bro check this file: ${attachedFile.name}` : '');
    if (!content || busy) return;

    const currentFile = attachedFile;
    setChatError('');
    setDraft('');
    setAttachedFile(null);
    const nextMsgs: ChatMsg[] = [...messages, { role: 'user', content, attachmentName: currentFile?.name }];
    setMessages(nextMsgs);
    setBusy(true);

    try {
      const apiMsg = currentFile
        ? `${content}\n[Attached file: ${currentFile.name} (${currentFile.type || 'file'}). If OCR/vision is unavailable, tell them briefly and ask for the key text/numbers while keeping the chill vibe.]`
        : content;

      const res = await fetch('/api/chill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: apiMsg,
          history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
          name,
          grade,
          board,
          language: chatLang,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reach Tupan Chill.');
      setMessages((prev) => [...prev, { role: 'assistant', content: data.reply || 'Nice!' }]);
      if (/\?|how|why|what|solve|explain|formula|meaning|doubt|samjha/i.test(content)) {
        award(5, 'Asked a doubt in Chill Chat');
      }
    } catch (err) {
      setChatError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  function toggleMic() {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setChatError('Voice input is not supported in this browser.');
      return;
    }
    if (listening && recRef.current) {
      recRef.current.stop();
      setListening(false);
      return;
    }
    const rec = new SpeechRec();
    rec.lang = chatLang === 'Hindi' ? 'hi-IN' : chatLang === 'Marathi' ? 'mr-IN' : 'en-IN';
    rec.interimResults = false;
    rec.onresult = (ev: any) => {
      const transcript = ev.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) setDraft((prev) => (prev ? `${prev} ${transcript.trim()}` : transcript.trim()));
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recRef.current = rec;
    setListening(true);
    rec.start();
  }

  // --- X-O GAME ---
  function resetXo() {
    setXoCells(Array(9).fill(null));
    setXoStatus('Your turn (X). Win +25 Aura, Lose -10 Aura.');
    setXoDone(false);
  }

  function playXo(idx: number) {
    if (xoDone || xoCells[idx]) return;
    const board1 = [...xoCells];
    board1[idx] = 'X';
    let res = checkXoWinner(board1);
    if (res === 'X') {
      setXoCells(board1);
      setXoDone(true);
      setXoStatus('You crushed it! +25 Aura');
      award(25, 'Won X-O');
      return;
    }
    if (res === 'draw') {
      setXoCells(board1);
      setXoDone(true);
      setXoStatus('Clean draw! +5 Aura');
      award(5, 'Drew X-O');
      return;
    }

    // Smart-ish casual bot move (wins if possible, blocks if needed, else center/random)
    const empty = board1.map((v, i) => (v === null ? i : -1)).filter((i) => i >= 0);
    let move = empty[Math.floor(Math.random() * empty.length)];
    for (const candidate of empty) {
      const test = [...board1];
      test[candidate] = 'O';
      if (checkXoWinner(test) === 'O') {
        move = candidate;
        break;
      }
    }
    if (board1[move] === null) {
      for (const candidate of empty) {
        const test = [...board1];
        test[candidate] = 'X';
        if (checkXoWinner(test) === 'X') {
          move = candidate;
          break;
        }
      }
    }
    board1[move] = 'O';
    res = checkXoWinner(board1);
    setXoCells(board1);
    if (res === 'O') {
      setXoDone(true);
      setXoStatus('Bot won this one! -10 Aura. Rematch?');
      award(-10, 'Lost X-O');
    } else if (res === 'draw') {
      setXoDone(true);
      setXoStatus('Clean draw! +5 Aura');
      award(5, 'Drew X-O');
    } else {
      setXoStatus('Your turn (X)');
    }
  }

  // --- DOTS & BOXES (Dot & Line) ---
  function resetDots() {
    setHLines(Array(DOTS_N * (DOTS_N - 1)).fill(false));
    setVLines(Array((DOTS_N - 1) * DOTS_N).fill(false));
    setBoxes(Array(BOX_COUNT).fill(null));
    setDotsTurn('U');
    setDotsStatus('Tap any dotted line to claim boxes! Win +35 Aura, Lose -15 Aura.');
    setDotsDone(false);
  }

  function applyDotsMove(
    kind: 'h' | 'v',
    idx: number,
    player: 'U' | 'B',
    curH: boolean[],
    curV: boolean[],
    curBoxes: (null | 'U' | 'B')[]
  ) {
    const nextH = [...curH];
    const nextV = [...curV];
    if (kind === 'h') nextH[idx] = true;
    else nextV[idx] = true;
    const nextBoxes = [...curBoxes];
    let claimed = 0;
    for (let r = 0; r < DOTS_N - 1; r++) {
      for (let c = 0; c < DOTS_N - 1; c++) {
        const bIdx = r * (DOTS_N - 1) + c;
        if (nextBoxes[bIdx]) continue;
        const top = nextH[r * (DOTS_N - 1) + c];
        const bot = nextH[(r + 1) * (DOTS_N - 1) + c];
        const left = nextV[r * DOTS_N + c];
        const right = nextV[r * DOTS_N + c + 1];
        if (top && bot && left && right) {
          nextBoxes[bIdx] = player;
          claimed++;
        }
      }
    }
    return { nextH, nextV, nextBoxes, claimed };
  }

  function finishDotsIfDone(finalBoxes: (null | 'U' | 'B')[]) {
    if (!finalBoxes.every(Boolean)) return false;
    const userScore = finalBoxes.filter((b) => b === 'U').length;
    const botScore = finalBoxes.filter((b) => b === 'B').length;
    setDotsDone(true);
    if (userScore > botScore) {
      setDotsStatus(`You won ${userScore}-${botScore}! +35 Aura`);
      award(35, 'Won Dot & Line');
    } else if (userScore < botScore) {
      setDotsStatus(`Bot won ${botScore}-${userScore}! -15 Aura`);
      award(-15, 'Lost Dot & Line');
    } else {
      setDotsStatus(`Tie ${userScore}-${botScore}! +10 Aura`);
      award(10, 'Drew Dot & Line');
    }
    return true;
  }

  function playDotLine(kind: 'h' | 'v', idx: number) {
    if (dotsDone || dotsTurn !== 'U') return;
    if ((kind === 'h' && hLines[idx]) || (kind === 'v' && vLines[idx])) return;

    let { nextH, nextV, nextBoxes, claimed } = applyDotsMove(kind, idx, 'U', hLines, vLines, boxes);
    setHLines(nextH);
    setVLines(nextV);
    setBoxes(nextBoxes);
    if (finishDotsIfDone(nextBoxes)) return;
    if (claimed > 0) {
      setDotsStatus('Box claimed! Go again!');
      return;
    }

    // Bot turn
    setDotsTurn('B');
    setTimeout(() => {
      let bh = nextH;
      let bv = nextV;
      let bb = nextBoxes;
      let keepGoing = true;
      while (keepGoing) {
        const moves: { kind: 'h' | 'v'; idx: number }[] = [];
        bh.forEach((taken, i) => !taken && moves.push({ kind: 'h', idx: i }));
        bv.forEach((taken, i) => !taken && moves.push({ kind: 'v', idx: i }));
        if (moves.length === 0) break;
        let chosen = moves[Math.floor(Math.random() * moves.length)];
        for (const m of moves) {
          const test = applyDotsMove(m.kind, m.idx, 'B', bh, bv, bb);
          if (test.claimed > 0) {
            chosen = m;
            break;
          }
        }
        const applied = applyDotsMove(chosen.kind, chosen.idx, 'B', bh, bv, bb);
        bh = applied.nextH;
        bv = applied.nextV;
        bb = applied.nextBoxes;
        keepGoing = applied.claimed > 0;
      }
      setHLines(bh);
      setVLines(bv);
      setBoxes(bb);
      if (!finishDotsIfDone(bb)) {
        setDotsTurn('U');
        setDotsStatus('Your turn! Tap a line.');
      }
    }, 320);
  }

  // --- MASTERMIND ---
  function resetMastermind() {
    setMmSecret(makeMastermindCode());
    setMmGuess(['P', 'B', 'G', 'A']);
    setMmTries([]);
    setMmDone(false);
    setMmStatus('Crack the 4-color code in 8 tries! Win +40 Aura, Lose -15 Aura.');
  }

  function submitMastermind() {
    if (mmDone) return;
    let exact = 0;
    const secLeft: string[] = [];
    const guessLeft: string[] = [];
    for (let i = 0; i < 4; i++) {
      if (mmGuess[i] === mmSecret[i]) exact++;
      else {
        secLeft.push(mmSecret[i]);
        guessLeft.push(mmGuess[i]);
      }
    }
    let partial = 0;
    for (const g of guessLeft) {
      const idx = secLeft.indexOf(g);
      if (idx !== -1) {
        partial++;
        secLeft.splice(idx, 1);
      }
    }
    const nextTries = [{ guess: [...mmGuess], exact, partial }, ...mmTries];
    setMmTries(nextTries);
    if (exact === 4) {
      setMmDone(true);
      setMmStatus(`Cracked in ${nextTries.length} tries! +40 Aura`);
      award(40, 'Won Mastermind');
    } else if (nextTries.length >= 8) {
      setMmDone(true);
      setMmStatus(`Out of tries! Code was ${mmSecret.join('-')}. -15 Aura`);
      award(-15, 'Lost Mastermind');
    } else {
      setMmStatus(`${8 - nextTries.length} tries left. Black = exact, White = right color.`);
    }
  }

  const userBoxes = boxes.filter((b) => b === 'U').length;
  const botBoxes = boxes.filter((b) => b === 'B').length;

  return (
    <div style={{ width: '100%', maxWidth: '920px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {/* Header + Aura Bar */}
      <div
        style={{
          background: '#FFFFFF',
          border: '1px solid #E8E5F0',
          borderRadius: '22px',
          padding: '16px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
          flexWrap: 'wrap',
        }}
      >
        <div>
          <h2 style={{ margin: 0, fontSize: '20px', color: '#181825' }}>Chill Zone &amp; Games</h2>
          <p style={{ margin: '2px 0 0', fontSize: '12.5px', color: '#6B7280' }}>
            Talk anime, sports, doubts &amp; play games to earn (or lose) Aura!
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAuraPanel((s) => !s)}
          style={{
            padding: '8px 14px',
            borderRadius: '999px',
            background: '#F3EEFF',
            border: '1.5px solid #DDD6FE',
            color: '#5B21B6',
            fontWeight: 800,
            fontSize: '13.5px',
          }}
        >
          ✨ {aura} Aura
        </button>
      </div>

      {toast && (
        <div
          style={{
            padding: '9px 14px',
            borderRadius: '12px',
            background: toast.startsWith('-') ? '#FEF2F2' : '#ECFDF5',
            border: toast.startsWith('-') ? '1px solid #FECACA' : '1px solid #A7F3D0',
            color: toast.startsWith('-') ? '#991B1B' : '#065F46',
            fontSize: '13px',
            fontWeight: 700,
          }}
        >
          {toast}
        </div>
      )}

      {showAuraPanel && (
        <div style={{ background: '#F7F4FF', border: '1px solid #DDD6FE', borderRadius: '18px', padding: '14px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '8px' }}>
            <strong style={{ color: '#5B21B6', fontSize: '14px' }}>Aura Points Wallet: {aura}</strong>
            <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#3B82F6', background: '#EFF6FF', padding: '3px 9px', borderRadius: '999px' }}>
              Redeem rewards coming soon
            </span>
          </div>
          {history.length === 0 ? (
            <p style={{ margin: 0, fontSize: '12px', color: '#6B7280' }}>Play games or study lessons to build your Aura history.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', maxHeight: '140px', overflowY: 'auto' }}>
              {history.slice(0, 8).map((ev) => (
                <div key={ev.id} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', color: '#1F2033' }}>
                  <span>{ev.reason}</span>
                  <strong style={{ color: ev.delta >= 0 ? '#059669' : '#DC2626' }}>
                    {ev.delta >= 0 ? `+${ev.delta}` : ev.delta}
                  </strong>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', paddingBottom: '2px' }}>
        {([
          { id: 'chat', label: '💬 Chill Chat' },
          { id: 'xo', label: '⭕ X-O' },
          { id: 'dots', label: '• Dot & Line' },
          { id: 'mastermind', label: '🧠 Mastermind' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            style={{
              minHeight: '42px',
              padding: '8px 14px',
              borderRadius: '999px',
              whiteSpace: 'nowrap',
              fontSize: '13px',
              fontWeight: 700,
              background: tab === t.id ? '#6D28D9' : '#F3EEFF',
              color: tab === t.id ? '#FFFFFF' : '#5B21B6',
              border: '1px solid #DDD6FE',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB 1: CHILL CHAT (Voice INPUT only, NO voice output, File attachments) */}
      {tab === 'chat' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #E8E5F0', borderRadius: '22px', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', gap: '6px', padding: '10px 12px', background: '#F7F4FF', borderBottom: '1px solid #E8E5F0', overflowX: 'auto' }}>
            {(['auto', 'Hinglish', 'Hindi', 'English', 'Marathi'] as const).map((l) => (
              <button
                key={l}
                type="button"
                onClick={() => setChatLang(l)}
                style={{
                  padding: '4px 10px',
                  borderRadius: '999px',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  background: chatLang === l ? '#6D28D9' : '#FFFFFF',
                  color: chatLang === l ? '#FFFFFF' : '#5B21B6',
                  border: '1px solid #DDD6FE',
                  whiteSpace: 'nowrap',
                }}
              >
                {l === 'auto' ? 'Auto Lang' : l}
              </button>
            ))}
          </div>

          <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', minHeight: '260px', maxHeight: '420px', overflowY: 'auto' }}>
            {messages.map((m, i) => (
              <div
                key={i}
                style={{
                  alignSelf: m.role === 'user' ? 'flex-end' : 'flex-start',
                  maxWidth: '88%',
                  padding: '10px 13px',
                  borderRadius: '16px',
                  fontSize: '13.5px',
                  lineHeight: 1.5,
                  whiteSpace: 'pre-wrap',
                  background: m.role === 'user' ? '#6D28D9' : '#F3EEFF',
                  color: m.role === 'user' ? '#FFFFFF' : '#181825',
                }}
              >
                {m.attachmentName && (
                  <div style={{ fontSize: '11px', opacity: 0.85, marginBottom: '4px' }}>📎 {m.attachmentName}</div>
                )}
                {m.content}
              </div>
            ))}
            {busy && (
              <div style={{ alignSelf: 'flex-start', padding: '10px 13px', borderRadius: '16px', background: '#F3EEFF', color: '#6B7280', fontSize: '13px' }}>
                Typing…
              </div>
            )}
            <div ref={endRef} />
          </div>

          {chatError && (
            <div style={{ margin: '0 12px 8px', padding: '8px 10px', borderRadius: '10px', background: '#FEF2F2', color: '#B91C1C', fontSize: '12px' }}>
              {chatError}
            </div>
          )}

          {/* Topic chips */}
          <div style={{ display: 'flex', gap: '6px', padding: '0 12px 8px', overflowX: 'auto' }}>
            {[
              'Anime recommend kar bro',
              'IPL cricket baat karte hain',
              'Messi ya Ronaldo?',
              'NBA best player kaun hai?',
              'Ek maths doubt solve kar',
            ].map((chip) => (
              <button
                key={chip}
                type="button"
                disabled={busy}
                onClick={() => sendChill(chip)}
                style={{
                  padding: '5px 10px',
                  borderRadius: '999px',
                  background: '#F3EEFF',
                  color: '#5B21B6',
                  border: '1px solid #DDD6FE',
                  fontSize: '11.5px',
                  fontWeight: 700,
                  whiteSpace: 'nowrap',
                }}
              >
                {chip}
              </button>
            ))}
          </div>

          {attachedFile && (
            <div style={{ margin: '0 12px 6px', padding: '5px 10px', borderRadius: '10px', background: '#EFF6FF', color: '#1E3A8A', fontSize: '12px', display: 'flex', justifyContent: 'space-between' }}>
              <span>📎 {attachedFile.name}</span>
              <button type="button" onClick={() => setAttachedFile(null)}>✕</button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendChill();
            }}
            style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '10px 12px 12px', borderTop: '1px solid #E8E5F0' }}
          >
            <input
              ref={fileRef}
              type="file"
              accept="image/*,.pdf,.txt,.doc,.docx"
              style={{ display: 'none' }}
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) setAttachedFile({ name: f.name, type: f.type });
                e.target.value = '';
              }}
            />
            <button type="button" className="lwt-mic-btn" onClick={() => fileRef.current?.click()} aria-label="Attach file">
              📎
            </button>
            <button type="button" className={`lwt-mic-btn ${listening ? 'listening' : ''}`} onClick={toggleMic} aria-label="Voice input">
              {listening ? '⏹' : '🎤'}
            </button>
            <input
              type="text"
              className="lwt-input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Chat chill in Hinglish / Hindi / Marathi / English…"
            />
            <button type="submit" className="lwt-send-btn" disabled={busy || (!draft.trim() && !attachedFile)}>
              Send
            </button>
          </form>
        </div>
      )}

      {/* TAB 2: X-O */}
      {tab === 'xo' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #E8E5F0', borderRadius: '22px', padding: '20px', textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 6px', color: '#181825' }}>X-O vs Tupan Bot</h3>
          <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#6B7280' }}>{xoStatus}</p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 86px)', gap: '10px', justifyContent: 'center', marginBottom: '16px' }}>
            {xoCells.map((cell, i) => (
              <button
                key={i}
                type="button"
                onClick={() => playXo(i)}
                style={{
                  width: '86px',
                  height: '86px',
                  borderRadius: '18px',
                  background: cell ? '#F3EEFF' : '#FCFBFF',
                  border: '2px solid #DDD6FE',
                  fontSize: '34px',
                  fontWeight: 800,
                  color: cell === 'X' ? '#6D28D9' : '#3B82F6',
                }}
              >
                {cell || ''}
              </button>
            ))}
          </div>
          <button type="button" className="lwt-primary-btn" onClick={resetXo}>↺ New Game</button>
        </div>
      )}

      {/* TAB 3: DOT & LINE */}
      {tab === 'dots' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #E8E5F0', borderRadius: '22px', padding: '20px', textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 4px', color: '#181825' }}>Dot &amp; Line (Dots &amp; Boxes)</h3>
          <p style={{ margin: '0 0 6px', fontSize: '13px', color: '#6B7280' }}>{dotsStatus}</p>
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#5B21B6', marginBottom: '14px' }}>
            You: {userBoxes} &nbsp;·&nbsp; Bot: {botBoxes}
          </div>
          <div style={{ display: 'inline-grid', gridTemplateColumns: '20px 76px 20px 76px 20px', alignItems: 'center', justifyItems: 'center', gap: '4px', marginBottom: '16px' }}>
            {[0, 1, 2].map((r) => (
              <React.Fragment key={`row-${r}`}>
                {[0, 1, 2].map((c) => (
                  <React.Fragment key={`d-${r}-${c}`}>
                    <div style={{ width: '14px', height: '14px', borderRadius: '999px', background: '#181825' }} />
                    {c < 2 && (
                      <button
                        type="button"
                        onClick={() => playDotLine('h', r * 2 + c)}
                        aria-label={`Horizontal line ${r}-${c}`}
                        style={{
                          width: '74px',
                          height: '12px',
                          borderRadius: '999px',
                          background: hLines[r * 2 + c] ? '#6D28D9' : '#EDE6FF',
                        }}
                      />
                    )}
                  </React.Fragment>
                ))}
                {r < 2 && [0, 1, 2].map((c) => (
                  <React.Fragment key={`v-${r}-${c}`}>
                    <button
                      type="button"
                      onClick={() => playDotLine('v', r * 3 + c)}
                      aria-label={`Vertical line ${r}-${c}`}
                      style={{
                        width: '12px',
                        height: '74px',
                        borderRadius: '999px',
                        background: vLines[r * 3 + c] ? '#6D28D9' : '#EDE6FF',
                      }}
                    />
                    {c < 2 && (
                      <div
                        style={{
                          width: '70px',
                          height: '70px',
                          borderRadius: '14px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 800,
                          fontSize: '18px',
                          background: boxes[r * 2 + c] === 'U' ? '#F3EEFF' : boxes[r * 2 + c] === 'B' ? '#EFF6FF' : 'transparent',
                          color: boxes[r * 2 + c] === 'U' ? '#6D28D9' : '#3B82F6',
                        }}
                      >
                        {boxes[r * 2 + c] === 'U' ? 'YOU' : boxes[r * 2 + c] === 'B' ? 'BOT' : ''}
                      </div>
                    )}
                  </React.Fragment>
                ))}
              </React.Fragment>
            ))}
          </div>
          <div>
            <button type="button" className="lwt-primary-btn" onClick={resetDots}>↺ New Game</button>
          </div>
        </div>
      )}

      {/* TAB 4: MASTERMIND */}
      {tab === 'mastermind' && (
        <div style={{ background: '#FFFFFF', border: '1px solid #E8E5F0', borderRadius: '22px', padding: '20px', textAlign: 'center' }}>
          <h3 style={{ margin: '0 0 6px', color: '#181825' }}>Mastermind (Code Breaker)</h3>
          <p style={{ margin: '0 0 14px', fontSize: '13px', color: '#6B7280' }}>{mmStatus}</p>

          {/* Current guess slots */}
          <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginBottom: '14px' }}>
            {mmGuess.map((cid, i) => {
              const col = MM_COLORS.find((c) => c.id === cid) || MM_COLORS[0];
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => {
                    const nextIdx = (MM_COLORS.findIndex((c) => c.id === cid) + 1) % MM_COLORS.length;
                    setMmGuess((prev) => prev.map((v, idx) => (idx === i ? MM_COLORS[nextIdx].id : v)));
                  }}
                  style={{
                    width: '50px',
                    height: '50px',
                    borderRadius: '999px',
                    background: col.hex,
                    border: '3px solid #FFFFFF',
                    boxShadow: '0 4px 12px rgba(24,24,37,0.16)',
                    color: '#FFFFFF',
                    fontWeight: 800,
                    fontSize: '12px',
                  }}
                >
                  {col.id}
                </button>
              );
            })}
          </div>

          <div style={{ display: 'flex', gap: '8px', justifyContent: 'center', marginBottom: '16px' }}>
            <button type="button" className="lwt-primary-btn" disabled={mmDone} onClick={submitMastermind}>
              Check Code
            </button>
            <button type="button" className="lwt-secondary-btn" onClick={resetMastermind}>
              ↺ New Code
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', maxWidth: '340px', margin: '0 auto' }}>
            {mmTries.map((t, idx) => (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 12px', borderRadius: '12px', background: '#F7F4FF', border: '1px solid #E8E5F0' }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {t.guess.map((cid, i) => {
                    const col = MM_COLORS.find((c) => c.id === cid) || MM_COLORS[0];
                    return <span key={i} style={{ width: '20px', height: '20px', borderRadius: '999px', background: col.hex, display: 'inline-block' }} />;
                  })}
                </div>
                <span style={{ fontSize: '12px', fontWeight: 700, color: '#1F2033' }}>
                  ⚫ {t.exact} &nbsp; ⚪ {t.partial}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
