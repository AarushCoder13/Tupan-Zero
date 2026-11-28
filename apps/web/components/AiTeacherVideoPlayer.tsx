'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  VideoLessonPayload,
  VideoScene,
  DEFAULT_TEACHER,
  DiagramSpec,
} from '@/lib/video-types';

export interface TtsLanguage {
  code: string;
  name: string;
  native: string;
  flag: string;
}

export const TTS_LANGUAGES: TtsLanguage[] = [
  { code: 'en', name: 'English', native: 'English', flag: '🇬🇧' },
  { code: 'hi', name: 'Hindi', native: 'हिन्दी', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', native: 'मराठी', flag: '🇮🇳' },
  { code: 'gu', name: 'Gujarati', native: 'ગુજરાતી', flag: '🇮🇳' },
  { code: 'bn', name: 'Bengali', native: 'বাংলা', flag: '🇮🇳' },
  { code: 'ta', name: 'Tamil', native: 'தமிழ்', flag: '🇮🇳' },
  { code: 'te', name: 'Telugu', native: 'తెలుగు', flag: '🇮🇳' },
  { code: 'kn', name: 'Kannada', native: 'ಕನ್ನಡ', flag: '🇮🇳' },
  { code: 'ml', name: 'Malayalam', native: 'മലയാളം', flag: '🇮🇳' },
  { code: 'pa', name: 'Punjabi', native: 'ਪੰਜਾਬੀ', flag: '🇮🇳' },
  { code: 'ur', name: 'Urdu', native: 'اردو', flag: '🇵🇰' },
  { code: 'sa', name: 'Sanskrit', native: 'संस्कृतम्', flag: '🇮🇳' },
  { code: 'es', name: 'Spanish', native: 'Español', flag: '🇪🇸' },
  { code: 'fr', name: 'French', native: 'Français', flag: '🇫🇷' },
  { code: 'de', name: 'German', native: 'Deutsch', flag: '🇩🇪' },
];

interface AiTeacherVideoPlayerProps {
  lessonVideo: VideoLessonPayload | null;
  topic: string;
  subject: string;
  chapter: string;
  grade: number;
  onAskDoubt?: (contextPrompt: string) => void;
  onGenerationComplete?: (payload: VideoLessonPayload) => void;
  videoBusy?: boolean;
  onGenerateClick?: () => void;
}

export default function AiTeacherVideoPlayer({
  lessonVideo,
  topic,
  subject,
  chapter,
  grade,
  onAskDoubt,
  videoBusy = false,
  onGenerateClick,
}: AiTeacherVideoPlayerProps) {
  // Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentSceneIdx, setCurrentSceneIdx] = useState<number>(0);
  const [sceneElapsed, setSceneElapsed] = useState<number>(0);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState<boolean>(true);
  const [ttsLanguage, setTtsLanguage] = useState<string>('en');

  // Load saved TTS language preference from localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('tupan_tts_lang');
        if (saved && TTS_LANGUAGES.some((l) => l.code === saved)) {
          setTtsLanguage(saved);
        }
      } catch {}
    }
  }, []);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [selectedPracticeOption, setSelectedPracticeOption] = useState<string | null>(null);

  // Hands-free Voice Doubt Solver State
  const [voiceDoubtOpen, setVoiceDoubtOpen] = useState(false);
  const [isListeningDoubt, setIsListeningDoubt] = useState(false);
  const [voiceTranscript, setVoiceTranscript] = useState('');
  const [voiceAnswer, setVoiceAnswer] = useState('');
  const [voiceThinking, setVoiceThinking] = useState(false);
  const speechRecognitionRef = useRef<any>(null);

  // Character animation state
  const [isBlinking, setIsBlinking] = useState<boolean>(false);
  const [isTalking, setIsTalking] = useState<boolean>(false);
  const [isRotatedLandscape, setIsRotatedLandscape] = useState<boolean>(false);
  const [voiceEnabled, setVoiceEnabled] = useState<boolean>(true);

  // Player Container & Audio Refs
  const playerContainerRef = useRef<HTMLDivElement>(null);
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const scenes = lessonVideo?.scenes || [];
  const activeScene: VideoScene | undefined = scenes[currentSceneIdx];

  // Total duration & total elapsed computation
  const totalDuration = useMemo(() => {
    return scenes.reduce((acc, sc) => acc + sc.duration, 0);
  }, [scenes]);

  const totalElapsed = useMemo(() => {
    let acc = 0;
    for (let i = 0; i < currentSceneIdx; i++) {
      acc += scenes[i]?.duration || 0;
    }
    return acc + sceneElapsed;
  }, [scenes, currentSceneIdx, sceneElapsed]);

  // Format MM:SS
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  // Blinking effect
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      setIsBlinking(true);
      setTimeout(() => setIsBlinking(false), 160);
    }, 3800);
    return () => clearInterval(blinkInterval);
  }, []);

  // Resume watching from localStorage
  useEffect(() => {
    if (!lessonVideo?.cacheKey) return;
    try {
      const savedTime = localStorage.getItem(`tupan_video_time_${lessonVideo.cacheKey}`);
      if (savedTime && Number(savedTime) > 0 && Number(savedTime) < totalDuration) {
        let t = Number(savedTime);
        let idx = 0;
        for (let i = 0; i < scenes.length; i++) {
          if (t <= scenes[i].duration) {
            idx = i;
            break;
          }
          t -= scenes[i].duration;
        }
        setCurrentSceneIdx(idx);
        setSceneElapsed(t);
      }
    } catch {
      // LocalStorage unavailable
    }
  }, [lessonVideo?.cacheKey, scenes, totalDuration]);

  // Save watching progress
  useEffect(() => {
    if (!lessonVideo?.cacheKey || totalElapsed <= 0) return;
    try {
      localStorage.setItem(`tupan_video_time_${lessonVideo.cacheKey}`, String(Math.floor(totalElapsed)));
    } catch {
      // Ignore
    }
  }, [lessonVideo?.cacheKey, totalElapsed]);

  // Preload speech synthesis voices on mount
  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  }, []);

  // Web Speech Fallback Engine
  const fallbackWebSpeech = useCallback(
    (text: string, lang: string) => {
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.rate = playbackSpeed * 0.95;
        utterance.pitch = 1.0;
        const voices = window.speechSynthesis.getVoices() || [];
        const matchVoice = voices.find((v) => v.lang.toLowerCase().startsWith(lang));
        if (matchVoice) {
          utterance.voice = matchVoice;
          utterance.lang = matchVoice.lang;
        } else {
          utterance.lang = lang === 'hi' ? 'hi-IN' : 'en-US';
        }
        utterance.onstart = () => setIsTalking(true);
        utterance.onend = () => setIsTalking(false);
        utterance.onerror = () => setIsTalking(false);
        speechRef.current = utterance;
        (window as any).__tupanUtterance = utterance;
        if (window.speechSynthesis.paused) {
          window.speechSynthesis.resume();
        }
        window.speechSynthesis.speak(utterance);
      } catch (e) {
        console.log('Web speech fallback error:', e);
      }
    },
    [playbackSpeed]
  );

  // Stop both HTML5 Audio & Web Speech
  const stopSpeech = useCallback(() => {
    if (audioRef.current) {
      try {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      } catch {}
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
    setIsTalking(false);
  }, []);

  // Play Narration for current scene: Universal HTML5 Audio (Multilingual) + Web Speech fallback
  const playSceneNarration = useCallback(
    (scene: VideoScene, overrideLang?: string) => {
      if (typeof window === 'undefined' || !voiceEnabled) return;

      const currentLang = overrideLang || ttsLanguage;
      const rawText =
        (currentLang === 'hi' && scene.narrationHindi
          ? scene.narrationHindi
          : scene.narration) ||
        scene.title ||
        '';

      if (!rawText.trim()) return;

      stopSpeech();

      const cleanText = rawText.replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim();

      // 1. Primary Engine: Universal HTML5 Audio stream (multilingual translation & speech)
      try {
        if (!audioRef.current) {
          audioRef.current = new Audio();
        }
        const audio = audioRef.current;
        audio.pause();
        audio.currentTime = 0;
        audio.playbackRate = playbackSpeed;
        audio.src = `/api/tts?text=${encodeURIComponent(cleanText)}&lang=${currentLang}`;

        audio.onplay = () => {
          setIsTalking(true);
        };
        audio.onended = () => {
          setIsTalking(false);
        };
        audio.onerror = (e) => {
          console.log('HTML5 Audio playback error, using Web Speech fallback:', e);
          fallbackWebSpeech(cleanText, currentLang);
        };

        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch((err) => {
            console.log('HTML5 Audio autoplay prevented, using Web Speech fallback:', err);
            fallbackWebSpeech(cleanText, currentLang);
          });
        }
      } catch (err) {
        console.log('Audio element error, using Web Speech fallback:', err);
        fallbackWebSpeech(cleanText, currentLang);
      }
    },
    [playbackSpeed, ttsLanguage, voiceEnabled, stopSpeech, fallbackWebSpeech]
  );

  // Play / Pause Toggle (with audio context warm-up for mobile)
  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeech();
    } else {
      setIsPlaying(true);
      // Pre-initialize and warm up HTML5 Audio on user tap to satisfy mobile browser audio gesture policies
      if (typeof window !== 'undefined') {
        try {
          if (!audioRef.current) {
            audioRef.current = new Audio();
          }
          if ('speechSynthesis' in window && window.speechSynthesis.paused) {
            window.speechSynthesis.resume();
          }
        } catch {}
      }
      if (activeScene) {
        playSceneNarration(activeScene);
      }
    }
  };

  // Scene Progression & Timer Loop
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;

    if (isPlaying && activeScene) {
      const stepMs = 250;
      timer = setInterval(() => {
        setSceneElapsed((prev) => {
          const next = prev + (stepMs / 1000) * playbackSpeed;
          if (next >= activeScene.duration) {
            // Move to next scene
            if (currentSceneIdx < scenes.length - 1) {
              setCurrentSceneIdx((curr) => curr + 1);
              return 0;
            } else {
              // Video completed
              setIsPlaying(false);
              stopSpeech();
              return activeScene.duration;
            }
          }
          return next;
        });
      }, stepMs);
    } else {
      stopSpeech();
    }

    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying, activeScene, currentSceneIdx, scenes.length, playbackSpeed, stopSpeech]);

  // When scene index changes while playing, restart narration
  useEffect(() => {
    setSceneElapsed(0);
    setSelectedPracticeOption(null);
    if (isPlaying && activeScene) {
      playSceneNarration(activeScene);
    }
  }, [currentSceneIdx]); // eslint-disable-line react-hooks/exhaustive-deps

  // Current Subtitle Cue
  const currentSubtitle = useMemo(() => {
    if (!subtitlesEnabled || !activeScene) return null;
    const cues = activeScene.subtitles || [];
    return cues.find((c) => sceneElapsed >= c.start && sceneElapsed <= c.end)?.text || null;
  }, [subtitlesEnabled, activeScene, sceneElapsed]);

  // Exit Fullscreen cleanly (restoring orientation and history)
  const exitFullscreenMode = useCallback(async (popHistory = true) => {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      } else if ((document as any).webkitExitFullscreen) {
        await (document as any).webkitExitFullscreen();
      }
    } catch {}
    setIsFullscreen(false);
    setIsRotatedLandscape(false);

    if (typeof window !== 'undefined' && 'orientation' in screen && (screen.orientation as any)?.unlock) {
      try {
        (screen.orientation as any).unlock();
      } catch {}
    }

    if (popHistory && typeof window !== 'undefined' && window.history.state?.tupanFs) {
      try {
        window.history.back();
      } catch {}
    }
  }, []);

  // Sync native fullscreen changes (e.g. Esc key pressed)
  useEffect(() => {
    const handleFsChange = () => {
      const isFs = Boolean(document.fullscreenElement || (document as any).webkitFullscreenElement);
      setIsFullscreen(isFs);
      if (!isFs) {
        setIsRotatedLandscape(false);
        if (typeof window !== 'undefined' && 'orientation' in screen && (screen.orientation as any)?.unlock) {
          try {
            (screen.orientation as any).unlock();
          } catch {}
        }
      }
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    document.addEventListener('webkitfullscreenchange', handleFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFsChange);
      document.removeEventListener('webkitfullscreenchange', handleFsChange);
    };
  }, []);

  // Intercept Android hardware Back button / gesture so it exits fullscreen instead of closing the app!
  useEffect(() => {
    const handlePopState = () => {
      if (isFullscreen || isRotatedLandscape) {
        exitFullscreenMode(false);
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isFullscreen, isRotatedLandscape, exitFullscreenMode]);

  // Fullscreen Toggle & Landscape Rotation ("slanted" / landscape mode)
  const toggleFullscreen = async () => {
    if (!playerContainerRef.current) return;
    if (!document.fullscreenElement && !isFullscreen) {
      // 1. Push a history state so pressing Android Back exits fullscreen instead of closing the app
      try {
        window.history.pushState({ tupanFs: true }, '');
      } catch {}

      try {
        if (playerContainerRef.current.requestFullscreen) {
          await playerContainerRef.current.requestFullscreen();
        } else if ((playerContainerRef.current as any).webkitRequestFullscreen) {
          await (playerContainerRef.current as any).webkitRequestFullscreen();
        }
      } catch (err) {
        console.log('Fullscreen request error:', err);
      }
      setIsFullscreen(true);

      // 2. Auto-rotate screen to landscape orientation
      let locked = false;
      if (typeof window !== 'undefined' && 'orientation' in screen && (screen.orientation as any)?.lock) {
        try {
          await (screen.orientation as any).lock('landscape');
          locked = true;
        } catch (err) {
          console.log('Orientation lock error:', err);
        }
      }

      // 3. Fallback CSS rotation on portrait phones if orientation lock is not supported or failed
      if (!locked && typeof window !== 'undefined' && window.innerWidth < 900 && window.innerHeight > window.innerWidth) {
        setIsRotatedLandscape(true);
      }
    } else {
      exitFullscreenMode(true);
    }
  };

  // Manual orientation toggle button inside fullscreen
  const toggleRotateOrientation = async () => {
    const nextState = !isRotatedLandscape;
    setIsRotatedLandscape(nextState);
    if (typeof window !== 'undefined' && 'orientation' in screen) {
      if (nextState && (screen.orientation as any)?.lock) {
        try {
          await (screen.orientation as any).lock('landscape');
        } catch {}
      } else if (!nextState && (screen.orientation as any)?.unlock) {
        try {
          (screen.orientation as any).unlock();
        } catch {}
      }
    }
  };

  // Start Voice Doubt (Pauses Video and Listens)
  const startVoiceDoubt = () => {
    if (isPlaying) {
      setIsPlaying(false);
      stopSpeech();
    }
    setVoiceDoubtOpen(true);
    setVoiceTranscript('');
    setVoiceAnswer('');
    setVoiceThinking(false);
    setIsListeningDoubt(true);

    const SpeechRecognition =
      (typeof window !== 'undefined' && ((window as any).SpeechRecognition || (window as any).webkitSpeechRecognition)) || null;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use Chrome, Edge, Safari, or Brave.');
      setIsListeningDoubt(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      const recLangMap: Record<string, string> = {
        en: 'en-IN',
        hi: 'hi-IN',
        mr: 'mr-IN',
        gu: 'gu-IN',
        bn: 'bn-IN',
        ta: 'ta-IN',
        te: 'te-IN',
        kn: 'kn-IN',
        ml: 'ml-IN',
        pa: 'pa-IN',
        ur: 'ur-IN',
        sa: 'hi-IN',
        es: 'es-ES',
        fr: 'fr-FR',
        de: 'de-DE',
      };
      recognition.lang = recLangMap[ttsLanguage] || 'en-IN';
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onresult = (event: any) => {
        const transcript = Array.from(event.results)
          .map((res: any) => res[0]?.transcript || '')
          .join('');
        setVoiceTranscript(transcript);
      };

      recognition.onerror = () => {
        setIsListeningDoubt(false);
      };

      recognition.onend = () => {
        setIsListeningDoubt(false);
      };

      recognition.start();
      speechRecognitionRef.current = recognition;
    } catch {
      setIsListeningDoubt(false);
    }
  };

  // Stop Voice Recognition and Submit Question to AI Tutor
  const stopVoiceDoubtAndAsk = async (textToSubmit?: string) => {
    if (speechRecognitionRef.current) {
      try {
        speechRecognitionRef.current.stop();
      } catch {}
    }
    setIsListeningDoubt(false);

    const question = (textToSubmit || voiceTranscript).trim();
    if (!question) return;

    setVoiceThinking(true);
    setVoiceAnswer('');

    try {
      const res = await fetch('/api/tutor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          grade,
          subject,
          question: `Context: Student watching Class ${grade} ${subject} video on "${topic}" (Chapter: ${chapter}). Student voice doubt: ${question}`,
        }),
      });

      const data = await res.json();
      const answer = data.answer || 'I am here to help. Could you please repeat your question?';
      setVoiceAnswer(answer);

      // Read answer aloud with universal audio stream in selected language
      try {
        if (!audioRef.current && typeof window !== 'undefined') {
          audioRef.current = new Audio();
        }
        const cleanAnswer = answer.replace(/[#*`_]/g, '').trim();
        if (audioRef.current && cleanAnswer) {
          audioRef.current.pause();
          audioRef.current.src = `/api/tts?text=${encodeURIComponent(cleanAnswer)}&lang=${ttsLanguage}`;
          audioRef.current.play().catch(() => {
            if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
              const utter = new SpeechSynthesisUtterance(cleanAnswer);
              utter.rate = 1.0;
              window.speechSynthesis.speak(utter);
            }
          });
        }
      } catch {}
    } catch {
      setVoiceAnswer('Could not reach the tutor service right now. Please try again or resume video.');
    } finally {
      setVoiceThinking(false);
    }
  };

  // Jump to specific scene
  const jumpToScene = (idx: number) => {
    setCurrentSceneIdx(idx);
    setSceneElapsed(0);
    if (isPlaying && scenes[idx]) {
      playSceneNarration(scenes[idx]);
    }
  };

  // Handle Seek Scrubber click
  const handleScrubberClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (totalDuration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const clickRatio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSeconds = clickRatio * totalDuration;

    let accumulated = 0;
    for (let i = 0; i < scenes.length; i++) {
      if (accumulated + scenes[i].duration >= targetSeconds) {
        setCurrentSceneIdx(i);
        setSceneElapsed(targetSeconds - accumulated);
        if (isPlaying) {
          playSceneNarration(scenes[i]);
        }
        break;
      }
      accumulated += scenes[i].duration;
    }
  };

  // Teacher Avatar Gestures
  const teacherGesture = activeScene?.teacherGesture || 'welcome';

  return (
    <div
      ref={playerContainerRef}
      className={`tupan-video-player-container ${isFullscreen ? 'fullscreen-mode' : ''} ${isRotatedLandscape ? 'rotated-landscape-mode' : ''}`}
      style={{
        background: '#0B0F19',
        borderRadius: isFullscreen ? '0px' : '24px',
        overflow: 'hidden',
        color: '#FFFFFF',
        position: 'relative',
        boxShadow: '0 20px 40px -15px rgba(124, 58, 237, 0.25)',
        border: '1px solid rgba(124, 58, 237, 0.25)',
      }}
    >
      {/* Quick Floating Exit Fullscreen Button */}
      {(isFullscreen || isRotatedLandscape) && (
        <button
          onClick={() => exitFullscreenMode(true)}
          title="Exit Fullscreen Mode"
          style={{
            position: 'absolute',
            top: '10px',
            right: '10px',
            zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.85)',
            border: '1.5px solid rgba(255, 255, 255, 0.3)',
            backdropFilter: 'blur(8px)',
            color: '#FFFFFF',
            borderRadius: '20px',
            padding: '6px 12px',
            fontSize: '12px',
            fontWeight: 800,
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            boxShadow: '0 4px 16px rgba(0, 0, 0, 0.5)',
          }}
        >
          <span>✕</span>
          <span>Exit Full</span>
        </button>
      )}
      {/* Top HUD Header */}
      <div
        className="video-hud-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 16px',
          background: 'linear-gradient(180deg, rgba(15, 23, 42, 0.95) 0%, rgba(15, 23, 42, 0.6) 100%)',
          borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
          zIndex: 10,
          flexWrap: 'wrap',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: '1 1 auto' }}>
          <div
            style={{
              background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
              color: '#FFFFFF',
              padding: '3px 8px',
              borderRadius: '6px',
              fontSize: '10px',
              fontWeight: 800,
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
              display: 'flex',
              alignItems: 'center',
              gap: '5px',
              flexShrink: 0,
            }}
          >
            <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10B981' }} />
            AI Video
          </div>
          <span
            style={{
              fontSize: '12px',
              fontWeight: 600,
              color: '#E2E8F0',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
              maxWidth: '220px',
            }}
            title={`Class ${grade} ${subject} • ${topic}`}
          >
            Class {grade} {subject} • {topic}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
          {lessonVideo?.isCached && (
            <span
              style={{
                fontSize: '10px',
                color: '#10B981',
                background: 'rgba(16, 185, 129, 0.15)',
                padding: '2px 6px',
                borderRadius: '6px',
                border: '1px solid rgba(16, 185, 129, 0.3)',
              }}
            >
              ⚡ Cached
            </span>
          )}
          {onAskDoubt && (
            <button
              onClick={() => onAskDoubt(`I have a doubt while watching the video on "${topic}" (Scene: ${activeScene?.title || 'Lecture'}). Can you explain it simply?`)}
              style={{
                background: 'rgba(124, 58, 237, 0.2)',
                border: '1px solid #7C3AED',
                color: '#DDD6FE',
                borderRadius: '8px',
                padding: '4px 10px',
                fontSize: '11px',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
            >
              <span>💬</span> Doubt
            </button>
          )}
          {isFullscreen && (
            <button
              onClick={toggleRotateOrientation}
              style={{
                background: isRotatedLandscape ? '#7C3AED' : 'rgba(255, 255, 255, 0.12)',
                border: '1px solid rgba(255, 255, 255, 0.25)',
                color: '#FFFFFF',
                borderRadius: '8px',
                padding: '4px 8px',
                fontSize: '11px',
                fontWeight: 700,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
              }}
              title={isRotatedLandscape ? 'Switch to Portrait' : 'Rotate to Landscape'}
            >
              <span>🔄</span>
              <span>{isRotatedLandscape ? 'Portrait' : 'Rotate'}</span>
            </button>
          )}
          <button
            onClick={toggleFullscreen}
            style={{
              background: 'rgba(255, 255, 255, 0.08)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              color: '#FFFFFF',
              borderRadius: '8px',
              padding: '4px 8px',
              fontSize: '12px',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
            title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          >
            {isFullscreen ? '⤓' : '⤢'}
          </button>
        </div>
      </div>

      {/* Main Video Stage */}
      {!lessonVideo ? (
        // Placeholder / Prompt to Generate
        <div
          style={{
            minHeight: '440px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '40px 24px',
            textAlign: 'center',
            background: 'radial-gradient(circle at 50% 50%, #1E1B4B 0%, #0B0F19 100%)',
          }}
        >
          {/* Animated Teacher Avatar Preview */}
          <div style={{ position: 'relative', width: '130px', height: '140px', marginBottom: '20px' }}>
            <TeacherCharacterSVG
              gesture="welcome"
              isTalking={false}
              isBlinking={isBlinking}
              teacher={DEFAULT_TEACHER}
            />
          </div>

          <h3 style={{ fontSize: '22px', fontWeight: 800, margin: '0 0 10px', color: '#FFFFFF' }}>
            {topic}
          </h3>
          <p style={{ fontSize: '14px', color: '#94A3B8', maxWidth: '520px', margin: '0 0 24px', lineHeight: 1.6 }}>
            Watch an original animated lesson presented by <strong>Professor Tupan</strong>.
            Features consistent AI teacher narration, interactive diagrams, formula derivations, and concept check questions.
          </p>

          <button
            onClick={onGenerateClick}
            disabled={videoBusy}
            style={{
              background: videoBusy
                ? '#4C1D95'
                : 'linear-gradient(135deg, #7C3AED 0%, #4338CA 100%)',
              color: '#FFFFFF',
              border: 'none',
              borderRadius: '14px',
              padding: '14px 28px',
              fontSize: '15px',
              fontWeight: 700,
              cursor: videoBusy ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              boxShadow: '0 10px 25px -5px rgba(124, 58, 237, 0.5)',
              transition: 'transform 0.15s ease',
            }}
          >
            {videoBusy ? (
              <>
                <span className="spinner-loader" style={{ width: '18px', height: '18px' }} />
                <span>Generating AI Teacher Lecture…</span>
              </>
            ) : (
              <>
                <span style={{ fontSize: '18px' }}>▶</span>
                <span>Generate & Play AI Video Lecture</span>
              </>
            )}
          </button>
        </div>
      ) : (
        // Active Interactive Presentation Stage
        <div className="video-stage-grid">
          {/* Left: Interactive Educational Blackboard / Visual Board */}
          <div className="video-blackboard-panel">
            {/* Scene Badge & Headline */}
            <div>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  marginBottom: '12px',
                }}
              >
                <span
                  style={{
                    background: 'rgba(124, 58, 237, 0.25)',
                    color: '#C4B5FD',
                    padding: '3px 10px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                  }}
                >
                  Scene {currentSceneIdx + 1} of {scenes.length} • {activeScene?.sceneType}
                </span>
                <span style={{ fontSize: '12px', color: '#64748B' }}>
                  {activeScene?.title}
                </span>
              </div>

              <h2
                style={{
                  fontSize: '22px',
                  fontWeight: 800,
                  margin: '0 0 16px',
                  color: '#F8FAFC',
                  lineHeight: 1.3,
                }}
              >
                {activeScene?.boardContent.headline}
              </h2>

              {/* Dynamic Content: Diagrams, Formulas, or Practice Question */}
              {activeScene?.boardContent.diagramSpec ? (
                <div style={{ margin: '14px 0' }}>
                  <InteractiveDiagramRenderer spec={activeScene.boardContent.diagramSpec} />
                </div>
              ) : activeScene?.boardContent.practiceQuestion ? (
                <div
                  style={{
                    background: 'rgba(30, 41, 59, 0.7)',
                    borderRadius: '16px',
                    padding: '16px 20px',
                    border: '1px solid rgba(124, 58, 237, 0.3)',
                    margin: '12px 0',
                  }}
                >
                  <p style={{ fontWeight: 700, fontSize: '14px', margin: '0 0 12px', color: '#E2E8F0' }}>
                    {activeScene.boardContent.practiceQuestion.question}
                  </p>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                    {activeScene.boardContent.practiceQuestion.options.map((opt, i) => {
                      const isCorrect = opt === activeScene.boardContent.practiceQuestion?.answer;
                      const isSelected = selectedPracticeOption === opt;
                      let bg = 'rgba(255, 255, 255, 0.05)';
                      let border = 'rgba(255, 255, 255, 0.1)';
                      if (isSelected) {
                        bg = isCorrect ? 'rgba(16, 185, 129, 0.25)' : 'rgba(239, 68, 68, 0.25)';
                        border = isCorrect ? '#10B981' : '#EF4444';
                      }
                      return (
                        <button
                          key={i}
                          onClick={() => setSelectedPracticeOption(opt)}
                          style={{
                            background: bg,
                            border: `1px solid ${border}`,
                            color: '#F1F5F9',
                            padding: '10px 14px',
                            borderRadius: '10px',
                            fontSize: '12px',
                            textAlign: 'left',
                            cursor: 'pointer',
                            transition: 'all 0.15s',
                          }}
                        >
                          <span style={{ fontWeight: 700, marginRight: '6px' }}>{String.fromCharCode(65 + i)}.</span>
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                  {selectedPracticeOption && (
                    <div
                      style={{
                        marginTop: '12px',
                        padding: '10px 14px',
                        borderRadius: '8px',
                        background: 'rgba(15, 23, 42, 0.8)',
                        fontSize: '12px',
                        color: '#94A3B8',
                        borderLeft: '3px solid #7C3AED',
                      }}
                    >
                      <strong style={{ color: '#A78BFA' }}>Explanation: </strong>
                      {activeScene.boardContent.practiceQuestion.explanation}
                    </div>
                  )}
                </div>
              ) : (
                /* Standard Chalkboard Bullet Points & Formulas */
                <div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginBottom: '16px' }}>
                    {activeScene?.boardContent.bulletPoints.map((pt, i) => (
                      <div
                        key={i}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: '10px',
                          fontSize: '14px',
                          color: '#CBD5E1',
                          lineHeight: 1.5,
                        }}
                      >
                        <span style={{ color: '#7C3AED', fontWeight: 800, marginTop: '2px' }}>▸</span>
                        <span>{pt}</span>
                      </div>
                    ))}
                  </div>

                  {activeScene?.boardContent.formulas && activeScene.boardContent.formulas.length > 0 && (
                    <div
                      style={{
                        background: 'rgba(124, 58, 237, 0.1)',
                        border: '1px dashed #7C3AED',
                        borderRadius: '12px',
                        padding: '12px 18px',
                        margin: '12px 0',
                      }}
                    >
                      <div style={{ fontSize: '11px', fontWeight: 700, color: '#A78BFA', marginBottom: '6px', textTransform: 'uppercase' }}>
                        Governing Equations:
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '14px' }}>
                        {activeScene.boardContent.formulas.map((f, fi) => (
                          <code
                            key={fi}
                            style={{
                              fontFamily: 'monospace',
                              fontSize: '15px',
                              color: '#F8FAFC',
                              background: 'rgba(0, 0, 0, 0.3)',
                              padding: '6px 12px',
                              borderRadius: '6px',
                            }}
                          >
                            {f}
                          </code>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Blackboard Highlight Note */}
            {activeScene?.boardContent.highlightNotes && (
              <div
                style={{
                  background: 'rgba(245, 158, 11, 0.1)',
                  borderLeft: '3px solid #F59E0B',
                  borderRadius: '0 8px 8px 0',
                  padding: '8px 14px',
                  fontSize: '12px',
                  color: '#FDE68A',
                  marginTop: '12px',
                }}
              >
                <strong>💡 Exam Tip: </strong>
                {activeScene.boardContent.highlightNotes}
              </div>
            )}

            {/* Subtitles Overlay Bar */}
            {subtitlesEnabled && currentSubtitle && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '16px',
                  left: '28px',
                  right: '28px',
                  background: 'rgba(11, 15, 25, 0.88)',
                  backdropFilter: 'blur(8px)',
                  padding: '10px 18px',
                  borderRadius: '12px',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                  textAlign: 'center',
                  fontSize: '14px',
                  color: '#F8FAFC',
                  fontWeight: 500,
                  boxShadow: '0 8px 20px rgba(0, 0, 0, 0.4)',
                  zIndex: 5,
                }}
              >
                <span style={{ color: '#A78BFA', fontWeight: 700, marginRight: '6px' }}>Prof. Tupan:</span>
                "{currentSubtitle}"
              </div>
            )}
          </div>

          {/* Right: Consistent 3D Animated AI Teacher Character Rig */}
          <div className="video-teacher-rig-panel">
            {/* Teacher Badge */}
            <div className="teacher-badge-box">
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#FFFFFF' }}>
                {DEFAULT_TEACHER.displayName}
              </div>
              <div style={{ fontSize: '11px', color: '#94A3B8' }}>
                {DEFAULT_TEACHER.title}
              </div>
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  marginTop: '4px',
                  fontSize: '10px',
                  color: isTalking ? '#10B981' : '#64748B',
                }}
              >
                <span
                  style={{
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    background: isTalking ? '#10B981' : '#64748B',
                  }}
                />
                {isTalking ? 'Teaching Now' : 'Listening / Paused'}
              </div>
            </div>

            {/* Character SVG with Gestures, Blinking, and Mouth Sync */}
            <div className="teacher-character-box">
              <TeacherCharacterSVG
                gesture={teacherGesture}
                isTalking={isTalking}
                isBlinking={isBlinking}
                teacher={DEFAULT_TEACHER}
              />
            </div>

            {/* Uniform Branding Pill */}
            <div className="teacher-branding-pill">
              <img src="/logo.png" alt="Tupan Zero" style={{ width: '14px', height: '14px', borderRadius: '4px', objectFit: 'cover' }} /> Tupan Zero AI Studio
            </div>
          </div>
        </div>
      )}

      {/* Scrubber Progress Bar */}
      {lessonVideo && (
        <div
          onClick={handleScrubberClick}
          style={{
            height: '8px',
            background: 'rgba(255, 255, 255, 0.1)',
            position: 'relative',
            cursor: 'pointer',
            transition: 'height 0.15s ease',
          }}
          onMouseEnter={(e) => (e.currentTarget.style.height = '12px')}
          onMouseLeave={(e) => (e.currentTarget.style.height = '8px')}
        >
          {/* Buffer track */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              height: '100%',
              width: `${totalDuration > 0 ? (totalElapsed / totalDuration) * 100 : 0}%`,
              background: 'linear-gradient(90deg, #7C3AED 0%, #A855F7 100%)',
              transition: 'width 0.1s linear',
            }}
          />
          {/* Scene Dividers */}
          {scenes.map((sc, i) => {
            let offset = 0;
            for (let j = 0; j < i; j++) offset += scenes[j].duration;
            const leftPct = (offset / totalDuration) * 100;
            if (i === 0) return null;
            return (
              <div
                key={i}
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  left: `${leftPct}%`,
                  width: '2px',
                  background: 'rgba(0, 0, 0, 0.6)',
                  zIndex: 2,
                }}
              />
            );
          })}
        </div>
      )}

      {/* Bottom Controls Bar */}
      {lessonVideo && (
        <div
          style={{
            padding: '10px 14px',
            background: '#0B0F19',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
          }}
        >
          {/* Main Action Bar (Playback + Settings) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '10px',
            }}
          >
            {/* Left: Play / Pause, Scene Nav, Timestamps */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              <button
                onClick={togglePlay}
                style={{
                  width: '38px',
                  height: '38px',
                  minWidth: '38px',
                  borderRadius: '50%',
                  background: '#7C3AED',
                  border: 'none',
                  color: '#FFFFFF',
                  fontSize: '15px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  boxShadow: '0 4px 12px rgba(124, 58, 237, 0.4)',
                }}
              >
                {isPlaying ? '❚❚' : '▶'}
              </button>

              {/* Prev / Next Scene buttons */}
              <div style={{ display: 'flex', gap: '4px' }}>
                <button
                  onClick={() => jumpToScene(Math.max(0, currentSceneIdx - 1))}
                  disabled={currentSceneIdx === 0}
                  title="Previous Scene"
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    color: currentSceneIdx === 0 ? '#475569' : '#FFFFFF',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    fontSize: '11px',
                    cursor: currentSceneIdx === 0 ? 'not-allowed' : 'pointer',
                  }}
                >
                  ⏮
                </button>
                <button
                  onClick={() => jumpToScene(Math.min(scenes.length - 1, currentSceneIdx + 1))}
                  disabled={currentSceneIdx === scenes.length - 1}
                  title="Next Scene"
                  style={{
                    background: 'rgba(255, 255, 255, 0.08)',
                    border: 'none',
                    color: currentSceneIdx === scenes.length - 1 ? '#475569' : '#FFFFFF',
                    borderRadius: '6px',
                    padding: '6px 8px',
                    fontSize: '11px',
                    cursor: currentSceneIdx === scenes.length - 1 ? 'not-allowed' : 'pointer',
                  }}
                >
                  ⏭
                </button>
              </div>

              {/* Time Indicator */}
              <div style={{ fontSize: '12px', color: '#94A3B8', fontFamily: 'monospace', whiteSpace: 'nowrap' }}>
                <span style={{ color: '#F1F5F9', fontWeight: 700 }}>{formatTime(totalElapsed)}</span> / {formatTime(totalDuration)}
              </div>
            </div>

            {/* Right: Speed, Subtitles, Language, Voice Doubt, Fullscreen */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {/* Speed Selector */}
              <select
                value={playbackSpeed}
                onChange={(e) => setPlaybackSpeed(Number(e.target.value))}
                style={{
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.1)',
                  color: '#E2E8F0',
                  borderRadius: '6px',
                  padding: '4px 6px',
                  fontSize: '11px',
                  cursor: 'pointer',
                }}
              >
                <option value={0.75}>0.75x</option>
                <option value={1}>1.0x</option>
                <option value={1.25}>1.25x</option>
                <option value={1.5}>1.5x</option>
                <option value={2}>2.0x</option>
              </select>

              {/* Subtitles Toggle */}
              <button
                onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
                style={{
                  background: subtitlesEnabled ? 'rgba(124, 58, 237, 0.3)' : 'rgba(255, 255, 255, 0.08)',
                  border: subtitlesEnabled ? '1px solid #7C3AED' : 'none',
                  color: subtitlesEnabled ? '#DDD6FE' : '#64748B',
                  borderRadius: '6px',
                  padding: '4px 7px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                CC
              </button>

              {/* Multilingual Voice Language Selector */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  background: 'rgba(255, 255, 255, 0.08)',
                  border: '1px solid rgba(255, 255, 255, 0.15)',
                  borderRadius: '6px',
                  padding: '2px 6px',
                }}
                title="Select AI Teacher Voice Language"
              >
                <span style={{ fontSize: '12px' }}>🌐</span>
                <select
                  value={ttsLanguage}
                  onChange={(e) => {
                    const newLang = e.target.value;
                    setTtsLanguage(newLang);
                    try {
                      localStorage.setItem('tupan_tts_lang', newLang);
                    } catch {}
                    if (isPlaying && activeScene) {
                      playSceneNarration(activeScene, newLang);
                    }
                  }}
                  style={{
                    background: 'transparent',
                    border: 'none',
                    color: '#E2E8F0',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    outline: 'none',
                    maxWidth: '120px',
                  }}
                >
                  {TTS_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code} style={{ background: '#0F172A', color: '#FFFFFF' }}>
                      {l.flag} {l.name} ({l.native})
                    </option>
                  ))}
                </select>
              </div>

              {/* Voice Sound Toggle Button */}
              <button
                onClick={() => {
                  const next = !voiceEnabled;
                  setVoiceEnabled(next);
                  if (!next) {
                    stopSpeech();
                  } else {
                    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                      try {
                        window.speechSynthesis.resume();
                      } catch {}
                    }
                    if (activeScene) {
                      playSceneNarration(activeScene);
                    }
                  }
                }}
                title={voiceEnabled ? 'Mute AI Teacher Voice' : 'Unmute AI Teacher Voice'}
                style={{
                  background: voiceEnabled ? 'rgba(124, 58, 237, 0.25)' : 'rgba(255, 255, 255, 0.08)',
                  border: voiceEnabled ? '1px solid #7C3AED' : '1px solid rgba(255, 255, 255, 0.1)',
                  color: voiceEnabled ? '#DDD6FE' : '#94A3B8',
                  borderRadius: '6px',
                  padding: '4px 7px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '3px',
                }}
              >
                <span>{voiceEnabled ? '🔊' : '🔇'}</span>
                <span>{voiceEnabled ? 'Voice' : 'Mute'}</span>
              </button>

              {/* Voice Mic Doubt Button */}
              <button
                onClick={startVoiceDoubt}
                title="Speak your doubt into the mic - Professor Tupan answers by voice"
                style={{
                  background: 'linear-gradient(135deg, #7C3AED 0%, #4338CA 100%)',
                  border: 'none',
                  color: '#FFFFFF',
                  borderRadius: '6px',
                  padding: '5px 9px',
                  fontSize: '11px',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(124, 58, 237, 0.4)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>🎙️</span>
                <span>Ask Doubt</span>
              </button>

              {/* Rotate Screen Orientation Button (When in Fullscreen) */}
              {isFullscreen && (
                <button
                  onClick={toggleRotateOrientation}
                  title={isRotatedLandscape ? 'Switch to Portrait' : 'Rotate to Landscape (Horizontal / Slanted)'}
                  style={{
                    background: isRotatedLandscape ? '#7C3AED' : 'rgba(255, 255, 255, 0.12)',
                    border: '1px solid rgba(255, 255, 255, 0.25)',
                    color: '#FFFFFF',
                    borderRadius: '6px',
                    padding: '5px 9px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '4px',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span>🔄</span>
                  <span>{isRotatedLandscape ? 'Portrait' : 'Rotate'}</span>
                </button>
              )}

              {/* Fullscreen Toggle */}
              <button
                onClick={toggleFullscreen}
                title={isFullscreen ? 'Exit Fullscreen' : 'Watch in Fullscreen'}
                style={{
                  background: isFullscreen ? '#4F46E5' : 'rgba(255, 255, 255, 0.08)',
                  border: 'none',
                  color: '#FFFFFF',
                  borderRadius: '6px',
                  padding: '5px 9px',
                  fontSize: '11px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{isFullscreen ? '✕' : '⛶'}</span>
                <span>{isFullscreen ? 'Exit' : 'Full'}</span>
              </button>
            </div>
          </div>

          {/* Row 2: Scene Stepper Pills (Scrollable horizontally) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              overflowX: 'auto',
              width: '100%',
              paddingBottom: '2px',
              scrollbarWidth: 'none',
            }}
          >
            {scenes.map((sc, i) => (
              <button
                key={sc.id}
                onClick={() => jumpToScene(i)}
                style={{
                  background: currentSceneIdx === i ? '#7C3AED' : 'rgba(255, 255, 255, 0.06)',
                  border: 'none',
                  color: currentSceneIdx === i ? '#FFFFFF' : '#94A3B8',
                  padding: '4px 9px',
                  borderRadius: '6px',
                  fontSize: '11px',
                  fontWeight: currentSceneIdx === i ? 700 : 500,
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  flexShrink: 0,
                }}
              >
                {i + 1}. {sc.title.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* HANDS-FREE VOICE DOUBT MODAL OVERLAY */}
      {voiceDoubtOpen && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: 'rgba(11, 15, 25, 0.94)',
            backdropFilter: 'blur(10px)',
            zIndex: 100,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              width: '100%',
              maxWidth: '560px',
              backgroundColor: '#1E293B',
              border: '1px solid rgba(124, 58, 237, 0.4)',
              borderRadius: '20px',
              padding: '28px 24px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
              position: 'relative',
            }}
          >
            <button
              onClick={() => {
                if (speechRecognitionRef.current) {
                  try { speechRecognitionRef.current.stop(); } catch {}
                }
                setVoiceDoubtOpen(false);
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
              }}
              style={{
                position: 'absolute',
                top: '14px',
                right: '16px',
                background: 'none',
                border: 'none',
                color: '#94A3B8',
                fontSize: '18px',
                cursor: 'pointer',
              }}
            >
              ✕
            </button>

            {/* Pulsing Mic Icon */}
            <div
              onClick={() => {
                if (isListeningDoubt) {
                  stopVoiceDoubtAndAsk();
                } else {
                  startVoiceDoubt();
                }
              }}
              style={{
                width: '72px',
                height: '72px',
                borderRadius: '50%',
                background: isListeningDoubt
                  ? 'radial-gradient(circle, #EF4444 0%, #B91C1C 100%)'
                  : 'radial-gradient(circle, #7C3AED 0%, #4F46E5 100%)',
                display: 'grid',
                placeItems: 'center',
                margin: '0 auto 16px',
                cursor: 'pointer',
                boxShadow: isListeningDoubt
                  ? '0 0 0 10px rgba(239, 68, 68, 0.25), 0 0 0 20px rgba(239, 68, 68, 0.1)'
                  : '0 0 0 10px rgba(124, 58, 237, 0.25)',
                transition: 'all 0.3s ease',
              }}
            >
              <span style={{ fontSize: '28px' }}>🎙️</span>
            </div>

            <h4 style={{ margin: '0 0 8px', fontSize: '18px', fontWeight: 800, color: '#FFFFFF' }}>
              {isListeningDoubt
                ? 'Listening to your doubt…'
                : voiceThinking
                ? 'Professor Tupan is formulating explanation…'
                : voiceAnswer
                ? 'Professor Tupan\'s Answer'
                : 'Ask a Voice Doubt'}
            </h4>

            {isListeningDoubt && (
              <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#CBD5E1' }}>
                Speak clearly into your microphone. Say anything you didn't understand in <em>{topic}</em>.
              </p>
            )}

            {/* Live Spoken Transcript */}
            <div
              style={{
                background: '#0F172A',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                borderRadius: '12px',
                padding: '12px 16px',
                minHeight: '60px',
                maxHeight: '120px',
                overflowY: 'auto',
                color: voiceTranscript ? '#F8FAFC' : '#64748B',
                fontSize: '14px',
                fontStyle: voiceTranscript ? 'normal' : 'italic',
                marginBottom: '16px',
                textAlign: 'left',
              }}
            >
              {voiceTranscript || 'Your spoken words will appear here in real-time…'}
            </div>

            {/* Spoken Action Button */}
            {isListeningDoubt && (
              <button
                onClick={() => stopVoiceDoubtAndAsk()}
                disabled={!voiceTranscript}
                style={{
                  background: voiceTranscript ? '#10B981' : '#475569',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '13px',
                  padding: '10px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  cursor: voiceTranscript ? 'pointer' : 'not-allowed',
                  marginBottom: '10px',
                }}
              >
                ✓ Done Speaking — Get Answer
              </button>
            )}

            {/* Voice Answer Box */}
            {voiceAnswer && (
              <div
                style={{
                  background: 'rgba(79, 70, 229, 0.15)',
                  border: '1px solid rgba(124, 58, 237, 0.4)',
                  borderRadius: '14px',
                  padding: '16px',
                  textAlign: 'left',
                  maxHeight: '220px',
                  overflowY: 'auto',
                  marginBottom: '16px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '14px' }}>🔊</span>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#C4B5FD' }}>
                    Reading answer aloud via Professor Tupan voice
                  </span>
                </div>
                <div style={{ fontSize: '13px', color: '#E2E8F0', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>
                  {voiceAnswer}
                </div>
              </div>
            )}

            {/* Action Buttons to Resume */}
            <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {!isListeningDoubt && (
                <button
                  onClick={startVoiceDoubt}
                  style={{
                    background: 'rgba(255, 255, 255, 0.1)',
                    color: '#CBD5E1',
                    fontSize: '13px',
                    fontWeight: 600,
                    padding: '8px 16px',
                    borderRadius: '10px',
                    border: '1px solid rgba(255,255,255,0.15)',
                    cursor: 'pointer',
                  }}
                >
                  🎙️ Ask Another Question
                </button>
              )}

              <button
                onClick={() => {
                  setVoiceDoubtOpen(false);
                  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                    window.speechSynthesis.cancel();
                  }
                  setIsPlaying(true);
                  if (activeScene) {
                    playSceneNarration(activeScene);
                  }
                }}
                style={{
                  background: 'linear-gradient(135deg, #10B981 0%, #059669 100%)',
                  color: '#FFFFFF',
                  fontSize: '13px',
                  fontWeight: 700,
                  padding: '8px 20px',
                  borderRadius: '10px',
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                ▶ Resume Video
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// -------------------------------------------------------------
// Interactive SVG Diagram Renderer for Mathematical & Scientific Concepts
// -------------------------------------------------------------
function InteractiveDiagramRenderer({ spec }: { spec: DiagramSpec }) {
  return (
    <div
      style={{
        background: 'rgba(15, 23, 42, 0.85)',
        borderRadius: '16px',
        padding: '16px',
        border: '1px solid rgba(124, 58, 237, 0.25)',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '13px', fontWeight: 700, color: '#C4B5FD' }}>
          📊 {spec.title}
        </span>
        {spec.graphFormula && (
          <code
            style={{
              fontSize: '11px',
              color: '#34D399',
              background: 'rgba(16, 185, 129, 0.1)',
              padding: '2px 8px',
              borderRadius: '4px',
            }}
          >
            {spec.graphFormula}
          </code>
        )}
      </div>

      <div
        style={{
          position: 'relative',
          height: '160px',
          background: 'radial-gradient(circle at 50% 50%, rgba(30, 41, 59, 0.5) 0%, rgba(15, 23, 42, 0.9) 100%)',
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid rgba(255, 255, 255, 0.05)',
        }}
      >
        <svg style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%' }}>
          {/* Grid lines for scientific graph */}
          <defs>
            <pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path d="M 20 0 L 0 0 0 20" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#grid)" />

          {/* Render Connections */}
          {spec.connections?.map((conn, idx) => {
            const fromEl = spec.elements.find((e) => e.id === conn.from);
            const toEl = spec.elements.find((e) => e.id === conn.to);
            if (!fromEl || !toEl) return null;
            return (
              <g key={idx}>
                <line
                  x1={`${fromEl.x}%`}
                  y1={`${fromEl.y}%`}
                  x2={`${toEl.x}%`}
                  y2={`${toEl.y}%`}
                  stroke="#7C3AED"
                  strokeWidth="2"
                  strokeDasharray={conn.dashed ? '4,4' : undefined}
                />
                {conn.label && (
                  <text
                    x={`${(fromEl.x + toEl.x) / 2}%`}
                    y={`${(fromEl.y + toEl.y) / 2 - 4}%`}
                    fill="#DDD6FE"
                    fontSize="10"
                    textAnchor="middle"
                    fontWeight="600"
                  >
                    {conn.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Render Elements */}
        {spec.elements.map((el) => (
          <div
            key={el.id}
            style={{
              position: 'absolute',
              top: `${el.y}%`,
              left: `${el.x}%`,
              transform: 'translate(-50%, -50%)',
              background: el.color || '#7C3AED',
              color: '#FFFFFF',
              borderRadius: el.type === 'circle' ? '50%' : '8px',
              padding: el.type === 'circle' ? '12px' : '6px 12px',
              fontSize: '11px',
              fontWeight: 700,
              boxShadow: '0 4px 12px rgba(0,0,0,0.4)',
              textAlign: 'center',
              whiteSpace: 'nowrap',
              border: '2px solid rgba(255, 255, 255, 0.3)',
              zIndex: 3,
            }}
          >
            {el.label}
            {el.sublabel && (
              <div style={{ fontSize: '9px', opacity: 0.8, fontWeight: 400 }}>{el.sublabel}</div>
            )}
          </div>
        ))}
      </div>

      <div style={{ fontSize: '11px', color: '#94A3B8', marginTop: '8px', fontStyle: 'italic' }}>
        {spec.caption}
      </div>
    </div>
  );
}

// -------------------------------------------------------------
// Consistent 3D-styled Vector AI Teacher Character Rig SVG
// Professor Tupan with Navy Blazer, Gold Crest, Glasses & Gestures
// -------------------------------------------------------------
function TeacherCharacterSVG({
  gesture,
  isTalking,
  isBlinking,
  teacher,
}: {
  gesture: string;
  isTalking: boolean;
  isBlinking: boolean;
  teacher: typeof DEFAULT_TEACHER;
}) {
  return (
    <svg
      viewBox="0 0 200 240"
      width="100%"
      height="100%"
      style={{ filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.5))' }}
    >
      <defs>
        <linearGradient id="blazerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={teacher.jacketColor} />
          <stop offset="100%" stopColor="#0F172A" />
        </linearGradient>
        <linearGradient id="skinGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FDDEC0" />
          <stop offset="100%" stopColor="#F5C396" />
        </linearGradient>
        <linearGradient id="tieGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={teacher.accentColor} />
          <stop offset="100%" stopColor="#4338CA" />
        </linearGradient>
        <linearGradient id="goldCrest" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FCD34D" />
          <stop offset="100%" stopColor="#D97706" />
        </linearGradient>
      </defs>

      {/* Teacher Body & Navy Blazer */}
      <path
        d="M 50 170 Q 100 160 150 170 L 165 240 L 35 240 Z"
        fill="url(#blazerGrad)"
      />

      {/* White Collared Shirt */}
      <polygon points="85,160 115,160 108,195 92,195" fill="#FFFFFF" />
      <polygon points="85,160 100,175 78,168" fill="#F1F5F9" />
      <polygon points="115,160 100,175 122,168" fill="#F1F5F9" />

      {/* Tie */}
      <polygon points="98,172 102,172 106,215 100,222 94,215" fill="url(#tieGrad)" />

      {/* Golden Tupan Zero Crest on Left Chest Pocket */}
      <g transform="translate(68, 192)">
        <circle cx="6" cy="6" r="7" fill="url(#goldCrest)" />
        <path d="M 3 6 L 6 3 L 9 6 L 6 9 Z" fill="#1E1B4B" />
        {/* Tiny "TZ" initials */}
        <text x="6" y="8" fontSize="4.5" fontWeight="900" textAnchor="middle" fill="#FFFFFF">
          TZ
        </text>
      </g>

      {/* Neck */}
      <rect x="91" y="132" width="18" height="32" rx="4" fill="url(#skinGrad)" />

      {/* Head / Face */}
      <ellipse cx="100" cy="100" rx="36" ry="42" fill="url(#skinGrad)" />

      {/* Hair (Neat Professional Style) */}
      <path
        d="M 64 95 Q 60 55 100 52 Q 140 55 136 95 Q 128 68 100 68 Q 72 68 64 95 Z"
        fill="#1C1917"
      />
      {/* Sideburns */}
      <rect x="62" y="90" width="5" height="15" rx="2" fill="#1C1917" />
      <rect x="133" y="90" width="5" height="15" rx="2" fill="#1C1917" />

      {/* Eyebrows */}
      <path d="M 75 84 Q 85 80 93 83" stroke="#1C1917" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      <path d="M 107 83 Q 115 80 125 84" stroke="#1C1917" strokeWidth="2.5" fill="none" strokeLinecap="round" />

      {/* Smart Glasses Frame */}
      {teacher.glasses && (
        <g stroke="#374151" strokeWidth="2.5" fill="none">
          {/* Left Lens */}
          <rect x="73" y="87" width="22" height="16" rx="4" fill="rgba(255,255,255,0.25)" />
          {/* Right Lens */}
          <rect x="105" y="87" width="22" height="16" rx="4" fill="rgba(255,255,255,0.25)" />
          {/* Bridge */}
          <line x1="95" y1="94" x2="105" y2="94" />
          {/* Temples */}
          <line x1="73" y1="93" x2="64" y2="90" />
          <line x1="127" y1="93" x2="136" y2="90" />
        </g>
      )}

      {/* Eyes (Blinking animation) */}
      {isBlinking ? (
        <g stroke="#1C1917" strokeWidth="2" strokeLinecap="round">
          <line x1="78" y1="95" x2="88" y2="95" />
          <line x1="110" y1="95" x2="120" y2="95" />
        </g>
      ) : (
        <g fill="#1C1917">
          <circle cx="83" cy="95" r="3.2" />
          <circle cx="115" cy="95" r="3.2" />
          <circle cx="84.5" cy="93.8" r="1.1" fill="#FFFFFF" />
          <circle cx="116.5" cy="93.8" r="1.1" fill="#FFFFFF" />
        </g>
      )}

      {/* Friendly Nose */}
      <path d="M 100 97 Q 103 108 97 111" stroke="#E2A676" strokeWidth="2" fill="none" strokeLinecap="round" />

      {/* Mouth (Talking Sync vs Friendly Smile) */}
      {isTalking ? (
        <ellipse cx="100" cy="122" rx="7" ry="5" fill="#881337">
          <rect x="96" y="118" width="8" height="3" fill="#FFFFFF" rx="1" />
        </ellipse>
      ) : (
        <path d="M 92 120 Q 100 128 108 120" stroke="#991B1B" strokeWidth="2.5" fill="none" strokeLinecap="round" />
      )}

      {/* Teacher Gestures & Arms */}
      {gesture === 'pointing_board' ? (
        /* Arm extended left pointing toward the board */
        <g>
          <path
            d="M 52 175 Q 30 160 8 135"
            stroke="url(#blazerGrad)"
            strokeWidth="18"
            strokeLinecap="round"
            fill="none"
          />
          {/* Hand pointing with index finger */}
          <circle cx="8" cy="135" r="8" fill="url(#skinGrad)" />
          <line x1="8" y1="135" x2="-2" y2="125" stroke="url(#skinGrad)" strokeWidth="4" strokeLinecap="round" />
        </g>
      ) : gesture === 'thinking' ? (
        /* Hand on chin */
        <g>
          <path
            d="M 148 175 Q 140 145 116 130"
            stroke="url(#blazerGrad)"
            strokeWidth="16"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="114" cy="128" r="8" fill="url(#skinGrad)" />
        </g>
      ) : gesture === 'celebrating' ? (
        /* Thumbs-up / Cheering hands */
        <g>
          <path d="M 50 175 Q 32 150 25 125" stroke="url(#blazerGrad)" strokeWidth="16" strokeLinecap="round" fill="none" />
          <circle cx="24" cy="122" r="8" fill="url(#skinGrad)" />
          <path d="M 150 175 Q 168 150 175 125" stroke="url(#blazerGrad)" strokeWidth="16" strokeLinecap="round" fill="none" />
          <circle cx="176" cy="122" r="8" fill="url(#skinGrad)" />
        </g>
      ) : (
        /* Default / Welcome: Open welcoming hands */
        <g>
          <path d="M 50 180 Q 35 200 40 220" stroke="url(#blazerGrad)" strokeWidth="16" strokeLinecap="round" fill="none" />
          <circle cx="42" cy="222" r="8" fill="url(#skinGrad)" />
          <path d="M 150 180 Q 165 200 160 220" stroke="url(#blazerGrad)" strokeWidth="16" strokeLinecap="round" fill="none" />
          <circle cx="158" cy="222" r="8" fill="url(#skinGrad)" />
        </g>
      )}
    </svg>
  );
}
