'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface WhiteboardStep {
  text: string;
  kind?: 'heading' | 'note' | 'equation' | 'example' | 'check';
}

export interface WhiteboardDiagramNode {
  id: string;
  label: string;
  detail?: string;
}

export interface WhiteboardDiagramEdge {
  from: string;
  to: string;
  label?: string;
}

export interface WhiteboardDiagram {
  type?: 'flowchart' | 'timeline' | 'concept';
  title?: string;
  nodes: WhiteboardDiagramNode[];
  edges?: WhiteboardDiagramEdge[];
}

export interface WhiteboardState {
  mode?: 'replace' | 'append';
  title: string;
  steps: WhiteboardStep[];
  diagram?: WhiteboardDiagram | null;
}

interface TutorTurn {
  role: 'user' | 'assistant';
  content: string;
  board?: WhiteboardState | null;
}

interface LiveWhiteboardTutorProps {
  boardName?: string;
  grade: number;
  subject: string;
  chapter: string;
  topic: string;
  language?: string;
  getHeaders: () => Promise<Record<string, string>>;
  onSaveNotes?: (noteText: string) => void;
}

function parseWhiteboardResponse(raw: string): { prose: string; board: WhiteboardState | null } {
  const match = raw.match(/\[WHITEBOARD\]([\s\S]*?)\[\/WHITEBOARD\]/i);
  if (!match) {
    return { prose: raw.trim(), board: null };
  }
  const prose = raw.replace(match[0], '').trim();
  const jsonText = match[1]
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(jsonText);
    const steps: WhiteboardStep[] = Array.isArray(parsed?.steps)
      ? parsed.steps
          .map((s: any) =>
            typeof s === 'string'
              ? { text: s, kind: 'note' as const }
              : s?.text
                ? { text: String(s.text), kind: s.kind || 'note' }
                : null
          )
          .filter(Boolean)
      : [];

    const diagram: WhiteboardDiagram | null =
      parsed?.diagram && Array.isArray(parsed.diagram.nodes) && parsed.diagram.nodes.length > 0
        ? {
            type: parsed.diagram.type || 'flowchart',
            title: parsed.diagram.title ? String(parsed.diagram.title) : undefined,
            nodes: parsed.diagram.nodes.slice(0, 6).map((n: any, i: number) => ({
              id: String(n.id || `n${i + 1}`),
              label: String(n.label || `Step ${i + 1}`),
              detail: n.detail ? String(n.detail) : undefined,
            })),
            edges: Array.isArray(parsed.diagram.edges)
              ? parsed.diagram.edges.map((e: any) => ({
                  from: String(e.from),
                  to: String(e.to),
                  label: e.label ? String(e.label) : undefined,
                }))
              : [],
          }
        : null;

    return {
      prose: prose || 'Follow along on the whiteboard step by step.',
      board: {
        mode: parsed?.mode === 'append' ? 'append' : 'replace',
        title: String(parsed?.title || 'Live Lesson Board'),
        steps,
        diagram,
      },
    };
  } catch {
    return { prose: prose || raw.trim(), board: null };
  }
}

function buildInitialBoard(subject: string, chapter: string, topic: string): WhiteboardState {
  return {
    mode: 'replace',
    title: topic || chapter || subject,
    steps: [
      { text: `${subject} · ${chapter}`, kind: 'heading' },
      { text: `Today's live lesson: ${topic}`, kind: 'note' },
      { text: 'Tap "Start Lesson" or ask a question to begin writing step by step.', kind: 'check' },
    ],
    diagram: null,
  };
}

