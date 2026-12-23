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

export interface AttachedQuestionFile {
  name: string;
  type: string;
  previewUrl?: string;
}

interface TutorTurn {
  role: 'user' | 'assistant';
  content: string;
  board?: WhiteboardState | null;
  attachment?: AttachedQuestionFile | null;
}

interface LiveWhiteboardTutorProps {
  boardName?: string;
  grade: number;
  subject: string;
  chapter: string;
  topic: string;
  language?: string;
  initialQuestion?: string;
  initialAttachment?: AttachedQuestionFile | null;
  autoStart?: boolean;
  getHeaders: () => Promise<Record<string, string>>;
  onSaveNotes?: (noteText: string) => void;
  onContinueNext?: () => void;
  onBackToCourse?: () => void;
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

function TutorAvatar({ size = 38 }: { size?: number }) {
  return (
    <div
      className="lwt-avatar"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <div className="lwt-avatar-eyes">
        <span />
        <span />
      </div>
    </div>
  );
}

export default function LiveWhiteboardTutor({
  boardName = 'CBSE',
  grade,
  subject,
  chapter,
  topic,
  language = 'English',
  initialQuestion,
  initialAttachment,
  autoStart = false,
  getHeaders,
  onSaveNotes,
  onContinueNext,
  onBackToCourse,
}: LiveWhiteboardTutorProps) {
  const [board, setBoard] = useState<WhiteboardState>(() => buildInitialBoard(subject, chapter, topic));
  const [visibleStepCount, setVisibleStepCount] = useState(1);
  const [typingIndex, setTypingIndex] = useState(0);
  const [activeDiagramStage, setActiveDiagramStage] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [checkResponse, setCheckResponse] = useState<'yes' | 'hint' | 'recheck' | null>(null);
  const [quizChoice, setQuizChoice] = useState<string | null>(null);
  const [lectureLang, setLectureLang] = useState<'English' | 'Hindi' | 'Marathi'>(() => {
    const low = language.toLowerCase();
    return low.includes('marathi') ? 'Marathi' : low.includes('hindi') ? 'Hindi' : 'English';
  });

  // One-time lesson rating (persisted so it never asks again after submission)
  const [hasRatedOnce, setHasRatedOnce] = useState<boolean>(false);
  const [ratingStars, setRatingStars] = useState<number>(0);
  const [ratingHover, setRatingHover] = useState<number>(0);
  const [ratingFeedback, setRatingFeedback] = useState<string>('');
  const [ratingJustSubmitted, setRatingJustSubmitted] = useState<boolean>(false);

  const [turns, setTurns] = useState<TutorTurn[]>([
    {
      role: 'assistant',
      content: `Hi! I'm Tupan, your calm 1-on-1 tutor for Class ${grade} ${subject}. Ready to learn "${topic}" step by step on the whiteboard? Tell me your comfort level or tap "Start Lesson".`,
      board: buildInitialBoard(subject, chapter, topic),
    },
  ]);
  const [pinnedQuestion, setPinnedQuestion] = useState<string>(initialQuestion || '');
  const [attachedFile, setAttachedFile] = useState<AttachedQuestionFile | null>(initialAttachment || null);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  const [listening, setListening] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');

  const chatEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUnlockedRef = useRef<boolean>(false);
  const autoSentRef = useRef<string>('');
  const lastPromptRef = useRef<string>('');
  const autoStartedTopicRef = useRef<string>('');

  // Load saved lecture language preference (English / Hindi / Marathi)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const saved = localStorage.getItem('tz_lecture_language');
      if (saved === 'English' || saved === 'Hindi' || saved === 'Marathi') {
        setLectureLang(saved);
      }
    } catch {}
  }, []);

  function handleSelectLanguage(next: 'English' | 'Hindi' | 'Marathi') {
    setLectureLang(next);
    try {
      localStorage.setItem('tz_lecture_language', next);
    } catch {}
    stopSpeaking();
    sendMessage(
      `Please continue teaching "${topic}" in ${next} on the whiteboard (rewrite the current step clearly in ${next}).`,
      null,
      next
    );
  }

  // Load one-time rating flag from localStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      if (localStorage.getItem('tz_lesson_rating_submitted') === 'true') {
        setHasRatedOnce(true);
      }
    } catch {}
  }, []);

  // Reset board cleanly when topic changes
  useEffect(() => {
    const initial = buildInitialBoard(subject, chapter, topic);
    setBoard(initial);
    setVisibleStepCount(1);
    setTypingIndex(0);
    setActiveDiagramStage(0);
    setPaused(false);
    setShowSummary(false);
    setCheckResponse(null);
    setQuizChoice(null);
    setError('');
    setSavedNotice('');
    setTurns([
      {
        role: 'assistant',
        content: `Hi! I'm Tupan, your calm 1-on-1 tutor for Class ${grade} ${subject}. Ready to explore "${topic}" together? Tap "Start Lesson" or ask any doubt.`,
        board: initial,
      },
    ]);
    stopSpeaking();
  }, [grade, subject, chapter, topic]);

  // If launched from Doubt-Solving bar with a prefilled question
  useEffect(() => {
    if (initialQuestion && initialQuestion !== autoSentRef.current) {
      autoSentRef.current = initialQuestion;
      setPinnedQuestion(initialQuestion);
      if (initialAttachment) setAttachedFile(initialAttachment);
      sendMessage(initialQuestion, initialAttachment || null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion]);

  // Auto-generate a tailored step-by-step live whiteboard lecture when opening a topic
  useEffect(() => {
    if (!autoStart || initialQuestion) return;
    const topicSig = `${grade}|${subject}|${chapter}|${topic}`;
    if (autoStartedTopicRef.current === topicSig) return;
    autoStartedTopicRef.current = topicSig;
    sendMessage(
      `Start a step-by-step live whiteboard lecture on "${topic}" (${subject}, Class ${grade}). Give a brief 3-bullet roadmap and teach Step 1 with clear working on the whiteboard.`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart, grade, subject, chapter, topic, initialQuestion]);

  // Synchronized marker writing animation (respects Pause)
  useEffect(() => {
    if (paused || showSummary) return;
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
      }, 460);
      return () => clearTimeout(nextTimer);
    }
  }, [board.steps, visibleStepCount, typingIndex, paused, showSummary]);

  // Staged diagram reveal (respects Pause)
  useEffect(() => {
    if (paused || showSummary) return;
    const nodeCount = board.diagram?.nodes?.length || 0;
    if (nodeCount === 0) {
      setActiveDiagramStage(0);
      return;
    }
    if (activeDiagramStage < nodeCount) {
      const timer = setTimeout(() => {
        setActiveDiagramStage((prev) => prev + 1);
      }, 780);
      return () => clearTimeout(timer);
    }
  }, [board.diagram, activeDiagramStage, paused, showSummary]);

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

  // Unlock HTML5 audio inside the user's tap gesture so iOS/Android allow async playback
  function unlockMobileAudio() {
    if (audioUnlockedRef.current || typeof window === 'undefined') return;
    const el = audioRef.current;
    if (!el) return;
    try {
      el.muted = true;
      el.src = 'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          el.pause();
          el.muted = false;
          el.currentTime = 0;
          audioUnlockedRef.current = true;
        }).catch(() => {
          el.muted = false;
        });
      }
    } catch {
      el.muted = false;
    }
  }

  function stopSpeaking() {
    const el = audioRef.current;
    if (el) {
      try {
        el.pause();
        el.currentTime = 0;
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setSpeaking(false);
  }

  function pickBestBrowserVoice(targetLang: string): SpeechSynthesisVoice | null {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const prefix = targetLang.slice(0, 2).toLowerCase();
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    const exact = matching.filter((v) => v.lang.toLowerCase() === targetLang.toLowerCase());
    const pool = exact.length > 0 ? exact : matching.length > 0 ? matching : voices;
    return (
      pool.find((v) => /natural|neural|google|enhanced|premium/i.test(v.name)) ||
      pool.find((v) => /heera|rishi|lekha|veena|samantha|ava|aria/i.test(v.name)) ||
      pool[0] ||
      null
    );
  }

  function speakWithBrowserFallback(text: string) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setSpeaking(false);
      setAudioBlocked(true);
      return;
    }
    window.speechSynthesis.cancel();
    const targetLang = lectureLang === 'Marathi' ? 'mr-IN' : lectureLang === 'Hindi' ? 'hi-IN' : 'en-IN';
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    const best = pickBestBrowserVoice(targetLang);
    if (best) utterance.voice = best;
    utterance.rate = 0.94;
    utterance.pitch = 1.0;
    utterance.onstart = () => {
      setSpeaking(true);
      setAudioBlocked(false);
    };
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => {
      setSpeaking(false);
      setAudioBlocked(true);
    };
    window.speechSynthesis.speak(utterance);
  }

  function speakText(text: string, fromUserTap = false) {
    if (muted || typeof window === 'undefined') return;
    const clean = text
      .replace(/[*_`#>~|]+/g, ' ')
      .replace(/->|→/g, ' gives ')
      .replace(/\be\.g\.\s*/gi, 'for example, ')
      .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, ' ')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 850);
    if (!clean) return;
    setAudioBlocked(false);

    if (fromUserTap) {
      audioUnlockedRef.current = true;
    }

    const el = audioRef.current;
    const langCode = lectureLang === 'Hindi' ? 'hi' : lectureLang === 'Marathi' ? 'mr' : 'en-IN';

    const ttsUrl = `/api/tts?lang=${encodeURIComponent(langCode)}&text=${encodeURIComponent(clean)}`;

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (el) {
      try {
        el.muted = false;
        el.volume = 1;
        el.pause();
        el.src = ttsUrl;
        el.load();
        el.onplaying = () => {
          setSpeaking(true);
          setAudioBlocked(false);
        };
        el.onended = () => setSpeaking(false);
        el.onerror = () => speakWithBrowserFallback(clean);
        const playPromise = el.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {
            setSpeaking(false);
            setAudioBlocked(true);
          });
        }
        return;
      } catch {
        speakWithBrowserFallback(clean);
        return;
      }
    }

    speakWithBrowserFallback(clean);
  }

  function togglePause() {
    const next = !paused;
    setPaused(next);
    if (audioRef.current) {
      try {
        if (next) audioRef.current.pause();
        else if (audioRef.current.src) audioRef.current.play().catch(() => {});
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      if (next) window.speechSynthesis.pause();
      else window.speechSynthesis.resume();
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    if (next) stopSpeaking();
  }

  function toggleVoiceMic() {
    if (typeof window === 'undefined') return;
    const SpeechRec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRec) {
      setError('Voice input is not supported in this browser. Type your question instead.');
      return;
    }

    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    stopSpeaking();
    const rec = new SpeechRec();
    rec.lang = lectureLang === 'Marathi' ? 'mr-IN' : lectureLang === 'Hindi' ? 'hi-IN' : 'en-IN';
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

  function handleFilePick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const previewUrl = file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined;
    setAttachedFile({ name: file.name, type: file.type, previewUrl });
    e.target.value = '';
  }

  async function sendMessage(
    textToSend?: string,
    fileOverride?: AttachedQuestionFile | null,
    langOverride?: 'English' | 'Hindi' | 'Marathi'
  ) {
    const file = fileOverride !== undefined ? fileOverride : attachedFile;
    const activeLang = langOverride || lectureLang;
    const baseText = (textToSend ?? input).trim();
    const prompt = baseText || (file ? `Please help me solve the attached file: ${file.name}` : '');
    if (!prompt || busy) return;

    lastPromptRef.current = prompt;
    unlockMobileAudio();
    setError('');
    setInput('');
    setCheckResponse(null);
    setShowSummary(false);
    stopSpeaking();

    if (!pinnedQuestion) setPinnedQuestion(prompt);

    const nextTurns: TutorTurn[] = [...turns, { role: 'user', content: prompt, attachment: file }];
    setTurns(nextTurns);
    setBusy(true);

    try {
      const contextualQuestion = file
        ? `${prompt}\n[Learner attached ${file.type || 'file'}: ${file.name}. Note: image/PDF OCR is not enabled on this server yet, so ask the learner to confirm any key text/numbers if needed and guide them step by step.]`
        : prompt;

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
          language: activeLang,
          question: contextualQuestion,
          history: turns.slice(-8).map((t) => ({ role: t.role, text: t.content })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not reach tutor.');

      const { prose, board: nextBoard } = parseWhiteboardResponse(data.answer || '');
      setTurns((prev) => [...prev, { role: 'assistant', content: prose, board: nextBoard }]);
      setAttachedFile(null);

      if (nextBoard) {
        setPaused(false);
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

      if (!muted && prose) {
        speakText(prose);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the live tutor.');
    } finally {
      setBusy(false);
    }
  }

  function handleReplayBoard() {
    setPaused(false);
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
      `# ${board.title} (${subject} · Class ${grade})`,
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
    setSavedNotice('Notes saved to your study notebook');
    setTimeout(() => setSavedNotice(''), 2600);
  }

  function handleEndLesson() {
    stopSpeaking();
    setPaused(true);
    setShowSummary(true);
  }

  function handleSubmitRating() {
    if (ratingStars < 1) return;
    try {
      localStorage.setItem('tz_lesson_rating_submitted', 'true');
      localStorage.setItem(
        'tz_lesson_rating_data',
        JSON.stringify({
          stars: ratingStars,
          improvement: ratingFeedback.trim(),
          grade,
          subject,
          chapter,
          topic,
          submittedAt: new Date().toISOString(),
        })
      );
    } catch {}
    setHasRatedOnce(true);
    setRatingJustSubmitted(true);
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

  const latestTutorMessage = useMemo(() => {
    for (let i = turns.length - 1; i >= 0; i--) {
      if (turns[i].role === 'assistant') return turns[i].content;
    }
    return '';
  }, [turns]);

  const reviewQuizOptions = [
    { id: 'a', label: `Apply the core steps of ${topic} to a simple example` },
    { id: 'b', label: 'Skip straight to memorizing the final answer without steps' },
    { id: 'c', label: 'Ignore definitions and change units randomly' },
  ];

  return (
    <div className={`lwt-shell ${fullscreen ? 'lwt-fullscreen' : ''}`}>
      {/* Persistent mobile-safe HTML5 audio element (unlocked on first user tap) */}
      <audio ref={audioRef} playsInline preload="none" style={{ display: 'none' }} />
      {/* CALM TUTOR TOP BAR */}
      <div className="lwt-topbar">
        <div className="lwt-topbar-title">
          <div className={`lwt-avatar-wrap ${speaking ? 'speaking' : ''}`}>
            <TutorAvatar size={38} />
          </div>
          <div style={{ minWidth: 0 }}>
            <strong>Tupan · Live Session</strong>
            <span className="lwt-topbar-sub">
              Class {grade} · {subject} · {topic}
            </span>
          </div>
        </div>
        <div className="lwt-topbar-actions">
          <button
            type="button"
            className={`lwt-icon-btn ${muted ? '' : 'active'}`}
            onClick={toggleMute}
            aria-label={muted ? 'Unmute tutor voice' : 'Mute tutor voice'}
          >
            {muted ? '🔇 Muted' : '🔊 Voice'}
          </button>
          <button
            type="button"
            className="lwt-icon-btn"
            onClick={togglePause}
            aria-label={paused ? 'Resume lesson' : 'Pause lesson'}
          >
            {paused ? '▶ Resume' : '⏸ Pause'}
          </button>
          <button
            type="button"
            className="lwt-icon-btn"
            onClick={() => setFullscreen((f) => !f)}
            aria-label={fullscreen ? 'Exit expanded board' : 'Expand whiteboard'}
          >
            {fullscreen ? '✕ Exit' : '⛶ Expand'}
          </button>
          <button
            type="button"
            className="lwt-icon-btn lwt-end-btn"
            onClick={handleEndLesson}
            aria-label="End lesson and view summary"
          >
            End
          </button>
        </div>
      </div>

      {/* PINNED ORIGINAL QUESTION (for Doubt-Solving continuity) */}
      {pinnedQuestion && !showSummary && (
        <div className="lwt-pinned-q">
          <span className="lwt-pinned-label">Your question</span>
          <span className="lwt-pinned-text">{pinnedQuestion}</span>
        </div>
      )}

      {/* LESSON SUMMARY SCREEN */}
      {showSummary ? (
        <div className="lwt-summary">
          <div className="lwt-summary-head">
            <TutorAvatar size={46} />
            <div>
              <h3>Lesson Complete — Great work!</h3>
              <p>{subject} · {topic}</p>
            </div>
          </div>

          <div className="lwt-summary-card">
            <h4>✓ Key Takeaways</h4>
            <ul>
              {board.steps.slice(0, 5).map((s, i) => (
                <li key={i}>{s.text}</li>
              ))}
            </ul>
            <button type="button" className="lwt-mini-btn lwt-save-strong" onClick={handleSaveBoardNotes}>
              💾 Save Notes to Notebook
            </button>
            {savedNotice && <span className="lwt-summary-saved">✓ {savedNotice}</span>}
          </div>

          <div className="lwt-summary-card">
            <h4>Quick Review Check</h4>
            <p className="lwt-summary-q">Which study habit helps you truly master <strong>{topic}</strong>?</p>
            <div className="lwt-quiz-opts">
              {reviewQuizOptions.map((opt) => {
                const selected = quizChoice === opt.id;
                const isCorrect = opt.id === 'a';
                return (
                  <button
                    key={opt.id}
                    type="button"
                    className={`lwt-quiz-opt ${selected ? (isCorrect ? 'correct' : 'wrong') : ''}`}
                    onClick={() => setQuizChoice(opt.id)}
                  >
                    <span>{selected ? (isCorrect ? '✓' : '↺') : opt.id.toUpperCase()}</span>
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
            {quizChoice && (
              <p className="lwt-quiz-feedback">
                {quizChoice === 'a'
                  ? 'Spot on! Working through each step builds real confidence.'
                  : 'Good try — breaking a problem into clear steps always works best. Try option A!'}
              </p>
            )}
          </div>

          {/* One-time 5-star rating card (hidden forever after first submission) */}
          {!hasRatedOnce && (
            <div className="lwt-summary-card lwt-rating-card">
              <h4>How was this lesson?</h4>
              <p className="lwt-rating-sub">Rate your experience once — we won&apos;t ask again.</p>
              <div className="lwt-stars-row" role="radiogroup" aria-label="Rate this lesson from 1 to 5 stars">
                {[1, 2, 3, 4, 5].map((star) => {
                  const filled = star <= (ratingHover || ratingStars);
                  return (
                    <button
                      key={star}
                      type="button"
                      className={`lwt-star-btn ${filled ? 'filled' : ''}`}
                      onMouseEnter={() => setRatingHover(star)}
                      onMouseLeave={() => setRatingHover(0)}
                      onClick={() => setRatingStars(star)}
                      role="radio"
                      aria-checked={ratingStars === star}
                      aria-label={`${star} star${star > 1 ? 's' : ''}`}
                    >
                      ★
                    </button>
                  );
                })}
              </div>
              <textarea
                className="lwt-rating-input"
                rows={2}
                value={ratingFeedback}
                onChange={(e) => setRatingFeedback(e.target.value)}
                placeholder="What can be improved? (optional)"
                aria-label="What can be improved (optional)"
              />
              <button
                type="button"
                className="lwt-primary-btn"
                disabled={ratingStars < 1}
                onClick={handleSubmitRating}
                style={{ opacity: ratingStars < 1 ? 0.55 : 1 }}
              >
                Submit Rating
              </button>
            </div>
          )}

          {ratingJustSubmitted && (
            <div className="lwt-rating-thanks" role="status">
              ✓ Thank you for rating ({ratingStars}/5 ★)! We won&apos;t ask you again.
            </div>
          )}

          <div className="lwt-summary-actions">
            <button
              type="button"
              className="lwt-primary-btn"
              onClick={() => {
                setShowSummary(false);
                if (onContinueNext) onContinueNext();
              }}
            >
              Continue Learning →
            </button>
            <button
              type="button"
              className="lwt-secondary-btn"
              onClick={() => {
                setShowSummary(false);
                setPaused(false);
              }}
            >
              ↺ Retry a Question
            </button>
            {onBackToCourse && (
              <button type="button" className="lwt-secondary-btn" onClick={onBackToCourse}>
                Return to Course
              </button>
            )}
          </div>
        </div>
      ) : (
        /* MAIN RESPONSIVE GRID: stacked on phones, side-by-side on desktop */
        <div className="lwt-grid">
          {/* LEFT: INTERACTIVE WHITEBOARD */}
          <section className="lwt-board-pane" aria-label="Interactive whiteboard">
            <div className="lwt-board-toolbar">
              <span className="lwt-board-heading">{board.title}</span>
              <div className="lwt-board-btns" style={{ flexWrap: 'wrap' }}>
                {([
                  { id: 'English', label: 'EN' },
                  { id: 'Hindi', label: 'हिंदी' },
                  { id: 'Marathi', label: 'मराठी' },
                ] as const).map((lng) => (
                  <button
                    key={lng.id}
                    type="button"
                    className="lwt-mini-btn"
                    onClick={() => handleSelectLanguage(lng.id)}
                    aria-pressed={lectureLang === lng.id}
                    style={{
                      background: lectureLang === lng.id ? '#6D28D9' : '#F3EEFF',
                      color: lectureLang === lng.id ? '#FFFFFF' : '#5B21B6',
                      borderColor: lectureLang === lng.id ? '#6D28D9' : '#DDD6FE',
                    }}
                  >
                    {lng.label}
                  </button>
                ))}
                <button type="button" className="lwt-mini-btn" onClick={handleReplayBoard}>
                  ↺ Replay
                </button>
                <button type="button" className="lwt-mini-btn" onClick={handleClearBoard}>
                  Clear
                </button>
                <button type="button" className="lwt-mini-btn" onClick={handleSaveBoardNotes}>
                  💾 Save
                </button>
              </div>
            </div>

            {/* Synchronized step progress bar */}
            <div
              className="lwt-progress-track"
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={Math.max(1, board.steps.length)}
              aria-valuenow={visibleStepCount}
              aria-label="Whiteboard writing progress"
            >
              <div
                className="lwt-progress-fill"
                style={{
                  width: `${board.steps.length > 0 ? Math.min(100, (visibleStepCount / board.steps.length) * 100) : 0}%`,
                }}
              />
            </div>

            <div className="lwt-canvas">
              <div className="lwt-steps">
                {board.steps.slice(0, visibleStepCount).map((step, idx) => {
                  const isActive = idx === visibleStepCount - 1;
                  const displayText = isActive ? step.text.slice(0, typingIndex) : step.text;
                  const stillWriting = isActive && typingIndex < step.text.length && !paused;
                  return (
                    <div
                      key={`${idx}-${step.text.slice(0, 12)}`}
                      className={`lwt-step lwt-step-${step.kind || 'note'} ${isActive ? 'active' : ''}`}
                    >
                      <span className="lwt-step-num">{idx + 1}</span>
                      <span className="lwt-step-text">
                        {displayText}
                        {stillWriting && <span className="lwt-marker-cursor" aria-hidden="true">✏️</span>}
                      </span>
                    </div>
                  );
                })}
              </div>

              {board.diagram && diagramLayout.length > 0 && (
                <div className="lwt-diagram-card">
                  <div className="lwt-diagram-title">
                    {board.diagram.title || (board.diagram.type === 'timeline' ? 'Timeline' : 'Concept Diagram')}
                    <span className="lwt-diagram-stage">
                      Step {Math.min(activeDiagramStage, diagramLayout.length)}/{diagramLayout.length}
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
                        <path d="M 0 0 L 10 5 L 0 10 z" fill="#6D28D9" />
                      </marker>
                    </defs>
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
                            stroke="#6D28D9"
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
                            rx="14"
                            fill={isLatest ? '#F3EEFF' : '#FFFFFF'}
                            stroke={isLatest ? '#6D28D9' : '#DDD6FE'}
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

              {/* Quick understanding check */}
              {turns.length > 1 && !busy && (
                <div className="lwt-check-card">
                  <span className="lwt-check-title">Quick check: Does this step make sense?</span>
                  <div className="lwt-check-btns">
                    <button
                      type="button"
                      className={`lwt-check-btn ${checkResponse === 'yes' ? 'active' : ''}`}
                      onClick={() => {
                        setCheckResponse('yes');
                        sendMessage('Yes, that makes sense! Please move to the next step.');
                      }}
                    >
                      ✓ Got it
                    </button>
                    <button
                      type="button"
                      className={`lwt-check-btn ${checkResponse === 'hint' ? 'active' : ''}`}
                      onClick={() => {
                        setCheckResponse('hint');
                        sendMessage('Can you give me a simpler example or hint for this step?');
                      }}
                    >
                      💡 Simpler example
                    </button>
                    <button
                      type="button"
                      className={`lwt-check-btn ${checkResponse === 'recheck' ? 'active' : ''}`}
                      onClick={() => {
                        setCheckResponse('recheck');
                        sendMessage('Please explain this step again slowly.');
                      }}
                    >
                      ↺ Explain again
                    </button>
                  </div>
                </div>
              )}

              {savedNotice && <div className="lwt-saved-toast">✓ {savedNotice}</div>}
            </div>
          </section>

          {/* RIGHT: 1-ON-1 CONVERSATION & ASK A QUESTION */}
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
                        onClick={() => (speaking ? stopSpeaking() : speakText(turn.content, true))}
                      >
                        {speaking ? '⏹ Stop' : '🔊 Listen'}
                      </button>
                    )}
                  </div>
                  {turn.attachment && (
                    <div className="lwt-attachment-pill">
                      📎 {turn.attachment.name}
                    </div>
                  )}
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

            {audioBlocked && latestTutorMessage && !muted && (
              <button
                type="button"
                className="lwt-chip"
                style={{ margin: '0 12px 8px', alignSelf: 'flex-start' }}
                onClick={() => speakText(latestTutorMessage, true)}
              >
                🔊 Tap to hear Tupan
              </button>
            )}

            {error && (
              <div className="lwt-error" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                <span>{error}</span>
                <button
                  type="button"
                  className="lwt-mini-btn"
                  onClick={() => sendMessage(lastPromptRef.current || `Teach me about "${topic}" step by step.`)}
                >
                  ↺ Retry
                </button>
              </div>
            )}

            {attachedFile && (
              <div className="lwt-pending-file">
                <span>📎 {attachedFile.name}</span>
                <button type="button" onClick={() => setAttachedFile(null)} aria-label="Remove attachment">
                  ✕
                </button>
              </div>
            )}

            {/* Quick action chips */}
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
              <button type="button" className="lwt-chip" disabled={busy} onClick={handleEndLesson}>
                ✓ Summary & Quiz
              </button>
            </div>

            {/* Always-accessible Ask a Question input bar */}
            <form
              className="lwt-input-bar"
              onSubmit={(e) => {
                e.preventDefault();
                sendMessage();
              }}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,.pdf"
                onChange={handleFilePick}
                style={{ display: 'none' }}
              />
              <button
                type="button"
                className="lwt-mic-btn"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach photo or PDF"
                title="Attach photo or PDF"
              >
                📎
              </button>
              <button
                type="button"
                className={`lwt-mic-btn ${listening ? 'listening' : ''}`}
                onClick={toggleVoiceMic}
                aria-label={listening ? 'Stop voice input' : 'Ask aloud'}
                title={listening ? 'Stop listening' : 'Ask aloud'}
              >
                {listening ? '⏹' : '🎤'}
              </button>
              <input
                type="text"
                className="lwt-input"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask a question or reply…"
                disabled={busy}
                aria-label="Ask your tutor a question"
              />
              <button type="submit" className="lwt-send-btn" disabled={busy || (!input.trim() && !attachedFile)}>
                Ask
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