export default function LiveWhiteboardTutor({
  boardName = 'CBSE',
  grade,
  subject,
  chapter,
  topic,
  language = 'English',
  getHeaders,
  onSaveNotes,
}: LiveWhiteboardTutorProps) {
  const [board, setBoard] = useState<WhiteboardState>(() => buildInitialBoard(subject, chapter, topic));
  const [visibleStepCount, setVisibleStepCount] = useState(1);
  const [typingIndex, setTypingIndex] = useState(0);
  const [activeDiagramStage, setActiveDiagramStage] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);

  const [turns, setTurns] = useState<TutorTurn[]>([
    {
      role: 'assistant',
      content: `Hi! I'm Tupan, your 1-on-1 live tutor for Class ${grade} ${subject}. Before we write on the board for "${topic}", how comfortable are you with it — Beginner, Intermediate, or Exam Revision? Or tap "Start Lesson" to jump right in!`,
      board: buildInitialBoard(subject, chapter, topic),
    },
  ]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [autoSpeak, setAutoSpeak] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  // Reset board cleanly when the learner switches topic
  useEffect(() => {
    const initial = buildInitialBoard(subject, chapter, topic);
    setBoard(initial);
    setVisibleStepCount(1);
    setTypingIndex(0);
    setActiveDiagramStage(0);
    setError('');
    setSavedNotice('');
    setTurns([
      {
        role: 'assistant',
        content: `Hi! I'm Tupan, your 1-on-1 live tutor for Class ${grade} ${subject}. Ready to learn "${topic}" step by step on the whiteboard? Tell me your current level or tap "Start Lesson"!`,
        board: initial,
      },
    ]);
    stopSpeaking();
  }, [grade, subject, chapter, topic]);

  // Animate marker writing step-by-step across the whiteboard
  useEffect(() => {
    const totalSteps = board.steps.length;
    if (totalSteps === 0) return;

    if (visibleStepCount > totalSteps) {
      setVisibleStepCount(totalSteps);
      return;
    }

    const currentStep = board.steps[visibleStepCount - 1];
    if (!currentStep) return;

    if (typingIndex < currentStep.text.length) {
      const timer = setTimeout(() => {
        setTypingIndex((prev) => Math.min(currentStep.text.length, prev + 2));
      }, 22);
      return () => clearTimeout(timer);
    }

    if (visibleStepCount < totalSteps) {
      const nextTimer = setTimeout(() => {
        setVisibleStepCount((prev) => prev + 1);
        setTypingIndex(0);
      }, 420);
      return () => clearTimeout(nextTimer);
    }
  }, [board.steps, visibleStepCount, typingIndex]);

  // Staged diagram reveal synchronized with board animation
  useEffect(() => {
    const nodeCount = board.diagram?.nodes?.length || 0;
    if (nodeCount === 0) {
      setActiveDiagramStage(0);
      return;
    }
    if (activeDiagramStage < nodeCount) {
      const timer = setTimeout(() => {
        setActiveDiagramStage((prev) => prev + 1);
      }, 750);
      return () => clearTimeout(timer);
    }
  }, [board.diagram, activeDiagramStage]);

  // Auto-scroll chat log
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [turns, busy]);

  // Lock body scroll in fullscreen mode
  useEffect(() => {
    if (!fullscreen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setFullscreen(false);
    };
    window.addEventListener('keydown', onEsc);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener('keydown', onEsc);
    };
  }, [fullscreen]);

  function stopSpeaking() {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  function speakText(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.98;
    utterance.pitch = 1.0;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }

  function toggleVoiceMic() {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser. You can type your question instead.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    stopSpeaking();
    const rec = new SpeechRec();
    rec.lang = language.toLowerCase().includes('hindi') ? 'hi-IN' : 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event: any) => {
      const transcript = event.results?.[0]?.[0]?.transcript || '';
      if (transcript.trim()) {
        setInput(transcript.trim());
        sendMessage(transcript.trim());
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  async function sendMessage(textToSend?: string) {
    const prompt = (textToSend ?? input).trim();
    if (!prompt || busy) return;

    setError('');
    setInput('');
    stopSpeaking();

    const nextTurns: TutorTurn[] = [...turns, { role: 'user', content: prompt }];
    setTurns(nextTurns);
    setBusy(true);

    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: await getHeaders(),
        body: JSON.stringify({
          mode: 'live-lesson',
          board: boardName,
          grade,
          subject,
          chapter,
          topic,
          language,
          question: prompt,
          history: turns.slice(-8).map((t) => ({ role: t.role, text: t.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reach tutor.');

      const { prose, board: nextBoard } = parseWhiteboardResponse(data.answer || '');
      setTurns((prev) => [...prev, { role: 'assistant', content: prose, board: nextBoard }]);

      if (nextBoard) {
        if (nextBoard.mode === 'append') {
          setBoard((prev) => {
            const startIdx = prev.steps.length + 1;
            setVisibleStepCount(startIdx);
            setTypingIndex(0);
            setActiveDiagramStage(0);
            return {
              ...prev,
              title: nextBoard.title || prev.title,
              steps: [...prev.steps, ...nextBoard.steps],
              diagram: nextBoard.diagram ?? prev.diagram,
            };
          });
        } else {
          setBoard(nextBoard);
          setVisibleStepCount(1);
          setTypingIndex(0);
          setActiveDiagramStage(0);
        }
      }

      if (autoSpeak && prose) {
        speakText(prose);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the live tutor.');
    } finally {
      setBusy(false);
    }
  }

  function handleReplayBoard() {
    setVisibleStepCount(1);
    setTypingIndex(0);
    setActiveDiagramStage(0);
  }

  function handleClearBoard() {
    setBoard({
      mode: 'replace',
      title: `${topic} — Clean Board`,
      steps: [{ text: 'Board cleared. Ask a question or tap "Next Step →" to write.', kind: 'note' }],
      diagram: null,
    });
    setVisibleStepCount(1);
    setTypingIndex(0);
    setActiveDiagramStage(0);
  }

  function handleSaveBoardNotes() {
    const lines = [
      `# ${board.title}`,
      ...board.steps.map((s, i) => `${i + 1}. ${s.text}`),
    ];
    if (board.diagram?.nodes?.length) {
      lines.push('', `Diagram (${board.diagram.title || board.diagram.type}):`);
      board.diagram.nodes.forEach((n) => lines.push(`- ${n.label}${n.detail ? `: ${n.detail}` : ''}`));
    }
    const text = lines.join('\n');
    if (onSaveNotes) {
      onSaveNotes(text);
    } else if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setSavedNotice('Saved board notes!');
    setTimeout(() => setSavedNotice(''), 2500);
  }

  const diagramLayout = useMemo(() => {
    const nodes = board.diagram?.nodes || [];
    const count = nodes.length;
    if (count === 0) return [];
    const width = 620;
    const padX = 64;
    const usable = width - padX * 2;
    const gap = count > 1 ? usable / (count - 1) : 0;
    return nodes.map((node, idx) => ({
      ...node,
      x: count === 1 ? width / 2 : padX + idx * gap,
      y: board.diagram?.type === 'timeline' ? 88 : idx % 2 === 0 ? 78 : 102,
    }));
  }, [board.diagram]);

  return (
    <div className={`lwt-shell ${fullscreen ? 'lwt-fullscreen' : ''}`}>
      {/* TOP BAR */}
      <div className="lwt-topbar">
        <div className="lwt-topbar-title">
          <span className="lwt-live-dot" aria-hidden="true" />
          <div style={{ minWidth: 0 }}>
            <strong>Live Whiteboard Tutor</strong>
            <span className="lwt-topbar-sub">
              Class {grade} · {subject} · {topic}
            </span>
          </div>
        </div>
        <div className="lwt-topbar-actions">
          <button
            type="button"
            className={`lwt-icon-btn ${autoSpeak ? 'active' : ''}`}
            onClick={() => {
              const next = !autoSpeak;
              setAutoSpeak(next);
              if (!next) stopSpeaking();
            }}
            title="Toggle automatic voice narration"
          >
            {autoSpeak ? '🔊 Voice On' : '🔇 Voice Off'}
          </button>
          <button
            type="button"
            className="lwt-icon-btn"
            onClick={() => setFullscreen((f) => !f)}
            title={fullscreen ? 'Exit fullscreen' : 'Open fullscreen whiteboard'}
          >
            {fullscreen ? '✕ Exit' : '⛶ Fullscreen'}
          </button>
        </div>
      </div>

      {/* MAIN RESPONSIVE GRID: stacked on mobile, side-by-side on desktop */}
      <div className="lwt-grid">
        {/* LEFT: LIVE WHITEBOARD */}
        <section className="lwt-board-pane" aria-label="Interactive whiteboard">
          <div className="lwt-board-toolbar">
            <span className="lwt-board-heading">{board.title}</span>
            <div className="lwt-board-btns">
              <button type="button" className="lwt-mini-btn" onClick={handleReplayBoard}>
                ↺ Replay
              </button>
              <button type="button" className="lwt-mini-btn" onClick={handleClearBoard}>
                🧽 Clear
              </button>
              <button type="button" className="lwt-mini-btn" onClick={handleSaveBoardNotes}>
                💾 Save
              </button>
            </div>
          </div>

          <div className="lwt-canvas">
            <div className="lwt-steps">
              {board.steps.slice(0, visibleStepCount).map((step, idx) => {
                const isActive = idx === visibleStepCount - 1;
                const displayText = isActive ? step.text.slice(0, typingIndex) : step.text;
                const stillWriting = isActive && typingIndex < step.text.length;
                return (
                  <div key={`${idx}-${step.text.slice(0, 12)}`} className={`lwt-step lwt-step-${step.kind || 'note'} ${isActive ? 'active' : ''}`}>
                    <span className="lwt-step-num">{idx + 1}</span>
                    <span className="lwt-step-text">
                      {displayText}
                      {stillWriting && <span className="lwt-marker-cursor" aria-hidden="true">✍️</span>}
                    </span>
                  </div>
                );
              })}
            </div>

            {board.diagram && diagramLayout.length > 0 && (
              <div className="lwt-diagram-card">
                <div className="lwt-diagram-title">
                  {board.diagram.title || `${board.diagram.type === 'timeline' ? 'Timeline' : 'Concept Diagram'}`}
                  <span className="lwt-diagram-stage">
                    Stage {Math.min(activeDiagramStage, diagramLayout.length)}/{diagramLayout.length}
                  </span>
                </div>
                <svg
                  viewBox="0 0 620 175"
                  className="lwt-diagram-svg"
                  role="img"
                  aria-label={board.diagram.title || 'Live whiteboard diagram'}
                >
                  <defs>
                    <marker id="lwt-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                      <path d="M 0 0 L 10 5 L 0 10 z" fill="#5B3EE8" />
                    </marker>
                  </defs>

                  {/* Connector lines */}
                  {(board.diagram.edges && board.diagram.edges.length > 0
                    ? board.diagram.edges
                    : diagramLayout.slice(0, -1).map((n, i) => ({
                        from: n.id,
                        to: diagramLayout[i + 1].id,
                        label: undefined,
                      }))
                  ).map((edge, idx) => {
                    const fromNode = diagramLayout.find((n) => n.id === edge.from);
                    const toNode = diagramLayout.find((n) => n.id === edge.to);
                    const toIdx = diagramLayout.findIndex((n) => n.id === edge.to);
                    if (!fromNode || !toNode || toIdx >= activeDiagramStage) return null;
                    const midX = (fromNode.x + toNode.x) / 2;
                    const midY = (fromNode.y + toNode.y) / 2 - 10;
                    return (
                      <g key={`edge-${idx}`}>
                        <line
                          x1={fromNode.x + 36}
                          y1={fromNode.y}
                          x2={toNode.x - 36}
                          y2={toNode.y}
                          stroke="#5B3EE8"
                          strokeWidth="2.5"
                          markerEnd="url(#lwt-arrow)"
                        />
                        {edge.label && (
                          <text x={midX} y={midY} textAnchor="middle" fill="#475569" fontSize="10" fontWeight="600">
                            {edge.label}
                          </text>
                        )}
                      </g>
                    );
                  })}

                  {/* Staged nodes */}
                  {diagramLayout.map((node, idx) => {
                    if (idx >= activeDiagramStage) return null;
                    const isLatest = idx === activeDiagramStage - 1;
                    return (
                      <g key={node.id} className="lwt-svg-node">
                        <rect
                          x={node.x - 52}
                          y={node.y - 26}
                          width="104"
                          height="52"
                          rx="12"
                          fill={isLatest ? '#EEF2FF' : '#FFFFFF'}
                          stroke={isLatest ? '#5B3EE8' : '#CBD5E1'}
                          strokeWidth={isLatest ? '2.5' : '1.5'}
                        />
                        <text
                          x={node.x}
                          y={node.detail ? node.y - 4 : node.y + 4}
                          textAnchor="middle"
                          fill="#0F172A"
                          fontSize="11"
                          fontWeight="700"
                        >
                          {node.label.slice(0, 16)}
                        </text>
                        {node.detail && (
                          <text x={node.x} y={node.y + 13} textAnchor="middle" fill="#64748B" fontSize="9">
                            {node.detail.slice(0, 18)}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            )}

            {savedNotice && <div className="lwt-saved-toast">✓ {savedNotice}</div>}
          </div>
        </section>

        {/* RIGHT: 1-ON-1 CONVERSATION */}
        <section className="lwt-chat-pane" aria-label="1-on-1 tutor conversation">
          <div className="lwt-chat-list">
            {turns.map((turn, idx) => (
              <div key={idx} className={`lwt-msg lwt-msg-${turn.role}`}>
                <div className="lwt-msg-head">
                  <strong>{turn.role === 'assistant' ? 'Tupan Tutor' : 'You'}</strong>
                  {turn.role === 'assistant' && (
                    <button
                      type="button"
                      className="lwt-speak-btn"
                      onClick={() => (speaking ? stopSpeaking() : speakText(turn.content))}
                    >
                      {speaking ? '⏹ Stop' : '🔊 Listen'}
                    </button>
                  )}
                </div>
                <p className="lwt-msg-body">{turn.content}</p>
              </div>
            ))}
            {busy && (
              <div className="lwt-msg lwt-msg-assistant">
                <div className="lwt-msg-head"><strong>Tupan Tutor</strong></div>
                <p className="lwt-msg-body" style={{ color: '#64748B' }}>Writing the next step on the whiteboard…</p>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {error && <div className="lwt-error">{error}</div>}

          {/* Quick lesson control chips */}
          <div className="lwt-quick-row">
            <button type="button" className="lwt-chip" disabled={busy} onClick={() => sendMessage(`Start a step-by-step live whiteboard lesson on "${topic}". Give a short roadmap and teach only Step 1.`)}>
              ▶ Start Lesson
            </button>
            <button type="button" className="lwt-chip" disabled={busy} onClick={() => sendMessage('Got it! Please move to the next small step on the whiteboard.')}>
              Next Step →
            </button>
            <button type="button" className="lwt-chip" disabled={busy} onClick={() => sendMessage('Can you give me a hint or simpler example?')}>
              💡 Hint
            </button>
            <button type="button" className="lwt-chip" disabled={busy} onClick={() => sendMessage('Please give a concise recap and a short 3-question review quiz.')}>
              ✓ Recap & Quiz
            </button>
          </div>

          {/* Input bar */}
          <form
            className="lwt-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
          >
            <button
              type="button"
              className={`lwt-mic-btn ${listening ? 'listening' : ''}`}
              onClick={toggleVoiceMic}
              title={listening ? 'Stop listening' : 'Ask aloud'}
            >
              {listening ? '⏹' : '🎤'}
            </button>
            <input
              type="text"
              className="lwt-input"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Answer or interrupt with any question…"
              disabled={busy}
            />
            <button type="submit" className="lwt-send-btn" disabled={busy || !input.trim()}>
              Send
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
