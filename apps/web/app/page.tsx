'use client';

import { useEffect, useRef, useState, useMemo } from 'react';
import type { FormEvent } from 'react';
import { getSupabaseBrowser } from '@/lib/supabase-browser';
import {
  COURSE_CATALOG,
  MAHARASHTRA_CATALOG,
  getCatalogForBoard,
  getTopicsForChapter,
  GRADES,
  BOARDS,
  CHAPTER_DETAILS,
  searchGlobalCourseCatalog,
  type StreamName,
  type SubjectCourse,
  type BoardName,
} from '@/lib/course-catalog';
import AiTeacherVideoPlayer from '@/components/AiTeacherVideoPlayer';
import SampleTestPaper from '@/components/SampleTestPaper';
import CreateCustomLectureModal, { type OwnLecture } from '@/components/CreateCustomLectureModal';
import StudentLoginPage from '@/components/StudentLoginPage';
import SchoolAuthModal from '@/components/SchoolAuthModal';
import AccountSettingsModal from '@/components/AccountSettingsModal';
import ContentReportModal from '@/components/ContentReportModal';
import type { VideoLessonPayload } from '@/lib/video-types';

type Message = { role: 'user' | 'assistant'; content: string; time?: string };
type View = 'dashboard' | 'courses' | 'lesson-view' | 'tutor' | 'progress';
type GeneratedLesson = {
  title: string;
  learning_objectives?: string[];
  explanation: string;
  worked_example?: string;
  diagram_description?: string;
  diagram?: {
    nodes?: { id: string; label: string; detail?: string }[];
    edges?: { from: string; to: string; label?: string }[];
  };
  key_points?: string[];
  quiz?: {
    question: string;
    options?: string[];
    answer: string;
    explanation?: string;
  }[];
};
type Student = { id: string; email?: string; user_metadata?: { name?: string } };
type Bookmark = {
  id?: string;
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  created_at?: string;
};

export default function Home() {
  // Navigation & Hierarchy State
  const [view, setView] = useState<View>('dashboard');
  const [selectedGrade, setSelectedGrade] = useState<number>(10);
  const [selectedStream, setSelectedStream] = useState<StreamName>('Science');
  const [selectedSubject, setSelectedSubject] = useState<string>('Science');
  const [selectedChapter, setSelectedChapter] = useState<string>('Chemical Reactions and Equations');
  const [selectedTopic, setSelectedTopic] = useState<string>('Chemical Equations and Balanced Equations');
  const [expandedChapter, setExpandedChapter] = useState<string | null>('Chemical Reactions and Equations');
  const [subjectTab, setSubjectTab] = useState<'chapters' | 'notes' | 'practice' | 'quizzes'>('chapters');

  // Global Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchModalOpen, setSearchModalOpen] = useState(false);

  // Bookmarks & Personal Notes
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [personalNotes, setPersonalNotes] = useState<Record<string, string>>({});
  const [personalNoteText, setPersonalNoteText] = useState('');
  const [personalNoteFeedback, setPersonalNoteFeedback] = useState('');
  const [studyDurationSeconds, setStudyDurationSeconds] = useState(0);

  // AI Tutor State
  const [tutorGrade, setTutorGrade] = useState<number>(10);
  const [tutorSubject, setTutorSubject] = useState<string>('Science');
  const [draft, setDraft] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I am Tupan, your personal AI study companion. You can ask me any doubt from your syllabus, request step-by-step solutions, or revise any topic.',
      time: '10:00 AM',
    },
  ]);
  const [tutorBusy, setTutorBusy] = useState(false);
  const [tutorNotice, setTutorNotice] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [doubtModalOpen, setDoubtModalOpen] = useState(false);
  const [doubtModalContext, setDoubtModalContext] = useState<string>('');

  // Lesson Studio & Video State
  const [lessonBusy, setLessonBusy] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const [generatedLesson, setGeneratedLesson] = useState<GeneratedLesson | null>(null);
  const [lessonCached, setLessonCached] = useState(false);
  const [lessonPersisted, setLessonPersisted] = useState(false);
  const [videoStatus, setVideoStatus] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [videoBusy, setVideoBusy] = useState(false);
  const [lessonVideo, setLessonVideo] = useState<VideoLessonPayload | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});
  const [activeSpeechPlaying, setActiveSpeechPlaying] = useState(false);

  // Student Auth, Board & Study Progress State
  const [selectedBoard, setSelectedBoard] = useState<BoardName>('CBSE');
  const [userProfile, setUserProfile] = useState<{
    board?: BoardName;
    grade?: number;
    preferred_language?: string;
    stream?: StreamName;
    name?: string;
    email?: string;
  } | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem('tupan_student_profile');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [student, setStudent] = useState<Student | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const saved = localStorage.getItem('tupan_student_session');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [authLoading, setAuthLoading] = useState(true);
  const [authOpen, setAuthOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [progressStats, setProgressStats] = useState({ total: 0, completed: 0 });
  const [recentLessons, setRecentLessons] = useState<{
    grade: number;
    board?: string;
    subject: string;
    chapter: string;
    topic: string;
    status: string;
    updated_at: string;
  }[]>([]);

  // Student Modals
  const [accountSettingsOpen, setAccountSettingsOpen] = useState(false);
  const [contentReportOpen, setContentReportOpen] = useState(false);
  const [createLectureModalOpen, setCreateLectureModalOpen] = useState(false);
  const [ownLectures, setOwnLectures] = useState<OwnLecture[]>([]);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [classDropdownOpen, setClassDropdownOpen] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);
  const doubtEndRef = useRef<HTMLDivElement>(null);

  // Syllabus Subjects for Selected Board and Grade (filtered by Stream for Classes 11 & 12)
  const catalogSubjects = useMemo(() => {
    const list = getCatalogForBoard(selectedBoard, selectedGrade);
    if (selectedGrade === 11 || selectedGrade === 12) {
      return list.filter((s) => !s.stream || s.stream === selectedStream);
    }
    return list;
  }, [selectedBoard, selectedGrade, selectedStream]);

  // Combined Subjects: Standard curriculum subjects first, followed by Own Lectures
  const currentSubjects = useMemo(() => {
    const ownLecturesSubject: SubjectCourse = {
      id: 'cat-own-lectures',
      subject: 'Own Lectures',
      icon: '✨',
      accent: '#7C3AED',
      bgLight: '#F5F3FF',
      description: 'Your personal AI video lectures. Request any topic on demand and rewatch anytime.',
      board: selectedBoard,
      chapters: ownLectures.length > 0 ? ownLectures.map((l) => l.topic) : [],
    };
    return [...catalogSubjects, ownLecturesSubject];
  }, [catalogSubjects, selectedBoard, ownLectures]);

  // Current active subject data
  const activeSubjectData = useMemo(() => {
    if (selectedSubject === 'Own Lectures') {
      return {
        id: 'cat-own-lectures',
        subject: 'Own Lectures',
        icon: '✨',
        accent: '#7C3AED',
        bgLight: '#F5F3FF',
        description: 'Your personal AI video lectures. Request any topic on demand and rewatch anytime.',
        board: selectedBoard,
        chapters: ownLectures.length > 0 ? ownLectures.map((l) => l.topic) : [],
      };
    }
    return catalogSubjects.find((s) => s.subject === selectedSubject) || catalogSubjects[0] || null;
  }, [catalogSubjects, selectedSubject, selectedBoard, ownLectures]);

  // Topics for the selected chapter
  const currentChapterTopics = useMemo(() => {
    if (selectedSubject === 'Own Lectures') {
      const match = ownLectures.find((l) => l.topic.toLowerCase() === selectedChapter.toLowerCase() || l.chapter.toLowerCase() === selectedChapter.toLowerCase());
      return match ? [match.topic] : [selectedChapter];
    }
    return getTopicsForChapter(selectedChapter);
  }, [selectedChapter, selectedSubject, ownLectures]);

  // Previous & Next Topic Index in the chapter
  const currentTopicIndex = useMemo(() => {
    return currentChapterTopics.indexOf(selectedTopic);
  }, [currentChapterTopics, selectedTopic]);

  const hasPrevTopic = currentTopicIndex > 0;
  const hasNextTopic = currentTopicIndex >= 0 && currentTopicIndex < currentChapterTopics.length - 1;

  // Global Search Engine Results (Board-Segregated)
  const searchResults = useMemo(() => {
    if (!searchQuery.trim() || searchQuery.trim().length < 2) return [];
    return searchGlobalCourseCatalog(searchQuery, selectedBoard);
  }, [searchQuery, selectedBoard]);

  // Fallback: Ensure selectedSubject exists in the currently active board catalog
  useEffect(() => {
    if (catalogSubjects.length > 0) {
      const exists = selectedSubject === 'Own Lectures' || catalogSubjects.some((s) => s.subject === selectedSubject);
      if (!exists) {
        const first = catalogSubjects[0];
        setSelectedSubject(first.subject);
        if (first.chapters.length > 0) {
          setSelectedChapter(first.chapters[0]);
          setExpandedChapter(first.chapters[0]);
          const tops = getTopicsForChapter(first.chapters[0]);
          if (tops.length > 0) setSelectedTopic(tops[0]);
        }
      }
    }
  }, [catalogSubjects, selectedSubject]);

  // Study Session Timer
  useEffect(() => {
    if (view !== 'lesson-view') return;
    const interval = setInterval(() => {
      setStudyDurationSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [view, selectedTopic]);

  // Global Keyboard Shortcut for Search (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setSearchModalOpen((open) => !open);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    doubtEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, tutorBusy]);

  async function apiHeaders() {
    const supabase = getSupabaseBrowser();
    const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
    return {
      'Content-Type': 'application/json',
      ...(data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {}),
    };
  }

  // Initialize Grade and Board from LocalStorage on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const savedBoard = localStorage.getItem('tupan_selected_board') as BoardName | null;
      const savedGrade = localStorage.getItem('tupan_selected_grade');
      const savedStream = localStorage.getItem('tupan_selected_stream') as StreamName | null;
      if (savedBoard && (savedBoard === 'CBSE' || savedBoard === 'MSBSHSE')) {
        setSelectedBoard(savedBoard);
      }
      if (savedGrade) {
        const g = Number(savedGrade);
        if ([8, 9, 10, 11, 12].includes(g)) {
          setSelectedGrade(g);
        }
      }
      if (savedStream && ['Science', 'Commerce', 'Arts'].includes(savedStream)) {
        setSelectedStream(savedStream);
      }
    } catch {}
  }, []);

  // Supabase Auth Listeners
  useEffect(() => {
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setAuthLoading(false);
      return;
    }

    // 2. Handle ?code= OAuth redirect if landed on root URL
    if (typeof window !== 'undefined' && window.location.search.includes('code=')) {
      const params = new URLSearchParams(window.location.search);
      const code = params.get('code');
      if (code) {
        supabase.auth
          .exchangeCodeForSession(code)
          .then(({ data }) => {
            if (data?.session?.user) {
              setStudent(data.session.user as Student);
              try { localStorage.setItem('tupan_student_session', JSON.stringify(data.session.user)); } catch {}
              setAuthEmail(data.session.user.email || '');
              const meta = data.session.user.user_metadata || {};
              if (meta.board && (meta.board === 'CBSE' || meta.board === 'MSBSHSE')) {
                setSelectedBoard(meta.board as BoardName);
                try { localStorage.setItem('tupan_selected_board', meta.board); } catch {}
              }
              if (meta.grade) {
                const g = Number(meta.grade);
                if ([8, 9, 10, 11, 12].includes(g)) {
                  setSelectedGrade(g);
                  try { localStorage.setItem('tupan_selected_grade', String(g)); } catch {}
                }
              }
              if (meta.stream) {
                setSelectedStream(meta.stream as StreamName);
                try { localStorage.setItem('tupan_selected_stream', meta.stream); } catch {}
              }
              if (window.history?.replaceState) {
                window.history.replaceState({}, document.title, window.location.pathname);
              }
            }
            setAuthLoading(false);
          })
          .catch(() => {
            setAuthLoading(false);
          });
      }
    }

    supabase.auth
      .getUser()
      .then(({ data }) => {
        if (data?.user) {
          setStudent(data.user as Student);
          try { localStorage.setItem('tupan_student_session', JSON.stringify(data.user)); } catch {}
          setAuthEmail(data.user.email || '');
          const meta = data.user.user_metadata || {};
          if (meta.board && (meta.board === 'CBSE' || meta.board === 'MSBSHSE')) {
            setSelectedBoard(meta.board as BoardName);
            try { localStorage.setItem('tupan_selected_board', meta.board); } catch {}
          }
          if (meta.grade) {
            const g = Number(meta.grade);
            if ([8, 9, 10, 11, 12].includes(g)) {
              setSelectedGrade(g);
              try { localStorage.setItem('tupan_selected_grade', String(g)); } catch {}
            }
          }
          if (meta.stream) {
            setSelectedStream(meta.stream as StreamName);
            try { localStorage.setItem('tupan_selected_stream', meta.stream); } catch {}
          }
        }
        setAuthLoading(false);
      })
      .catch(() => {
        setAuthLoading(false);
      });

    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setStudent(session.user as Student);
        try { localStorage.setItem('tupan_student_session', JSON.stringify(session.user)); } catch {}
        const meta = session.user.user_metadata || {};
        if (meta.board && (meta.board === 'CBSE' || meta.board === 'MSBSHSE')) {
          setSelectedBoard(meta.board as BoardName);
          try { localStorage.setItem('tupan_selected_board', meta.board); } catch {}
        }
        if (meta.grade) {
          const g = Number(meta.grade);
          if ([8, 9, 10, 11, 12].includes(g)) {
            setSelectedGrade(g);
            try { localStorage.setItem('tupan_selected_grade', String(g)); } catch {}
          }
        }
        if (meta.stream) {
          setSelectedStream(meta.stream as StreamName);
          try { localStorage.setItem('tupan_selected_stream', meta.stream); } catch {}
        }
      } else if (event === 'SIGNED_OUT') {
        // Only clear student on explicit sign out
        setStudent(null);
        setUserProfile(null);
        try {
          localStorage.removeItem('tupan_student_session');
          localStorage.removeItem('tupan_student_profile');
        } catch {}
      }
      setAuthLoading(false);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Load Own Lectures from LocalStorage
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const stored = localStorage.getItem('tupan_own_lectures');
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setOwnLectures(parsed);
        }
      }
    } catch {}
  }, []);

  const handleOwnLectureCreated = (newLecture: OwnLecture) => {
    setOwnLectures((prev) => {
      const filtered = prev.filter((l) => l.topic.toLowerCase() !== newLecture.topic.toLowerCase());
      return [newLecture, ...filtered];
    });
    setSelectedGrade(newLecture.grade);
    setSelectedSubject('Own Lectures');
    setSelectedChapter(newLecture.topic);
    setSelectedTopic(newLecture.topic);
    if (newLecture.videoLesson) {
      setLessonVideo(newLecture.videoLesson);
      setVideoStatus('Playing your custom AI video lecture!');
    }
    setView('lesson-view');
  };

  const changeClassAndBoard = (newGrade: number, newBoard: BoardName, newStream?: StreamName) => {
    setSelectedGrade(newGrade);
    setSelectedBoard(newBoard);
    if (newStream) setSelectedStream(newStream);

    try {
      localStorage.setItem('tupan_selected_grade', String(newGrade));
      localStorage.setItem('tupan_selected_board', newBoard);
      if (newStream) localStorage.setItem('tupan_selected_stream', newStream);
    } catch {}

    const subs = getCatalogForBoard(newBoard, newGrade);
    const filteredSubs = (newGrade === 11 || newGrade === 12) && newStream
      ? subs.filter((s) => !s.stream || s.stream === newStream)
      : subs;
    const firstSub = filteredSubs[0] || subs[0];
    if (firstSub) {
      setSelectedSubject(firstSub.subject);
      if (firstSub.chapters && firstSub.chapters.length > 0) {
        setSelectedChapter(firstSub.chapters[0]);
        setExpandedChapter(firstSub.chapters[0]);
        const tops = getTopicsForChapter(firstSub.chapters[0]);
        if (tops.length > 0) setSelectedTopic(tops[0]);
      }
    }

    if (view === 'lesson-view') {
      setView('courses');
    }

    const supabase = getSupabaseBrowser();
    if (supabase && student) {
      supabase.auth.updateUser({
        data: {
          grade: newGrade,
          board: newBoard,
          ...(newStream ? { stream: newStream } : {}),
        },
      }).catch(() => {});

      apiHeaders().then((headers) => {
        fetch('/api/account', {
          method: 'PUT',
          headers,
          body: JSON.stringify({
            grade: newGrade,
            board: newBoard,
            ...(newStream ? { stream: newStream } : {}),
          }),
        }).catch(() => {});
      });
    }
  };

  // Sync Profile, Progress, Recommendations, Bookmarks, and Notes from Database
  useEffect(() => {
    if (!student) return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    // 1. Fetch Profile (role, board, preferred_language, school)
    apiHeaders().then((headers) => {
      fetch('/api/account', { headers })
        .then((res) => res.json())
        .then((data) => {
          if (data.profile) {
            setUserProfile(data.profile);
            if (data.profile.board) {
              setSelectedBoard(data.profile.board as BoardName);
              try { localStorage.setItem('tupan_selected_board', data.profile.board); } catch {}
            }
            if (data.profile.grade) {
              setSelectedGrade(data.profile.grade);
              try { localStorage.setItem('tupan_selected_grade', String(data.profile.grade)); } catch {}
            }
            if (data.profile.stream) {
              setSelectedStream(data.profile.stream as StreamName);
              try { localStorage.setItem('tupan_selected_stream', data.profile.stream); } catch {}
            }
          }
        })
        .catch(() => {});
    });

    // 2. Learning Progress & Recent Lessons
    supabase
      .from('learning_progress')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(8)
      .then(({ data }) => {
        if (data && data.length > 0) {
          setRecentLessons(data);
          setProgressStats({
            total: data.length,
            completed: data.filter((row) => row.status === 'completed').length,
          });
        } else {
          setRecentLessons([]);
          setProgressStats({ total: 0, completed: 0 });
        }
      });

    // 4. Bookmarks
    supabase
      .from('student_bookmarks')
      .select('*')
      .then(({ data }) => {
        if (data && data.length > 0) {
          setBookmarks(data);
        } else {
          setBookmarks([]);
        }
      });

    // 5. Personal Notes
    supabase
      .from('student_personal_notes')
      .select('*')
      .then(({ data }) => {
        if (data && data.length > 0) {
          const notesMap: Record<string, string> = {};
          data.forEach((row) => {
            const k = `${row.grade}-${row.subject}-${row.chapter}-${row.topic}`;
            notesMap[k] = row.content;
          });
          setPersonalNotes((prev) => ({ ...prev, ...notesMap }));
        }
      });
  }, [student, selectedGrade, selectedBoard]);


  // Handle Authentication
  async function submitAuth(e: FormEvent) {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    const supabase = getSupabaseBrowser();
    if (!supabase) {
      setAuthError('Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to apps/web/.env.local.');
      setAuthBusy(false);
      return;
    }
    try {
      if (authMode === 'signup') {
        const redirectUrl = typeof window !== 'undefined' ? `${window.location.origin}/auth/callback` : undefined;
        const { data, error } = await supabase.auth.signUp({
          email: authEmail,
          password: authPassword,
          options: {
            emailRedirectTo: redirectUrl,
            data: { name: authName || 'Student', grade: selectedGrade },
          },
        });
        if (error) throw error;
        if (data.user && data.session) {
          setStudent(data.user as Student);
          setAuthOpen(false);
        } else {
          // Attempt immediate sign-in in case email confirmation is turned off in Supabase
          try {
            const { data: loginData } = await supabase.auth.signInWithPassword({
              email: authEmail,
              password: authPassword,
            });
            if (loginData?.user && loginData.session) {
              setStudent(loginData.user as Student);
              setAuthOpen(false);
              return;
            }
          } catch {}
          setAuthError('Verification email sent. Please check your inbox then sign in.');
        }
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: authEmail,
          password: authPassword,
        });
        if (error) throw error;
        setStudent(data.user as Student);
        setAuthOpen(false);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  async function signOut() {
    const supabase = getSupabaseBrowser();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setStudent(null);
    setUserProfile(null);
    setRecentLessons([]);
    setBookmarks([]);
    setPersonalNotes({});
    setProgressStats({ total: 0, completed: 0 });
    try {
      localStorage.removeItem('tupan_student_session');
      localStorage.removeItem('tupan_student_profile');
      localStorage.removeItem('tupan_auth_token');
    } catch {}
  }

  // Navigate to Subject
  function openSubject(subjectName: string) {
    setSelectedSubject(subjectName);
    if (subjectName === 'Own Lectures') {
      if (ownLectures.length > 0) {
        setSelectedChapter(ownLectures[0].topic);
        setExpandedChapter(ownLectures[0].topic);
        setSelectedTopic(ownLectures[0].topic);
      } else {
        setSelectedChapter('Custom Lecture Studio');
        setExpandedChapter('Custom Lecture Studio');
        setSelectedTopic('Custom Lecture Studio');
      }
      setView('courses');
      return;
    }
    const sub = currentSubjects.find((s) => s.subject === subjectName) || (COURSE_CATALOG[selectedGrade] || []).find((s) => s.subject === subjectName);
    if (sub && sub.chapters.length > 0) {
      setSelectedChapter(sub.chapters[0]);
      setExpandedChapter(sub.chapters[0]);
      const tops = getTopicsForChapter(sub.chapters[0]);
      if (tops.length > 0) setSelectedTopic(tops[0]);
    }
    setView('courses');
  }

  // Navigate to Lesson
  async function openLesson(chapter: string, topic: string) {
    setSelectedChapter(chapter);
    setSelectedTopic(topic);
    setStudyDurationSeconds(0);
    const key = `${selectedGrade}-${selectedSubject}-${chapter}-${topic}`;
    setPersonalNoteText(personalNotes[key] || '');
    setPersonalNoteFeedback('');
    setView('lesson-view');
    // Trigger lesson generation/cache fetch
    fetchLessonData(selectedGrade, selectedSubject, chapter, topic);
  }

  // Bookmark Check
  const isCurrentTopicBookmarked = useMemo(() => {
    return bookmarks.some(
      (b) =>
        b.grade === selectedGrade &&
        b.subject === selectedSubject &&
        b.chapter === selectedChapter &&
        b.topic === selectedTopic
    );
  }, [bookmarks, selectedGrade, selectedSubject, selectedChapter, selectedTopic]);

  // Toggle Bookmark
  async function toggleBookmark() {
    const isBookmarked = isCurrentTopicBookmarked;
    if (isBookmarked) {
      setBookmarks((prev) =>
        prev.filter(
          (b) =>
            !(
              b.grade === selectedGrade &&
              b.subject === selectedSubject &&
              b.chapter === selectedChapter &&
              b.topic === selectedTopic
            )
        )
      );
      if (student) {
        const supabase = getSupabaseBrowser();
        if (supabase) {
          await supabase
            .from('student_bookmarks')
            .delete()
            .match({
              user_id: student.id,
              grade: selectedGrade,
              subject: selectedSubject,
              chapter: selectedChapter,
              topic: selectedTopic,
            });
        }
      }
    } else {
      const newBookmark: Bookmark = {
        grade: selectedGrade,
        stream: selectedGrade >= 11 ? selectedStream : undefined,
        subject: selectedSubject,
        chapter: selectedChapter,
        topic: selectedTopic,
      };
      setBookmarks((prev) => [newBookmark, ...prev]);
      if (student) {
        const supabase = getSupabaseBrowser();
        if (supabase) {
          await supabase.from('student_bookmarks').upsert({
            user_id: student.id,
            grade: selectedGrade,
            stream: selectedGrade >= 11 ? selectedStream : null,
            subject: selectedSubject,
            chapter: selectedChapter,
            topic: selectedTopic,
          });
        }
      }
    }
  }

  // Save Personal Note
  async function savePersonalNote() {
    const key = `${selectedGrade}-${selectedSubject}-${selectedChapter}-${selectedTopic}`;
    setPersonalNotes((prev) => ({ ...prev, [key]: personalNoteText }));
    setPersonalNoteFeedback('✓ Note saved to your personal study journal!');
    setTimeout(() => setPersonalNoteFeedback(''), 3000);

    if (student) {
      const supabase = getSupabaseBrowser();
      if (supabase) {
        await supabase.from('student_personal_notes').upsert(
          {
            user_id: student.id,
            grade: selectedGrade,
            stream: selectedGrade >= 11 ? selectedStream : null,
            subject: selectedSubject,
            chapter: selectedChapter,
            topic: selectedTopic,
            content: personalNoteText,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,grade,subject,chapter,topic' }
        );
      }
    }
  }

  function formatTimer(secs: number) {
    const m = Math.floor(secs / 60)
      .toString()
      .padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  }

  function handleSelectSearchResult(item: ReturnType<typeof searchGlobalCourseCatalog>[0]) {
    setSelectedGrade(item.grade);
    if (item.stream) setSelectedStream(item.stream as StreamName);
    setSelectedSubject(item.subject);
    setSelectedChapter(item.chapter);
    if (item.topic) {
      openLesson(item.chapter, item.topic);
    } else {
      openSubject(item.subject);
      setSelectedChapter(item.chapter);
      setExpandedChapter(item.chapter);
    }
    setSearchModalOpen(false);
    setSearchQuery('');
  }

  function goToPrevTopic() {
    if (hasPrevTopic) {
      openLesson(selectedChapter, currentChapterTopics[currentTopicIndex - 1]);
    }
  }

  function goToNextTopic() {
    if (hasNextTopic) {
      openLesson(selectedChapter, currentChapterTopics[currentTopicIndex + 1]);
    }
  }

  // Fetch or Generate Lesson (Multi-Board Aware)
  async function fetchLessonData(grade: number, subject: string, chapter: string, topic: string) {
    setLessonBusy(true);
    setLessonError('');
    setVideoStatus('');
    setVideoUrl('');
    setQuizAnswers({});

    // 1. Check if video is already cached in localStorage or Own Lectures for instant playback
    let foundLocalVideo = false;

    if (subject === 'Own Lectures') {
      const custom = ownLectures.find(
        (l) => l.topic.toLowerCase() === topic.toLowerCase() || l.chapter.toLowerCase() === chapter.toLowerCase()
      );
      if (custom && custom.videoLesson) {
        setLessonVideo(custom.videoLesson);
        setVideoStatus('Playing your custom AI video lecture!');
        foundLocalVideo = true;
      }
    }

    const videoKey = `tupan_vid_${selectedBoard}_${grade}_${subject}_${chapter}_${topic.trim()}`.toLowerCase();
    if (typeof window !== 'undefined') {
      try {
        const storedVid = localStorage.getItem(videoKey);
        if (storedVid) {
          const parsedVid = JSON.parse(storedVid);
          if (parsedVid && parsedVid.scenes && parsedVid.scenes.length > 0) {
            setLessonVideo(parsedVid);
            setVideoStatus('Playing cached AI teacher lesson!');
            foundLocalVideo = true;
          }
        }
      } catch {}
    }
    if (!foundLocalVideo) {
      setLessonVideo(null);
    }

    try {
      const response = await fetch('/api/lessons', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({
          grade,
          subject,
          chapter,
          topic: topic.trim(),
          language: userProfile?.preferred_language || 'English',
          board: selectedBoard,
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.message || 'Failed to prepare lesson.');
      const lesson = data.lesson?.lesson || data.lesson;
      setGeneratedLesson(lesson as GeneratedLesson);
      setLessonCached(Boolean(data.cached));
      setLessonPersisted(data.cacheEnabled !== false);

      // 2. If not already found locally, check if video is cached on server without regenerating
      if (!foundLocalVideo) {
        fetch('/api/video', {
          method: 'POST',
          headers: await apiHeaders(),
          body: JSON.stringify({
            grade,
            stream: selectedStream,
            subject,
            chapter,
            topic: topic.trim(),
            language: userProfile?.preferred_language || 'English',
            board: selectedBoard,
          }),
        })
          .then((vRes) => vRes.json())
          .then((vData) => {
            if (vData.lessonVideo) {
              setLessonVideo(vData.lessonVideo);
              setVideoUrl(vData.videoUrl || '');
              setVideoStatus('Playing cached AI teacher lesson!');
              if (typeof window !== 'undefined') {
                try {
                  localStorage.setItem(videoKey, JSON.stringify(vData.lessonVideo));
                } catch {}
              }
            }
          })
          .catch(() => {});
      }

      if (student) {
        const supabase = getSupabaseBrowser();
        if (supabase) {
          await supabase.from('learning_progress').upsert(
            {
              user_id: student.id,
              grade,
              board: selectedBoard,
              subject,
              chapter,
              topic: topic.trim(),
              status: 'started',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,grade,subject,chapter,topic' }
          );
        }
      }
    } catch (err) {
      setLessonError(err instanceof Error ? err.message : 'Could not generate lesson.');
    } finally {
      setLessonBusy(false);
    }
  }

  // Check / Create Video (Multi-Board Aware with Persistent Caching)
  async function checkVideoCache() {
    const videoKey = `tupan_vid_${selectedBoard}_${selectedGrade}_${selectedSubject}_${selectedChapter}_${selectedTopic.trim()}`.toLowerCase();

    // 1. Instant check in localStorage first!
    if (typeof window !== 'undefined') {
      try {
        const storedVid = localStorage.getItem(videoKey);
        if (storedVid) {
          const parsedVid = JSON.parse(storedVid);
          if (parsedVid && parsedVid.scenes && parsedVid.scenes.length > 0) {
            setLessonVideo(parsedVid);
            setVideoStatus('Playing cached AI teacher lesson!');
            return;
          }
        }
      } catch {}
    }

    setVideoBusy(true);
    setVideoStatus('Checking for cached video lecture…');
    const body = {
      grade: selectedGrade,
      stream: selectedStream,
      subject: selectedSubject,
      chapter: selectedChapter,
      topic: selectedTopic.trim(),
      language: userProfile?.preferred_language || 'English',
      board: selectedBoard,
    };
    try {
      // 2. Check Database Cache
      let res = await fetch('/api/video', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify(body),
      });
      let data = await res.json();
      if (data.lessonVideo) {
        setLessonVideo(data.lessonVideo);
        setVideoUrl(data.videoUrl || '');
        setVideoStatus('Playing cached AI teacher lesson!');
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(videoKey, JSON.stringify(data.lessonVideo));
          } catch {}
        }
        return;
      }

      // 3. Only generate if no cached video exists anywhere
      setVideoStatus('Generating pedagogical scenes, interactive diagrams & narration with Professor Tupan…');
      res = await fetch('/api/video/generate', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify(body),
      });
      data = await res.json();
      if (data.lessonVideo) {
        setLessonVideo(data.lessonVideo);
        setVideoUrl(data.videoUrl || '');
        setVideoStatus('New video lecture generated & cached!');
        if (typeof window !== 'undefined') {
          try {
            localStorage.setItem(videoKey, JSON.stringify(data.lessonVideo));
          } catch {}
        }
      } else {
        setVideoStatus(data.message || data.error || 'Video rendering adapter is queued.');
      }
    } catch {
      setVideoStatus('Unable to reach the video service.');
    } finally {
      setVideoBusy(false);
    }
  }

  // Mark Lesson Completed (Multi-Board Aware)
  async function markLessonComplete() {
    if (!student) {
      setAuthOpen(true);
      setAuthError('Sign in to track and save completed lessons on your dashboard.');
      return;
    }
    const supabase = getSupabaseBrowser();
    if (!supabase) return;
    const { error } = await supabase.from('learning_progress').upsert(
      {
        user_id: student.id,
        grade: selectedGrade,
        board: selectedBoard,
        subject: selectedSubject,
        chapter: selectedChapter,
        topic: selectedTopic.trim(),
        status: 'completed',
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,grade,subject,chapter,topic' }
    );
    if (error) {
      setLessonError(error.message);
    } else {
      setProgressStats((old) => ({ total: Math.max(old.total, 1), completed: old.completed + 1 }));
      setLessonError('✓ Great job! Lesson marked complete and recorded in your progress.');
    }
  }

  // Download Markdown Notes
  function downloadLessonNotes() {
    if (!generatedLesson) return;
    const content = `# ${generatedLesson.title || selectedTopic}\n\n**Class ${selectedGrade} · ${selectedSubject} · Chapter: ${selectedChapter}**\n\n## Explanation\n\n${generatedLesson.explanation}\n\n## Worked Example\n\n${generatedLesson.worked_example || 'None'}\n\n## Key Summary Points\n\n${(generatedLesson.key_points || []).map((p) => `- ${p}`).join('\n')}\n\n## Concept Diagram Notes\n\n${generatedLesson.diagram_description || 'None'}\n\n*Generated by Tupan Zero AI Platform*\n`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `${(generatedLesson.title || 'tupan-lesson').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  }

  // AI Tutor Ask Function
  async function askTutor(questionText = draft, isModal = false) {
    const clean = questionText.trim();
    if (!clean || tutorBusy) return;
    setDraft('');
    setTutorNotice('');

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setMessages((prev) => [...prev, { role: 'user', content: clean, time: now }]);
    setTutorBusy(true);

    try {
      const response = await fetch('/api/tutor', {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({
          grade: tutorGrade,
          subject: tutorSubject,
          question: clean,
          history: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            text: m.content,
          })),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'The tutor could not respond.');

      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.answer, time: replyTime }]);

      if (student) {
        const supabase = getSupabaseBrowser();
        if (supabase) {
          await supabase.from('study_sessions').insert({
            user_id: student.id,
            grade: tutorGrade,
            subject: tutorSubject,
            question_count: 1,
          });
        }
      }
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          content: err instanceof Error ? `I ran into an issue: ${err.message}` : 'I could not connect. Please try again.',
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
    } finally {
      setTutorBusy(false);
    }
  }

  // Voice Input (SpeechRecognition)
  function startVoiceRecognition() {
    const browser = window as Window & {
      SpeechRecognition?: new () => any;
      webkitSpeechRecognition?: new () => any;
    };
    const Recognition = browser.SpeechRecognition || browser.webkitSpeechRecognition;
    if (!Recognition) {
      setTutorNotice('Voice input is not supported in this browser. Try Chrome or Edge.');
      return;
    }
    const recognition = new Recognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    recognition.onstart = () => {
      setIsListening(true);
      setTutorNotice('Listening to your doubt…');
    };
    recognition.onresult = (e: any) => {
      const speech = e.results?.[0]?.[0]?.transcript || '';
      if (speech) {
        setDraft(speech);
        setTutorNotice(`Heard: "${speech}"`);
      }
    };
    recognition.onerror = () => {
      setIsListening(false);
      setTutorNotice('Could not catch your voice. Please tap mic and speak again.');
    };
    recognition.onend = () => {
      setIsListening(false);
    };
    recognition.start();
  }

  // Text-To-Speech (Read Aloud)
  function speakText(text: string) {
    if (!('speechSynthesis' in window)) {
      setTutorNotice('Speech playback is not supported in this browser.');
      return;
    }
    if (activeSpeechPlaying) {
      window.speechSynthesis.cancel();
      setActiveSpeechPlaying(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'en-IN';
    utterance.rate = 0.95;
    utterance.onend = () => setActiveSpeechPlaying(false);
    utterance.onerror = () => setActiveSpeechPlaying(false);
    setActiveSpeechPlaying(true);
    window.speechSynthesis.speak(utterance);
  }

  // Open Contextual Doubt Modal
  function openDoubtModal(contextHint?: string) {
    if (contextHint) {
      setDoubtModalContext(contextHint);
      setTutorSubject(selectedSubject);
      setTutorGrade(selectedGrade);
    }
    setDoubtModalOpen(true);
  }

  if (authLoading) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: '#0F172A',
          color: '#FFFFFF',
          fontFamily: 'Inter, system-ui, sans-serif',
        }}
      >
        <div style={{ position: 'relative', marginBottom: '20px' }}>
          <img
            src="/logo.png"
            alt="Tupan Zero"
            style={{
              width: '64px',
              height: '64px',
              borderRadius: '16px',
              boxShadow: '0 8px 32px rgba(124, 58, 237, 0.45)',
              display: 'block',
              animation: 'pulse 2s infinite ease-in-out',
            }}
          />
        </div>
        <style>{`@keyframes pulse { 0%, 100% { transform: scale(1); opacity: 0.95; } 50% { transform: scale(1.06); opacity: 1; } }`}</style>
        <div style={{ fontSize: '18px', fontWeight: 800, letterSpacing: '0.5px', marginBottom: '6px' }}>
          TUPAN ZERO
        </div>
        <p style={{ margin: 0, fontSize: '13px', color: '#94A3B8' }}>Loading student study desk...</p>
      </div>
    );
  }

  // LOGIN GATE: Must login first before accessing main application screen
  if (!student) {
    return (
      <StudentLoginPage
        onSuccess={(loggedStudent, profileDetails) => {
          setStudent(loggedStudent);
          try {
            localStorage.setItem('tupan_student_session', JSON.stringify(loggedStudent));
          } catch {}
          const meta = loggedStudent?.user_metadata || {};
          const effectiveBoard = (profileDetails?.board || meta.board || selectedBoard) as BoardName;
          const effectiveGrade = Number(profileDetails?.grade || meta.grade || selectedGrade);
          const effectiveStream = (profileDetails?.stream || meta.stream || selectedStream) as StreamName;

          changeClassAndBoard(effectiveGrade, effectiveBoard, effectiveStream);

          const newProfile = {
            name: profileDetails?.name || meta.name || 'Student',
            board: effectiveBoard,
            grade: effectiveGrade,
            stream: effectiveStream,
            preferred_language: profileDetails?.language || meta.preferred_language || 'English',
          };
          setUserProfile((prev) => ({
            ...prev,
            ...newProfile,
          }));
          try {
            localStorage.setItem('tupan_student_profile', JSON.stringify(newProfile));
          } catch {}
        }}
        defaultBoard={selectedBoard}
        defaultGrade={selectedGrade}
      />
    );
  }

  return (
    <div className="tupan-app">
      <div className="tupan-shell">
        {/* SIDEBAR NAVIGATION (Matching Tuto PW Clean Navigation) */}
        {mobileMenuOpen && (
          <div
            className="sidebar-backdrop"
            onClick={() => setMobileMenuOpen(false)}
          />
        )}
        <aside className={`tupan-sidebar ${mobileMenuOpen ? 'open' : ''}`}>
          <div
            className="brand-header"
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}
          >
            <div
              style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, minWidth: 0, cursor: 'pointer' }}
              onClick={() => {
                setView('dashboard');
                setMobileMenuOpen(false);
              }}
            >
              <div className="mascot-icon">
                <img src="/logo.png" alt="Tupan Zero" className="mascot-logo-img" />
              </div>
              <div className="brand-text">
                <h1>
                  Tupan <span>Zero</span>
                </h1>
                <small>AI 1-1 TUTOR PLATFORM</small>
              </div>
            </div>
            <button
              type="button"
              className="sidebar-close-btn"
              onClick={(e) => {
                e.stopPropagation();
                setMobileMenuOpen(false);
              }}
              aria-label="Close Navigation"
            >
              ✕
            </button>
          </div>

          <div className="sidebar-section-title">EDUCATION BOARD</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px', marginBottom: '14px' }}>
            {(['CBSE', 'MSBSHSE'] as BoardName[]).map((b) => (
              <button
                key={b}
                type="button"
                style={{
                  padding: '7px 6px',
                  borderRadius: '8px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                  transition: 'all 0.15s ease',
                  background: selectedBoard === b ? 'var(--purple-primary)' : 'rgba(255, 255, 255, 0.06)',
                  color: selectedBoard === b ? '#FFFFFF' : '#CBD5E1',
                  border: selectedBoard === b ? '1px solid var(--purple-border)' : '1px solid rgba(255, 255, 255, 0.1)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '4px',
                }}
                onClick={() => changeClassAndBoard(selectedGrade, b, selectedStream)}
              >
                <span>{b === 'CBSE' ? '🏛️ CBSE' : '🚩 MH State'}</span>
              </button>
            ))}
          </div>

          <div className="sidebar-section-title">YOUR CLASS</div>
          <div className="class-selector-list">
            {GRADES.map((g) => (
              <button
                key={g}
                type="button"
                className={`class-pill-btn ${selectedGrade === g ? 'active' : ''}`}
                onClick={() => changeClassAndBoard(g, selectedBoard, selectedStream)}
              >
                {g}th
              </button>
            ))}
          </div>

          {(selectedGrade === 11 || selectedGrade === 12) && (
            <div style={{ display: 'flex', gap: '4px', marginTop: '8px', marginBottom: '14px' }}>
              {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  style={{
                    flex: 1,
                    padding: '5px 4px',
                    borderRadius: '6px',
                    fontSize: '11px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    background: selectedStream === s ? 'var(--purple-primary)' : 'rgba(255, 255, 255, 0.05)',
                    color: selectedStream === s ? '#FFFFFF' : '#94A3B8',
                    border: selectedStream === s ? '1px solid var(--purple-border)' : '1px solid rgba(255, 255, 255, 0.08)',
                  }}
                  onClick={() => changeClassAndBoard(selectedGrade, selectedBoard, s)}
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          <div className="sidebar-section-title">LEARNING MENU</div>
          <nav className="sidebar-nav">
            <button
              className={`nav-item ${view === 'dashboard' ? 'active' : ''}`}
              onClick={() => {
                setView('dashboard');
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-item-icon">🏠</span>
              <span>Dashboard</span>
            </button>

            <button
              className={`nav-item ${view === 'courses' && selectedSubject !== 'Own Lectures' ? 'active' : ''}`}
              onClick={() => {
                if (selectedSubject === 'Own Lectures' || !catalogSubjects.some((s) => s.subject === selectedSubject)) {
                  const first = catalogSubjects[0];
                  if (first) {
                    openSubject(first.subject);
                  } else {
                    setView('courses');
                  }
                } else {
                  setView('courses');
                }
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-item-icon">📚</span>
              <span>Subjects & Chapters</span>
            </button>

            <button
              className={`nav-item ${view === 'courses' && selectedSubject === 'Own Lectures' ? 'active' : ''}`}
              onClick={() => {
                openSubject('Own Lectures');
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-item-icon">✨</span>
              <span>Own Lectures</span>
              {ownLectures.length > 0 && <span className="nav-badge-pill">{ownLectures.length}</span>}
            </button>

            <button
              className={`nav-item ${view === 'tutor' ? 'active' : ''}`}
              onClick={() => {
                setView('tutor');
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-item-icon">✨</span>
              <span>AI 1-1 Tutor</span>
            </button>

            <button
              className={`nav-item ${view === 'progress' ? 'active' : ''}`}
              onClick={() => {
                setView('progress');
                setMobileMenuOpen(false);
              }}
            >
              <span className="nav-item-icon">📊</span>
              <span>My Progress</span>
            </button>
          </nav>

          <div className="sidebar-footer">
            <div className="tutor-side-banner" onClick={() => openDoubtModal()}>
              <div className="tutor-side-banner-head">
                <span>🤖</span>
                <strong>Have a Doubt?</strong>
              </div>
              <p>Ask anything, get step-by-step explanations in seconds.</p>
            </div>

            <div
              className="profile-card"
              onClick={() => (!student ? setAuthOpen(true) : setAccountSettingsOpen(true))}
              style={{ cursor: 'pointer' }}
            >
              <div className="avatar-badge">
                {userProfile?.name?.[0]?.toUpperCase() || student?.user_metadata?.name?.[0]?.toUpperCase() || student?.email?.[0]?.toUpperCase() || 'S'}
              </div>
              <div className="profile-info">
                <strong>{userProfile?.name || student?.user_metadata?.name || student?.email || 'Student Account'}</strong>
                <small>
                  {student
                    ? `Class ${selectedGrade} · ${selectedBoard} Student`
                    : 'Sign in to sync'}
                </small>
              </div>
              {student ? (
                <div style={{ display: 'flex', gap: '4px' }}>
                  <button
                    className="signout-btn"
                    title="Account Settings"
                    onClick={(e) => {
                      e.stopPropagation();
                      setAccountSettingsOpen(true);
                    }}
                    style={{ padding: '4px 8px' }}
                  >
                    ⚙️
                  </button>
                  <button
                    className="signout-btn"
                    title="Sign Out"
                    onClick={(e) => {
                      e.stopPropagation();
                      signOut();
                    }}
                    style={{ padding: '4px 8px' }}
                  >
                    Exit
                  </button>
                </div>
              ) : (
                <button className="signout-btn" onClick={() => setAuthOpen(true)}>
                  Login
                </button>
              )}
            </div>
          </div>
        </aside>

        {/* MAIN APPLICATION AREA */}
        <main className="main-wrapper">
          {/* TOP APP BAR */}
          <header className="topbar-header">
            <div className="topbar-left">
              <button
                type="button"
                aria-label="Open Navigation Menu"
                className="mobile-toggle-btn"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setMobileMenuOpen((open) => !open);
                }}
              >
                <span>☰</span>
              </button>

              <div className="relative">
                <button
                  className="topbar-class-dropdown"
                  onClick={() => setClassDropdownOpen(!classDropdownOpen)}
                >
                  <span>Class {selectedGrade}th · {selectedBoard}</span>
                  {selectedGrade >= 11 && (
                    <span className="stream-badge" style={{ marginLeft: 6 }}>
                      {selectedStream}
                    </span>
                  )}
                  <span style={{ marginLeft: 6 }}>▾</span>
                </button>

                {classDropdownOpen && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '46px',
                      left: 0,
                      background: '#FFFFFF',
                      borderRadius: '16px',
                      boxShadow: 'var(--shadow-md)',
                      border: '1px solid var(--card-border)',
                      padding: '12px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '8px',
                      zIndex: 60,
                      minWidth: '220px',
                    }}
                  >
                    <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.5px' }}>
                      EDUCATION BOARD
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                      {(['CBSE', 'MSBSHSE'] as BoardName[]).map((b) => (
                        <button
                          key={b}
                          type="button"
                          style={{
                            padding: '6px 8px',
                            textAlign: 'center',
                            borderRadius: '8px',
                            fontSize: '12px',
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: selectedBoard === b ? 'var(--purple-light)' : '#F8FAFC',
                            color: selectedBoard === b ? 'var(--purple-primary)' : 'var(--text-main)',
                            border: selectedBoard === b ? '1px solid var(--purple-border)' : '1px solid #E2E8F0',
                          }}
                          onClick={() => {
                            changeClassAndBoard(selectedGrade, b, selectedStream);
                          }}
                        >
                          {b === 'CBSE' ? '🏛️ CBSE' : '🚩 Maharashtra'}
                        </button>
                      ))}
                    </div>

                    <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.5px', marginTop: '6px' }}>
                      SELECT CLASS
                    </div>
                    {GRADES.map((g) => (
                      <button
                        key={g}
                        type="button"
                        style={{
                          padding: '8px 12px',
                          textAlign: 'left',
                          borderRadius: '8px',
                          fontSize: '13px',
                          fontWeight: 700,
                          cursor: 'pointer',
                          background: selectedGrade === g ? 'var(--purple-light)' : 'transparent',
                          color: selectedGrade === g ? 'var(--purple-primary)' : 'var(--text-main)',
                        }}
                        onClick={() => {
                          changeClassAndBoard(g, selectedBoard, selectedStream);
                          setClassDropdownOpen(false);
                        }}
                      >
                        Class {g}th
                      </button>
                    ))}

                    {selectedGrade >= 11 && (
                      <>
                        <div style={{ fontSize: '11px', fontWeight: 800, color: 'var(--text-muted)', letterSpacing: '0.5px', marginTop: '6px' }}>
                          STREAM
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px' }}>
                          {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((s) => (
                            <button
                              key={s}
                              type="button"
                              style={{
                                padding: '6px 8px',
                                textAlign: 'center',
                                borderRadius: '8px',
                                fontSize: '12px',
                                fontWeight: 700,
                                cursor: 'pointer',
                                background: selectedStream === s ? 'var(--purple-light)' : '#F8FAFC',
                                color: selectedStream === s ? 'var(--purple-primary)' : 'var(--text-main)',
                                border: selectedStream === s ? '1px solid var(--purple-border)' : '1px solid #E2E8F0',
                              }}
                              onClick={() => {
                                changeClassAndBoard(selectedGrade, selectedBoard, s);
                                setClassDropdownOpen(false);
                              }}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Global Search Button */}
            <button className="topbar-search-btn" onClick={() => setSearchModalOpen(true)}>
              <span>🔍</span>
              <span>Search {selectedBoard} subjects, chapters, formulas…</span>
              <span className="search-shortcut-tag">Ctrl K</span>
            </button>

            <div className="topbar-right">
              <button
                className="doubt-shortcut-btn desktop-only-btn"
                onClick={() => setCreateLectureModalOpen(true)}
                style={{
                  background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
                  color: '#FFFFFF',
                  borderColor: 'transparent',
                  boxShadow: '0 2px 8px rgba(124, 58, 237, 0.25)',
                }}
              >
                <span>✨</span>
                <span>Create AI Lecture</span>
              </button>

              {progressStats.completed > 0 && (
                <div className="streak-pill">
                  <span className="streak-icon">✓</span>
                  <span>{progressStats.completed} Completed</span>
                </div>
              )}

              <button className="doubt-shortcut-btn" onClick={() => openDoubtModal()}>
                <span>💬</span>
                <span>Ask AI Doubt</span>
              </button>

              {student && (
                <button
                  className="doubt-shortcut-btn"
                  onClick={() => setAccountSettingsOpen(true)}
                  style={{
                    background: '#FFFFFF',
                    borderColor: 'var(--card-border)',
                    color: 'var(--text-main)',
                  }}
                  title="Account Settings"
                >
                  <span>⚙️ Settings</span>
                </button>
              )}
            </div>
          </header>

          {/* VIEW: STUDENT DASHBOARD (Screenshot 2 Inspired) */}
          {view === 'dashboard' && (
            <div className="view-container">
              {/* Greeting Bar with Board & School Badges */}
              <div className="dashboard-greeting">
                <div className="greeting-text">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        background: selectedBoard === 'CBSE' ? '#EEF2FF' : '#FEF3C7',
                        color: selectedBoard === 'CBSE' ? '#4338CA' : '#B45309',
                        padding: '4px 12px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 700,
                        border: selectedBoard === 'CBSE' ? '1px solid #C7D2FE' : '1px solid #FDE68A',
                      }}
                    >
                      <span>{selectedBoard === 'CBSE' ? '🏛️' : '🚩'}</span>
                      <span>{selectedBoard === 'CBSE' ? 'CBSE / NCERT Syllabus' : 'Maharashtra State Board (Balbharati)'}</span>
                    </span>

                  </div>

                  <h2>
                    Hi {userProfile?.name || student?.user_metadata?.name || 'Learner'}, what are we learning today?
                  </h2>
                  <p>
                    Studying {selectedBoard === 'CBSE' ? 'CBSE / NCERT' : 'Balbharati (MSBSHSE)'} · Class {selectedGrade}th {selectedGrade >= 11 ? `(${selectedStream})` : ''}.
                  </p>
                </div>
                <div className="greeting-companion">
                  <div className="companion-text">
                    <strong>Tupan Tutor</strong>
                    <small>Online & Ready</small>
                  </div>
                  <div className="mascot-icon" style={{ width: 38, height: 38 }}>
                    <img src="/logo.png" alt="Tupan Tutor" className="mascot-logo-img" />
                  </div>
                </div>
              </div>

              {/* Continue Learning Hero Card (Connected to Database Record) */}
              {(() => {
                const activeLesson = recentLessons[0];
                if (!activeLesson) {
                  return (
                    <div className="continue-hero-card">
                      <div className="hero-wave-pattern" />
                      <div className="continue-card-content">
                        <div className="continue-kicker">
                          <span>🏛️</span>
                          <span>{selectedBoard === 'CBSE' ? 'CBSE / NCERT Syllabus' : 'Maharashtra State Board'} · Class {selectedGrade}th</span>
                        </div>
                        <h3 className="continue-title">Start Learning with Professor Tupan</h3>
                        <p className="continue-subtitle">
                          Select any subject below to watch 3D animated video lectures, study blackboard formulas, and practice board exam questions.
                        </p>
                      </div>
                      <div className="continue-card-action">
                        <button className="resume-btn" onClick={() => setView('courses')}>
                          <span>Browse Syllabus</span>
                          <span>→</span>
                        </button>
                      </div>
                    </div>
                  );
                }

                const displaySubject = activeLesson.subject;
                const displayChapter = activeLesson.chapter;
                const displayTopic = activeLesson.topic;
                const isCompleted = activeLesson.status === 'completed';

                return (
                  <div className="continue-hero-card">
                    <div className="hero-wave-pattern" />
                    <div className="continue-card-content">
                      <div className="continue-kicker">
                        <span>⚡</span>
                        <span>Continue Where You Left Off · {displaySubject}</span>
                        <span
                          className="stream-badge"
                          style={{
                            marginLeft: 8,
                            background: 'rgba(255,255,255,0.25)',
                            color: '#FFFFFF',
                            borderColor: 'transparent',
                          }}
                        >
                          {selectedBoard}
                        </span>
                      </div>
                      <h3 className="continue-title">{displayChapter}</h3>
                      <p className="continue-subtitle">
                        Topic: {displayTopic} · {isCompleted ? '✓ Completed' : 'In Progress'}
                      </p>
                      <div className="continue-progress-wrap">
                        <div className="progress-bar-bg">
                          <div
                            className="progress-bar-fill"
                            style={{ width: isCompleted ? '100%' : '50%' }}
                          />
                        </div>
                        <span className="progress-percent">{isCompleted ? '100%' : 'Started'}</span>
                      </div>
                    </div>
                    <div className="continue-card-action">
                      <button
                        className="resume-btn"
                        onClick={() => {
                          setSelectedGrade(activeLesson.grade);
                          setSelectedSubject(activeLesson.subject);
                          openLesson(activeLesson.chapter, activeLesson.topic);
                        }}
                      >
                        <span>{isCompleted ? 'Review Lesson' : 'Resume Lesson'}</span>
                        <span>→</span>
                      </button>
                    </div>
                  </div>
                );
              })()}



              {/* Stream Selector for Classes 11 & 12 */}
              {(selectedGrade === 11 || selectedGrade === 12) && (
                <div className="stream-selector-wrap">
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginRight: '6px' }}>
                    SELECT STREAM:
                  </span>
                  {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                    <button
                      key={st}
                      className={`stream-tab-btn ${selectedStream === st ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedStream(st);
                        const first = (getCatalogForBoard(selectedBoard, selectedGrade) || []).find((s) => s.stream === st);
                        if (first) {
                          setSelectedSubject(first.subject);
                          if (first.chapters.length > 0) {
                            setSelectedChapter(first.chapters[0]);
                            setExpandedChapter(first.chapters[0]);
                            const tops = getTopicsForChapter(first.chapters[0]);
                            if (tops.length > 0) setSelectedTopic(tops[0]);
                          }
                        }
                      }}
                    >
                      <span>{st === 'Science' ? '🧪' : st === 'Commerce' ? '💼' : '🎨'}</span>
                      <span>{st}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Subject Cards Grid */}
              <div className="section-header-row">
                <div>
                  <h3>
                    Subjects for Class {selectedGrade}th {selectedGrade >= 11 ? `(${selectedStream})` : ''} · {selectedBoard}
                  </h3>
                  <p>Systematic chapter maps, notes, and AI lesson studios</p>
                </div>
                <button className="section-link-btn" onClick={() => setView('courses')}>
                  <span>View All Chapters</span>
                  <span>→</span>
                </button>
              </div>

              <div className="subject-grid">
                {currentSubjects.map((sub) => (
                  <div key={sub.subject} className="subject-card" onClick={() => openSubject(sub.subject)}>
                    <div className="subject-card-icon-wrap" style={{ background: sub.bgLight }}>
                      <span>{sub.icon}</span>
                    </div>
                    <h4>{sub.subject}</h4>
                    <p>{sub.description}</p>
                    <div className="subject-card-footer">
                      <span className="subject-chapter-badge">
                        {sub.chapters.length} Chapters
                      </span>
                      <div className="subject-explore-arrow">→</div>
                    </div>
                    <div className="subject-accent-line" style={{ background: sub.accent }} />
                  </div>
                ))}
              </div>

              {/* Own Lectures Section on Dashboard */}
              <div style={{ marginTop: '28px' }}>
                <div className="section-header-row">
                  <div>
                    <h3>✨ Own Lectures {ownLectures.length > 0 ? `(${ownLectures.length})` : ''}</h3>
                    <p>Custom AI video lessons created on topics you requested</p>
                  </div>
                  <button
                    className="ask-doubt-btn"
                    style={{ fontSize: '12px', padding: '6px 14px' }}
                    onClick={() => setCreateLectureModalOpen(true)}
                  >
                    + Ask AI to Make a Lecture
                  </button>
                </div>

                {ownLectures.length > 0 ? (
                  <div className="bookmarks-grid">
                    {ownLectures.map((lec) => (
                      <div
                        key={lec.id}
                        className="bookmark-card"
                        onClick={() => {
                          setSelectedGrade(lec.grade);
                          setSelectedSubject('Own Lectures');
                          openLesson(lec.topic, lec.topic);
                        }}
                      >
                        <div className="bookmark-card-top">
                          <span className="search-type-badge topic" style={{ background: '#F5F3FF', color: '#7C3AED' }}>
                            Class {lec.grade} · {lec.subject}
                          </span>
                          <span style={{ fontSize: '12px', color: '#7C3AED', fontWeight: 700 }}>▶ Watch Video</span>
                        </div>
                        <div className="bookmark-card-title">{lec.topic}</div>
                        <div className="bookmark-card-sub">Custom AI Lecture · {new Date(lec.created_at).toLocaleDateString()}</div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div
                    style={{
                      background: 'linear-gradient(135deg, rgba(124, 58, 237, 0.05) 0%, rgba(79, 70, 229, 0.05) 100%)',
                      border: '1px dashed #CBD5E1',
                      borderRadius: '16px',
                      padding: '24px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '16px',
                      flexWrap: 'wrap',
                    }}
                  >
                    <div>
                      <strong style={{ fontSize: '14px', color: '#1E293B', display: 'block', marginBottom: '4px' }}>
                        Need a lecture on a topic not listed in your curriculum?
                      </strong>
                      <span style={{ fontSize: '13px', color: '#64748B' }}>
                        Tell AI Professor Tupan what you want to learn. He will build a full 3D interactive video lecture and store it here.
                      </span>
                    </div>
                    <button
                      className="resume-btn"
                      style={{ padding: '8px 18px', fontSize: '13px' }}
                      onClick={() => setCreateLectureModalOpen(true)}
                    >
                      <span>Create AI Lecture</span>
                      <span>→</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Recent Lessons Studied Section */}
              {recentLessons.length > 0 && (
                <div style={{ marginTop: '28px' }}>
                  <div className="section-header-row">
                    <div>
                      <h3>📖 Recently Studied Lessons</h3>
                      <p>Continue your previous learning sessions</p>
                    </div>
                  </div>

                  <div className="bookmarks-grid">
                    {recentLessons.slice(0, 4).map((item, idx) => (
                      <div
                        key={idx}
                        className="bookmark-card"
                        onClick={() => {
                          setSelectedGrade(item.grade);
                          setSelectedSubject(item.subject);
                          openLesson(item.chapter, item.topic);
                        }}
                      >
                        <div className="bookmark-card-top">
                          <span className="search-type-badge topic">
                            Class {item.grade} · {item.subject}
                          </span>
                          <span
                            style={{
                              fontSize: '11px',
                              fontWeight: 700,
                              color: item.status === 'completed' ? '#059669' : '#4F46E5',
                            }}
                          >
                            {item.status === 'completed' ? '✓ Completed' : '⚡ In Progress'}
                          </span>
                        </div>
                        <div className="bookmark-card-title">{item.topic}</div>
                        <div className="bookmark-card-sub">Chapter: {item.chapter}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bookmarked Lessons Section */}
              {bookmarks.length > 0 && (
                <div style={{ marginTop: '28px' }}>
                  <div className="section-header-row">
                    <div>
                      <h3>⭐ Bookmarked Lessons ({bookmarks.length})</h3>
                      <p>Quick access to chapters and topics you marked for revision</p>
                    </div>
                  </div>

                  <div className="bookmarks-grid">
                    {bookmarks.map((bm, i) => (
                      <div
                        key={i}
                        className="bookmark-card"
                        onClick={() => {
                          setSelectedGrade(bm.grade);
                          if (bm.stream) setSelectedStream(bm.stream as StreamName);
                          setSelectedSubject(bm.subject);
                          openLesson(bm.chapter, bm.topic);
                        }}
                      >
                        <div className="bookmark-card-top">
                          <span className="search-type-badge topic">
                            Class {bm.grade} · {bm.subject}
                          </span>
                          <span style={{ fontSize: '15px' }}>⭐</span>
                        </div>
                        <div className="bookmark-card-title">{bm.topic}</div>
                        <div className="bookmark-card-sub">Chapter: {bm.chapter}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Instant Doubt Solver Banner */}
              <div className="doubt-banner-card" style={{ marginTop: '28px' }}>
                <div className="doubt-banner-left">
                  <div className="doubt-spark-icon">💡</div>
                  <div>
                    <strong>Stuck on a homework question?</strong>
                    <span>Ask Tupan AI for instant step-by-step guidance, formulas & hints.</span>
                  </div>
                </div>
                <button className="ask-doubt-btn" onClick={() => openDoubtModal()}>
                  Ask a Doubt Now →
                </button>
              </div>

              {/* Learning Stats Row */}
              <div className="section-header-row">
                <div>
                  <h3>Your Learning Activity</h3>
                  <p>Consistency leads to mastery</p>
                </div>
                <button className="section-link-btn" onClick={() => setView('progress')}>
                  <span>Full Analytics</span>
                  <span>→</span>
                </button>
              </div>

              <div className="stats-summary-row">
                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#F3F0FF', color: 'var(--purple-primary)' }}>
                    📖
                  </div>
                  <div className="stat-box-info">
                    <small>Completed Lessons</small>
                    <strong>{progressStats.completed}</strong>
                  </div>
                </div>

                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#ECFDF5', color: '#059669' }}>
                    📚
                  </div>
                  <div className="stat-box-info">
                    <small>Enrolled Subjects</small>
                    <strong>{currentSubjects.length}</strong>
                  </div>
                </div>

                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#FEF3C7', color: '#D97706' }}>
                    ⭐
                  </div>
                  <div className="stat-box-info">
                    <small>Bookmarked</small>
                    <strong>{bookmarks.length}</strong>
                  </div>
                </div>

                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#FDF2F8', color: '#DB2777' }}>
                    ✍️
                  </div>
                  <div className="stat-box-info">
                    <small>Study Notes</small>
                    <strong>{Object.keys(personalNotes).length}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: COURSE & CHAPTER NAVIGATION (Class -> Stream -> Subject -> Chapter -> Topic) */}
          {view === 'courses' && (
            <div className="view-container">
              {/* Hierarchy Breadcrumbs */}
              <div className="course-flow-nav">
                <button className="flow-step-pill" onClick={() => setView('dashboard')}>
                  Dashboard
                </button>
                <span className="flow-step-arrow">/</span>
                <span className="flow-step-pill current">Class {selectedGrade}th</span>
                {selectedGrade >= 11 && (
                  <>
                    <span className="flow-step-arrow">/</span>
                    <span className="flow-step-pill current">{selectedStream}</span>
                  </>
                )}
                <span className="flow-step-arrow">/</span>
                <span className="flow-step-pill current">{selectedSubject}</span>
              </div>

              {/* Stream Selector for Classes 11 & 12 */}
              {(selectedGrade === 11 || selectedGrade === 12) && (
                <div className="stream-selector-wrap" style={{ marginTop: '12px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: 'var(--text-muted)', marginRight: '6px' }}>
                    STREAM:
                  </span>
                  {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                    <button
                      key={st}
                      className={`stream-tab-btn ${selectedStream === st ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedStream(st);
                        const first = (COURSE_CATALOG[selectedGrade] || []).find((s) => s.stream === st);
                        if (first) {
                          setSelectedSubject(first.subject);
                          if (first.chapters.length > 0) {
                            setSelectedChapter(first.chapters[0]);
                            setExpandedChapter(first.chapters[0]);
                          }
                        }
                      }}
                    >
                      <span>{st === 'Science' ? '🧪' : st === 'Commerce' ? '💼' : '🎨'}</span>
                      <span>{st}</span>
                    </button>
                  ))}
                </div>
              )}

              {/* Horizontal Subject Switcher Bar */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  overflowX: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  maxWidth: '100%',
                  padding: '12px 0 16px',
                  marginBottom: '16px',
                  borderBottom: '1px solid #E2E8F0',
                }}
              >
                {catalogSubjects.map((sub) => {
                  const isActive = selectedSubject === sub.subject;
                  return (
                    <button
                      key={sub.subject}
                      onClick={() => openSubject(sub.subject)}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '8px 16px',
                        borderRadius: '12px',
                        border: isActive ? '2px solid #7C3AED' : '1px solid #E2E8F0',
                        background: isActive ? '#F5F3FF' : '#FFFFFF',
                        color: isActive ? '#7C3AED' : '#475569',
                        fontWeight: isActive ? 700 : 600,
                        fontSize: '13px',
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        transition: 'all 0.15s ease',
                        boxShadow: isActive ? '0 2px 8px rgba(124, 58, 237, 0.15)' : 'none',
                      }}
                    >
                      <span>{sub.icon}</span>
                      <span>{sub.subject}</span>
                    </button>
                  );
                })}

                <button
                  onClick={() => openSubject('Own Lectures')}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '8px 16px',
                    borderRadius: '12px',
                    border: selectedSubject === 'Own Lectures' ? '2px solid #7C3AED' : '1px dashed #CBD5E1',
                    background: selectedSubject === 'Own Lectures' ? '#F5F3FF' : '#FFFFFF',
                    color: selectedSubject === 'Own Lectures' ? '#7C3AED' : '#64748B',
                    fontWeight: selectedSubject === 'Own Lectures' ? 700 : 600,
                    fontSize: '13px',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.15s ease',
                  }}
                >
                  <span>✨</span>
                  <span>Own Lectures {ownLectures.length > 0 ? `(${ownLectures.length})` : ''}</span>
                </button>
              </div>

              {/* Subject Hero Header */}
              {activeSubjectData && (
                <div className="subject-banner-hero">
                  <div className="subject-banner-left">
                    <div className="subject-large-icon" style={{ background: activeSubjectData.bgLight }}>
                      <span>{activeSubjectData.icon}</span>
                    </div>
                    <div className="subject-banner-meta">
                      <h2>{activeSubjectData.subject}</h2>
                      <p>
                        {activeSubjectData.description} · {activeSubjectData.chapters.length} structured chapters · {activeSubjectData.board}
                      </p>
                    </div>
                  </div>
                  <button
                    className="ask-doubt-btn"
                    onClick={() => openDoubtModal(`Doubts in Class ${selectedGrade} ${selectedSubject}`)}
                  >
                    <span>💬 Ask {selectedSubject} Doubt</span>
                  </button>
                </div>
              )}

              {/* Navigation Tabs: Chapters, Notes, Practice, Quizzes */}
              <div className="subject-tabs-bar">
                <button
                  className={`subject-tab-btn ${subjectTab === 'chapters' ? 'active' : ''}`}
                  onClick={() => setSubjectTab('chapters')}
                >
                  All Chapters ({activeSubjectData?.chapters.length || 0})
                </button>
                <button
                  className={`subject-tab-btn ${subjectTab === 'notes' ? 'active' : ''}`}
                  onClick={() => setSubjectTab('notes')}
                >
                  Notes & Formula Sheet
                </button>
                <button
                  className={`subject-tab-btn ${subjectTab === 'practice' ? 'active' : ''}`}
                  onClick={() => setSubjectTab('practice')}
                >
                  Practice Problems
                </button>
                <button
                  className={`subject-tab-btn ${subjectTab === 'quizzes' ? 'active' : ''}`}
                  onClick={() => setSubjectTab('quizzes')}
                >
                  Concept Quizzes
                </button>
              </div>

              {/* Special Banner for Own Lectures */}
              {selectedSubject === 'Own Lectures' && (
                <div
                  style={{
                    background: 'linear-gradient(135deg, #7C3AED 0%, #4F46E5 100%)',
                    borderRadius: '16px',
                    padding: '20px 24px',
                    color: '#FFFFFF',
                    marginBottom: '20px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                  }}
                >
                  <div>
                    <h3 style={{ margin: '0 0 4px', fontSize: '18px', fontWeight: 800 }}>
                      ✨ Your Personal AI Video Lectures
                    </h3>
                    <p style={{ margin: 0, fontSize: '13px', opacity: 0.9 }}>
                      Topics requested by you. Full 3D AI Teacher whiteboard & audio narration, stored here forever.
                    </p>
                  </div>
                  <button
                    onClick={() => setCreateLectureModalOpen(true)}
                    style={{
                      background: '#FFFFFF',
                      color: '#4F46E5',
                      border: 'none',
                      borderRadius: '10px',
                      padding: '9px 18px',
                      fontSize: '13px',
                      fontWeight: 700,
                      cursor: 'pointer',
                      boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    }}
                  >
                    + Ask AI to Make a Lecture
                  </button>
                </div>
              )}

              {/* Chapters List (Screenshot 3: Numbered cards with bottom accent line) */}
              {subjectTab === 'chapters' && (
                <div className="chapter-list-wrap">
                  {selectedSubject === 'Own Lectures' && ownLectures.length === 0 && (
                    <div
                      style={{
                        background: '#FFFFFF',
                        borderRadius: '16px',
                        padding: '40px 20px',
                        textAlign: 'center',
                        border: '1px dashed #CBD5E1',
                        margin: '16px 0',
                      }}
                    >
                      <div style={{ fontSize: '36px', marginBottom: '8px' }}>✨</div>
                      <h3 style={{ margin: '0 0 6px', fontSize: '17px', fontWeight: 800, color: '#0F172A' }}>
                        No Custom Lectures Created Yet
                      </h3>
                      <p style={{ margin: '0 0 16px', fontSize: '13px', color: '#64748B', maxWidth: '400px', marginLeft: 'auto', marginRight: 'auto' }}>
                        Want to learn something outside your standard curriculum? Click below to tell AI Professor Tupan what you want him to teach!
                      </p>
                      <button
                        onClick={() => setCreateLectureModalOpen(true)}
                        className="resume-btn"
                        style={{ padding: '10px 22px', fontSize: '13px' }}
                      >
                        <span>+ Create Your First Lecture</span>
                        <span>→</span>
                      </button>
                    </div>
                  )}

                  {(activeSubjectData?.chapters || []).map((ch, idx) => {
                    if (selectedSubject === 'Own Lectures' && ownLectures.length === 0) return null;
                    const chNum = (idx + 1).toString().padStart(2, '0');
                    const isExpanded = expandedChapter === ch;
                    const topics = getTopicsForChapter(ch);
                    const meta = CHAPTER_DETAILS[ch];
                    return (
                      <div key={ch}>
                        <div
                          className={`chapter-card-item ${isExpanded ? 'active' : ''}`}
                          onClick={() => setExpandedChapter(isExpanded ? null : ch)}
                        >
                          <div className="chapter-card-left">
                            <span className={`chapter-num-badge ${idx === 0 ? 'completed' : ''}`}>
                              {chNum}
                            </span>
                            <div className="chapter-title-group">
                              <h4>{ch}</h4>
                              <small>
                                {meta?.description ? `${meta.description} · ` : ''}
                                {topics.length} topics · NCERT / CBSE
                              </small>
                            </div>
                          </div>
                          <div className="chapter-card-right">
                            <span className={`chapter-status-pill ${idx === 0 ? 'done' : ''}`}>
                              {idx === 0 ? 'In Progress' : 'Start'}
                            </span>
                            <span className="chapter-arrow-btn">
                              {isExpanded ? '▲' : '▼'}
                            </span>
                          </div>
                          <div
                            className="chapter-bottom-indicator"
                            style={{
                              background: idx === 0 ? 'var(--emerald-accent)' : 'var(--purple-primary)',
                            }}
                          />
                        </div>

                        {/* Collapsible Topics List */}
                        {isExpanded && (
                          <div className="topics-accordion">
                            {meta?.formulaSheet && meta.formulaSheet.length > 0 && (
                              <div className="formula-sheet-box" style={{ margin: '8px 12px 14px' }}>
                                <strong style={{ fontSize: '12px', color: 'var(--text-heading)', display: 'block', marginBottom: '6px' }}>
                                  📐 Key Formulas & Laws:
                                </strong>
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                                  {meta.formulaSheet.map((f, fi) => (
                                    <span key={fi} className="formula-tag">
                                      {f}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}

                            {topics.map((top, topIdx) => (
                              <div
                                key={top}
                                className="topic-list-item"
                                onClick={() => openLesson(ch, top)}
                              >
                                <div className="topic-item-left">
                                  <div className="topic-item-dot" />
                                  <span className="topic-item-title">
                                    {topIdx + 1}. {top}
                                  </span>
                                </div>
                                <div className="topic-item-action">
                                  <span>Learn Lesson</span>
                                  <span>→</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Notes & Formula Sheet Tab */}
              {subjectTab === 'notes' && (
                <div style={{ display: 'grid', gap: '16px' }}>
                  {(activeSubjectData?.chapters || []).map((ch) => {
                    const meta = CHAPTER_DETAILS[ch];
                    return (
                      <div key={ch} className="chapter-meta-banner">
                        <div className="chapter-meta-title-row">
                          <div>
                            <h2>{ch}</h2>
                            <p style={{ margin: '4px 0 0', color: 'var(--text-muted)', fontSize: '13px' }}>
                              {meta?.description || 'High-yield definitions, derivations & revision notes.'}
                            </p>
                          </div>
                          <button
                            className="ask-doubt-btn"
                            style={{ fontSize: '12px', padding: '8px 14px' }}
                            onClick={() => openDoubtModal(`Explain key formulas for ${ch}`)}
                          >
                            Ask AI to Explain →
                          </button>
                        </div>

                        {meta?.notesSummary && (
                          <div style={{ background: '#FFFFFF', padding: '14px', borderRadius: '12px', marginTop: '12px', border: '1px solid var(--card-border)', fontSize: '13px', lineHeight: 1.6, color: 'var(--text-main)' }}>
                            <strong>Executive Summary:</strong>
                            <p style={{ margin: '6px 0 0' }}>{meta.notesSummary}</p>
                          </div>
                        )}

                        {meta?.formulaSheet && meta.formulaSheet.length > 0 && (
                          <div className="formula-sheet-box">
                            <strong style={{ fontSize: '13px', color: 'var(--text-heading)' }}>
                              Formula Sheet & Fundamental Identities:
                            </strong>
                            <div className="formula-grid">
                              {meta.formulaSheet.map((formula, idx) => (
                                <div key={idx} className="formula-tag">
                                  <span>⚡</span>
                                  <span>{formula}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div style={{ display: 'flex', gap: '10px', marginTop: '14px' }}>
                          <button
                            className="resume-btn"
                            style={{ padding: '8px 16px', fontSize: '13px' }}
                            onClick={() => openLesson(ch, getTopicsForChapter(ch)[0])}
                          >
                            <span>Open First Lesson</span>
                            <span>→</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Practice Questions Tab */}
              {subjectTab === 'practice' && (
                <div style={{ display: 'grid', gap: '14px' }}>
                  {(activeSubjectData?.chapters || []).map((ch) => (
                    <div
                      key={ch}
                      className="chapter-card-item"
                      onClick={() => openLesson(ch, getTopicsForChapter(ch)[0])}
                    >
                      <div className="chapter-card-left">
                        <span className="chapter-num-badge">✏️</span>
                        <div className="chapter-title-group">
                          <h4>{ch} Problem Sets</h4>
                          <small>PYQs, NCERT exercises & step-by-step worked solutions</small>
                        </div>
                      </div>
                      <button className="section-link-btn">Practice with AI Tutor →</button>
                    </div>
                  ))}
                </div>
              )}

              {/* Concept Quizzes Tab */}
              {subjectTab === 'quizzes' && (
                <div style={{ display: 'grid', gap: '14px' }}>
                  {(activeSubjectData?.chapters || []).map((ch) => (
                    <div
                      key={ch}
                      className="chapter-card-item"
                      onClick={() => openLesson(ch, getTopicsForChapter(ch)[0])}
                    >
                      <div className="chapter-card-left">
                        <span className="chapter-num-badge">🏆</span>
                        <div className="chapter-title-group">
                          <h4>{ch} Mastery Quiz</h4>
                          <small>4 multiple choice concept check questions</small>
                        </div>
                      </div>
                      <button className="section-link-btn">Take Quiz →</button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* VIEW: LESSON VIEWING SCREEN (Video + Teacher + Prev/Next + Notes + Scratchpad + Quiz) */}
          {view === 'lesson-view' && (
            <div className="view-container">
              <div className="lesson-view-container">
                {/* Lesson Header Navigation */}
                <div className="lesson-top-bar">
                  <button className="lesson-back-btn" onClick={() => setView('courses')}>
                    <span>←</span>
                    <span>Back to Chapters</span>
                  </button>
                  <h3 className="lesson-chapter-title">
                    Class {selectedGrade} · {selectedSubject}
                    {selectedGrade >= 11 && ` (${selectedStream})`}
                  </h3>
                  <button
                    className="doubt-shortcut-btn"
                    onClick={() => openDoubtModal(`Doubts regarding ${selectedTopic}`)}
                  >
                    <span>💬</span>
                    <span>Ask Doubt</span>
                  </button>
                </div>

                {/* Lesson Prev/Next & Timer Cluster */}
                <div className="lesson-nav-cluster">
                  <button
                    className="lesson-nav-btn"
                    onClick={goToPrevTopic}
                    disabled={!hasPrevTopic}
                    title={hasPrevTopic ? currentChapterTopics[currentTopicIndex - 1] : 'First topic in chapter'}
                  >
                    <span>←</span>
                    <span>Previous Topic</span>
                  </button>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <button
                      className={`bookmark-toggle-btn ${isCurrentTopicBookmarked ? 'saved' : ''}`}
                      onClick={toggleBookmark}
                    >
                      <span>{isCurrentTopicBookmarked ? '★ Bookmarked' : '☆ Bookmark Lesson'}</span>
                    </button>
                    <span className="lesson-timer-pill">
                      <span>⏱️</span>
                      <span>Study Time: {formatTimer(studyDurationSeconds)}</span>
                    </span>
                  </div>

                  <button
                    className="lesson-nav-btn"
                    onClick={goToNextTopic}
                    disabled={!hasNextTopic}
                    title={hasNextTopic ? currentChapterTopics[currentTopicIndex + 1] : 'Last topic in chapter'}
                  >
                    <span>Next Topic</span>
                    <span>→</span>
                  </button>
                </div>

                {/* Teacher Bar */}
                <div className="lesson-teacher-bar">
                  <div className="lesson-teacher-avatar">🎓</div>
                  <div>
                    <strong style={{ fontSize: '13px', color: 'var(--text-heading)' }}>
                      Tupan AI Master Teacher · NCERT & CBSE Specialist
                    </strong>
                    <span style={{ display: 'block', fontSize: '11px', color: 'var(--text-muted)' }}>
                      Chapter: {selectedChapter} · Topic {currentTopicIndex + 1} of {currentChapterTopics.length}
                    </span>
                  </div>
                </div>

                {/* AI Teacher Animated Video Lecture Section */}
                <div style={{ marginBottom: '24px' }}>
                  <AiTeacherVideoPlayer
                    lessonVideo={lessonVideo}
                    topic={selectedTopic}
                    subject={selectedSubject}
                    chapter={selectedChapter}
                    grade={selectedGrade}
                    videoBusy={videoBusy}
                    onGenerateClick={checkVideoCache}
                    onAskDoubt={(prompt) => openDoubtModal(prompt)}
                  />
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', padding: '0 8px' }}>
                    <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
                      {videoStatus || '3D AI Teacher Video Lecture · Synchronized narration & blackboard notes'}
                    </span>
                    {!lessonVideo && (
                      <button
                        className="video-action-btn"
                        onClick={checkVideoCache}
                        disabled={videoBusy}
                        style={{ padding: '6px 14px', fontSize: '12px' }}
                      >
                        {videoBusy ? 'Generating Video…' : '▶ Generate AI Video Lecture'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Loading / Error States */}
                {lessonBusy && (
                  <div style={{ padding: '36px', textAlign: 'center', background: '#FFFFFF', borderRadius: '20px' }}>
                    <div className="mascot-icon" style={{ margin: '0 auto 14px', width: 48, height: 48 }}>
                      <img src="/logo.png" alt="Preparing Lesson" className="mascot-logo-img" />
                    </div>
                    <h4 style={{ margin: '0 0 6px', color: 'var(--text-heading)' }}>
                      Preparing Your Lesson…
                    </h4>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                      Generating syllabus-aligned explanation, worked examples, and concept check quiz.
                    </p>
                  </div>
                )}

                {lessonError && (
                  <div className="auth-error-clean" style={{ margin: '12px 0' }}>
                    {lessonError}
                  </div>
                )}

                {/* Generated / Cached Lesson Content */}
                {generatedLesson && !lessonBusy && (
                  <div className="lesson-reading-card">
                    {/* Badge Meta Row */}
                    <div className="lesson-meta-badge-row">
                      <span className={`lesson-badge ${lessonCached ? 'cached' : 'subject'}`}>
                        {lessonCached ? '✓ Reused from Lesson Cache' : '✦ AI Generated Lesson'}
                      </span>
                      <span className="lesson-badge subject">{selectedChapter}</span>
                    </div>

                    <h2 className="lesson-heading-title">
                      {generatedLesson.title || selectedTopic}
                    </h2>

                    {/* Learning Objectives */}
                    {generatedLesson.learning_objectives && generatedLesson.learning_objectives.length > 0 && (
                      <div className="lesson-objectives-box">
                        <strong>What you will understand in this lesson:</strong>
                        <ul>
                          {generatedLesson.learning_objectives.map((obj, i) => (
                            <li key={i}>{obj}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Conversational Explanation */}
                    <div className="lesson-body-section">
                      {generatedLesson.explanation}
                    </div>

                    {/* Worked Example */}
                    {generatedLesson.worked_example && (
                      <div className="lesson-worked-example">
                        <h4>
                          <span>📝</span> Worked Example & Step-by-Step Problem:
                        </h4>
                        <p>{generatedLesson.worked_example}</p>
                      </div>
                    )}

                    {/* Visual Concept Map */}
                    {(generatedLesson.diagram_description || generatedLesson.diagram) && (
                      <div className="concept-map-card">
                        <h4>
                          <span>🗺️</span> Visual Concept Flow:
                        </h4>
                        {generatedLesson.diagram?.nodes && generatedLesson.diagram.nodes.length > 0 ? (
                          <div className="concept-flow-visual">
                            {generatedLesson.diagram.nodes.slice(0, 5).map((node, i) => (
                              <div key={node.id || i} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                <div className="concept-node">
                                  <strong>{node.label}</strong>
                                  {node.detail && <small>{node.detail}</small>}
                                </div>
                                {i < (generatedLesson.diagram?.nodes?.length || 0) - 1 && (
                                  <span className="concept-arrow">→</span>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : null}
                        <p style={{ margin: '8px 0 0', fontSize: '13px', color: '#701A75', lineHeight: 1.6 }}>
                          {generatedLesson.diagram_description}
                        </p>
                      </div>
                    )}

                    {/* Key Points Summary */}
                    {generatedLesson.key_points && generatedLesson.key_points.length > 0 && (
                      <div className="key-points-card">
                        <h4>
                          <span>📌</span> Key Revision Takeaways:
                        </h4>
                        <ul>
                          {generatedLesson.key_points.map((pt, i) => (
                            <li key={i}>{pt}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Concept Check / Quiz (Screenshot 5 Reference) */}
                    {generatedLesson.quiz && generatedLesson.quiz.length > 0 && (
                      <div className="quiz-section-card">
                        <div className="quiz-header-badge-row">
                          <span className="quiz-badge">⚡ Concept Check</span>
                          <span className="pyq-badge">PYQ / CBSE</span>
                        </div>

                        {generatedLesson.quiz.map((q, qIndex) => {
                          const chosen = quizAnswers[qIndex];
                          const isCorrect = chosen === q.answer;
                          return (
                            <div key={qIndex} className="quiz-question-box">
                              <div className="quiz-question-title">
                                {qIndex + 1}. {q.question}
                              </div>

                              <div className="quiz-options-grid">
                                {(q.options || ['Option A', 'Option B', 'Option C', 'Option D']).map(
                                  (option, optIdx) => {
                                    const letters = ['A', 'B', 'C', 'D'];
                                    const letter = letters[optIdx] || `${optIdx + 1}`;
                                    const isSelected = chosen === option;
                                    let optionClass = '';
                                    if (isSelected) {
                                      optionClass = option === q.answer ? 'correct' : 'wrong';
                                    } else if (chosen && option === q.answer) {
                                      optionClass = 'correct';
                                    }

                                    return (
                                      <button
                                        key={option}
                                        className={`quiz-option-btn ${isSelected ? 'selected' : ''} ${optionClass}`}
                                        onClick={() =>
                                          setQuizAnswers((prev) => ({ ...prev, [qIndex]: option }))
                                        }
                                      >
                                        <span className="option-letter">{letter}</span>
                                        <span>{option}</span>
                                      </button>
                                    );
                                  }
                                )}
                              </div>

                              {chosen && (
                                <div
                                  className={`quiz-explanation-feedback ${isCorrect ? 'success' : 'info'}`}
                                >
                                  <strong>{isCorrect ? '✓ Correct Answer!' : 'Review Solution:'}</strong>{' '}
                                  {q.explanation || `The right option is: ${q.answer}`}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Action Buttons: Mark Complete, Download Notes & Report Feedback */}
                    <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '16px' }}>
                      <button className="resume-btn" onClick={markLessonComplete}>
                        <span>✓ Mark Lesson Complete</span>
                      </button>
                      <button
                        className="section-link-btn"
                        style={{ border: '1px solid var(--card-border)', background: '#FFFFFF', padding: '10px 18px' }}
                        onClick={downloadLessonNotes}
                      >
                        <span>📥 Download Notes (.md)</span>
                      </button>
                      <button
                        className="section-link-btn"
                        style={{ border: '1px solid var(--card-border)', background: '#FFFFFF', padding: '10px 18px' }}
                        onClick={() => openDoubtModal(`Explain ${selectedTopic} in simple terms`)}
                      >
                        <span>✨ Explain With AI</span>
                      </button>
                      <button
                        className="section-link-btn"
                        style={{ border: '1px solid #FCA5A5', background: '#FEF2F2', color: '#B91C1C', padding: '10px 18px' }}
                        onClick={() => setContentReportOpen(true)}
                        title="Report typo, syllabus discrepancy or question error"
                      >
                        <span>🚩 Report Typo / Question</span>
                      </button>
                    </div>

                    {/* Personal Notes Scratchpad */}
                    <div className="scratchpad-card">
                      <div className="scratchpad-head">
                        <h4>
                          <span>✍️</span> My Personal Study Notes for this Topic
                        </h4>
                        <button
                          className={`bookmark-toggle-btn ${isCurrentTopicBookmarked ? 'saved' : ''}`}
                          onClick={toggleBookmark}
                        >
                          <span>{isCurrentTopicBookmarked ? '★ Bookmarked' : '☆ Bookmark Topic'}</span>
                        </button>
                      </div>
                      <textarea
                        className="scratchpad-textarea"
                        value={personalNoteText}
                        onChange={(e) => setPersonalNoteText(e.target.value)}
                        placeholder="Type personal takeaways, formulas, doubts to ask your teacher, or revision points here…"
                      />
                      <div className="scratchpad-actions">
                        <span style={{ fontSize: '12px', color: personalNoteFeedback ? 'var(--emerald-accent)' : 'var(--text-muted)', fontWeight: 600 }}>
                          {personalNoteFeedback || 'Personal notes are saved securely in your student account.'}
                        </span>
                        <button className="resume-btn" style={{ padding: '8px 18px', fontSize: '13px' }} onClick={savePersonalNote}>
                          <span>Save Notes</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Official Board Exam Sample Test Paper with AI Examiner Grading */}
                <div style={{ marginTop: '32px' }}>
                  <SampleTestPaper
                    grade={selectedGrade}
                    board={selectedBoard}
                    subject={selectedSubject}
                    chapter={selectedChapter}
                    topic={selectedTopic}
                    apiHeaders={apiHeaders}
                  />
                </div>

                {/* Floating Bottom Action Dock (Reference Screenshots 4 & 5) */}
                <div className="lesson-floating-dock">
                  <button
                    className={`dock-btn ${activeSpeechPlaying ? 'active' : ''}`}
                    onClick={() => {
                      if (generatedLesson) {
                        speakText(generatedLesson.explanation);
                      } else {
                        speakText(`Welcome to ${selectedTopic} for Class ${selectedGrade}`);
                      }
                    }}
                    title="Read Aloud Narration"
                  >
                    <span>{activeSpeechPlaying ? '⏸️' : '🔊'}</span>
                    <span>{activeSpeechPlaying ? 'Pause Voice' : 'Listen'}</span>
                  </button>

                  <button
                    className="dock-btn ask-doubt-pill"
                    onClick={() => openDoubtModal(`Doubt on topic: ${selectedTopic}`)}
                  >
                    <span>💬</span>
                    <span>Ask AI Doubt</span>
                  </button>

                  <button
                    className="dock-btn"
                    onClick={markLessonComplete}
                    title="Mark Done"
                  >
                    <span>✓</span>
                    <span>Done</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: DEDICATED AI TUTOR CHAT (Screenshot 6: "Every Doubt Deserves an Answer") */}
          {view === 'tutor' && (
            <div className="view-container">
              <div className="tutor-interface-wrap">
                {/* Main Chat Box */}
                <div className="tutor-chat-card">
                  {/* Head Bar */}
                  <div className="tutor-card-head">
                    <div className="tutor-avatar-group">
                      <div className="tutor-avatar-circle">🤖</div>
                      <div className="tutor-head-text">
                        <strong>Tupan AI 1-1 Tutor</strong>
                        <small>
                          <span className="tutor-online-dot" /> Online · Always ready to explain
                        </small>
                      </div>
                    </div>
                    <button
                      className="new-chat-btn"
                      onClick={() => {
                        setMessages([
                          {
                            role: 'assistant',
                            content: `Hello! Let's explore Class ${tutorGrade} ${tutorSubject}. What doubt can I solve for you?`,
                            time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
                          },
                        ]);
                        setTutorNotice('');
                      }}
                    >
                      ↻ New Chat
                    </button>
                  </div>

                  {/* Context Selector */}
                  <div className="tutor-context-filter-row">
                    <span className="tutor-context-label">Syllabus Level:</span>
                    <select
                      className="tutor-select-filter"
                      value={tutorGrade}
                      onChange={(e) => setTutorGrade(Number(e.target.value))}
                    >
                      {GRADES.map((g) => (
                        <option key={g} value={g}>
                          Class {g}th
                        </option>
                      ))}
                    </select>

                    <select
                      className="tutor-select-filter"
                      value={tutorSubject}
                      onChange={(e) => setTutorSubject(e.target.value)}
                    >
                      {['Science', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'English', 'Social Science'].map(
                        (s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  {/* Message Thread */}
                  <div className="tutor-chat-history">
                    {messages.length === 0 ? (
                      <div className="tutor-empty-view">
                        <div className="tutor-empty-icon">✨</div>
                        <h3>What are we learning today?</h3>
                        <p>Ask a doubt, solve an equation, or explore any concept with your AI teacher.</p>
                        <div className="tutor-suggestions-grid">
                          {[
                            'Explain Newton\'s Third Law with practical examples',
                            'How does refraction of light work in lenses?',
                            'Solve a quadratic equation step by step',
                            'Give me a 5-step revision plan for my test',
                          ].map((prompt) => (
                            <div
                              key={prompt}
                              className="tutor-suggestion-card"
                              onClick={() => askTutor(prompt)}
                            >
                              <span>{prompt}</span>
                              <span className="tutor-suggestion-arrow">→</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      messages.map((m, idx) => (
                        <div key={idx} className={`chat-bubble-row ${m.role}`}>
                          <div className="chat-bubble-content">{m.content}</div>
                          <div className="chat-bubble-actions">
                            <span className="chat-bubble-timestamp">{m.time || 'Now'}</span>
                            {m.role === 'assistant' && (
                              <button
                                className="chat-bubble-voice-btn"
                                onClick={() => speakText(m.content)}
                              >
                                🔊 Read aloud
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}

                    {tutorBusy && (
                      <div className="chat-bubble-row assistant">
                        <div className="typing-indicator-row">
                          <div className="typing-dot" />
                          <div className="typing-dot" />
                          <div className="typing-dot" />
                        </div>
                        <span className="chat-bubble-timestamp">Tupan is thinking…</span>
                      </div>
                    )}
                    <div ref={endRef} />
                  </div>

                  {/* Notice Alert */}
                  {tutorNotice && (
                    <div style={{ padding: '6px 20px', background: 'var(--purple-light)', color: 'var(--purple-primary)', fontSize: '12px' }}>
                      {tutorNotice}
                    </div>
                  )}

                  {/* Composer */}
                  <div className="tutor-composer-wrap">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        askTutor();
                      }}
                    >
                      <div className="tutor-input-box">
                        <textarea
                          className="tutor-textarea"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              askTutor();
                            }
                          }}
                          placeholder="Type your doubt here… (e.g. Why is the sky blue?)"
                          rows={1}
                        />
                        <div className="tutor-composer-actions">
                          <button
                            type="button"
                            className={`voice-mic-btn ${isListening ? 'listening' : ''}`}
                            onClick={startVoiceRecognition}
                            title="Voice Input"
                          >
                            🎙️
                          </button>
                          <button
                            type="submit"
                            className="tutor-send-btn"
                            disabled={tutorBusy || !draft.trim()}
                          >
                            ↑
                          </button>
                        </div>
                      </div>
                    </form>
                    <p className="tutor-disclaimer">
                      Tupan Zero AI provides step-by-step guidance. Cross-check answers with your official textbook.
                    </p>
                  </div>
                </div>

                {/* Right Quick Info Side Column */}
                <div className="tutor-side-info-column">
                  <div className="tutor-tip-card">
                    <h4>💡 Quick Starters</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {[
                        'Explain photosynthesis with diagrams',
                        'What is the mirror formula?',
                        'How does Ohm\'s law work?',
                        'Balance this reaction: H2 + O2 -> H2O',
                      ].map((item) => (
                        <button
                          key={item}
                          className="section-link-btn"
                          style={{ textAlign: 'left', padding: '6px 0', borderBottom: '1px solid var(--line-divider)' }}
                          onClick={() => askTutor(item)}
                        >
                          <span>{item}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="tutor-tip-card">
                    <h4>🎯 Study Pro-tip</h4>
                    <p>
                      Try asking: <em>"Can you break this into 3 simple steps?"</em> or{' '}
                      <em>"Give me one practice question to test my understanding."</em>
                    </p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* VIEW: STUDENT PROGRESS & ANALYTICS */}
          {view === 'progress' && (
            <div className="view-container">
              <div className="dashboard-greeting">
                <div className="greeting-text">
                  <h2>Your Learning Journey</h2>
                  <p>Track your chapters, review completed topics, and maintain your study streak.</p>
                </div>
              </div>

              {/* Progress Hero */}
              <div
                className="subject-banner-hero"
                style={{
                  background: 'linear-gradient(135deg, #F5F1FF 0%, #FFFFFF 100%)',
                  border: '1.5px solid var(--purple-light-border)',
                }}
              >
                <div className="subject-banner-left">
                  <div className="mascot-icon" style={{ width: 64, height: 64 }}>
                    <img src="/logo.png" alt="Tupan Zero" className="mascot-logo-img" />
                  </div>
                  <div>
                    <h3 style={{ margin: '0 0 6px', fontSize: '20px', color: 'var(--text-heading)' }}>
                      {progressStats.completed > 0 ? `${progressStats.completed} Lesson${progressStats.completed > 1 ? 's' : ''} Completed` : 'Ready to Start Your Learning Goals'}
                    </h3>
                    <p style={{ margin: 0, fontSize: '13px', color: 'var(--text-muted)' }}>
                      {progressStats.completed > 0
                        ? `Your progress is synced with your account for Class ${selectedGrade}th · ${selectedBoard}.`
                        : 'Explore your curriculum chapters to begin tracking completed lectures.'}
                    </p>
                  </div>
                </div>
                <button className="resume-btn" onClick={() => setView('courses')}>
                  Browse Syllabus →
                </button>
              </div>

              {/* Detailed Metrics */}
              <div className="stats-summary-row">
                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#ECFDF5', color: '#059669' }}>
                    🏆
                  </div>
                  <div className="stat-box-info">
                    <small>Completed Lessons</small>
                    <strong>{progressStats.completed}</strong>
                  </div>
                </div>

                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#EEF2FF', color: '#4F46E5' }}>
                    📚
                  </div>
                  <div className="stat-box-info">
                    <small>Enrolled Subjects</small>
                    <strong>{currentSubjects.length}</strong>
                  </div>
                </div>

                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#FEF3C7', color: '#D97706' }}>
                    ⭐
                  </div>
                  <div className="stat-box-info">
                    <small>Bookmarked Topics</small>
                    <strong>{bookmarks.length}</strong>
                  </div>
                </div>

                <div className="summary-stat-box">
                  <div className="stat-box-icon" style={{ background: '#FDF2F8', color: '#DB2777' }}>
                    ✍️
                  </div>
                  <div className="stat-box-info">
                    <small>Personal Notes</small>
                    <strong>{Object.keys(personalNotes).length}</strong>
                  </div>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* MODAL: IN-LESSON ASK AI DOUBT SHEET (Screenshot 6 Exact Flow) */}
      {doubtModalOpen && (
        <div className="doubt-modal-backdrop" onClick={() => setDoubtModalOpen(false)}>
          <div className="doubt-modal-sheet" onClick={(e) => e.stopPropagation()}>
            <div className="doubt-sheet-head">
              <h3>
                <span>✨</span>
                <span>Ask AI Doubt · {selectedTopic}</span>
              </h3>
              <button className="doubt-sheet-close" onClick={() => setDoubtModalOpen(false)}>
                ✕
              </button>
            </div>

            <div className="tutor-chat-history" style={{ maxHeight: '420px', minHeight: '320px' }}>
              {messages.map((m, idx) => (
                <div key={idx} className={`chat-bubble-row ${m.role}`}>
                  <div className="chat-bubble-content">{m.content}</div>
                  <div className="chat-bubble-actions">
                    <span className="chat-bubble-timestamp">{m.time || 'Now'}</span>
                    {m.role === 'assistant' && (
                      <button
                        className="chat-bubble-voice-btn"
                        onClick={() => speakText(m.content)}
                      >
                        🔊 Read aloud
                      </button>
                    )}
                  </div>
                </div>
              ))}
              {tutorBusy && (
                <div className="chat-bubble-row assistant">
                  <div className="typing-indicator-row">
                    <div className="typing-dot" />
                    <div className="typing-dot" />
                    <div className="typing-dot" />
                  </div>
                </div>
              )}
              <div ref={doubtEndRef} />
            </div>

            <div className="tutor-composer-wrap">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  askTutor();
                }}
              >
                <div className="tutor-input-box">
                  <textarea
                    className="tutor-textarea"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder="Type your question about this topic…"
                    rows={1}
                  />
                  <div className="tutor-composer-actions">
                    <button
                      type="button"
                      className={`voice-mic-btn ${isListening ? 'listening' : ''}`}
                      onClick={startVoiceRecognition}
                    >
                      🎙️
                    </button>
                    <button
                      type="submit"
                      className="tutor-send-btn"
                      disabled={tutorBusy || !draft.trim()}
                    >
                      ↑
                    </button>
                  </div>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* GLOBAL COURSE SEARCH MODAL */}
      {searchModalOpen && (
        <div className="search-modal-overlay" onClick={() => setSearchModalOpen(false)}>
          <div className="search-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="search-modal-header">
              <span style={{ fontSize: '18px' }}>🔍</span>
              <input
                className="search-modal-input"
                autoFocus
                placeholder="Search subjects, chapters, topics, formulas (e.g. Newton, Ohm, Quadratic)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <button
                className="auth-modal-close-btn"
                style={{ position: 'static' }}
                onClick={() => setSearchModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <div className="search-results-list">
              {searchQuery.trim().length < 2 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-soft)', fontSize: '13px' }}>
                  Type at least 2 characters to search across all Classes (8–12), Streams, Chapters, and Notes.
                </div>
              ) : searchResults.length === 0 ? (
                <div style={{ padding: '28px', textAlign: 'center', color: 'var(--text-soft)', fontSize: '13px' }}>
                  No matching results found for "{searchQuery}". Try a different keyword or formula name.
                </div>
              ) : (
                searchResults.map((item, idx) => (
                  <button
                    key={idx}
                    className="search-result-item"
                    onClick={() => handleSelectSearchResult(item)}
                  >
                    <div>
                      <div className="search-result-title">{item.title}</div>
                      <div className="search-result-sub">{item.subtitle}</div>
                    </div>
                    <span className={`search-type-badge ${item.type}`}>
                      {item.type}
                    </span>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Self-Registration, Multi-Board & School Rollout Auth Modal */}
      <SchoolAuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        initialMode={authMode}
        onSuccess={(user) => {
          setStudent(user);
          setAuthOpen(false);
        }}
      />

      {/* Account Settings, Board Switching & Safe Deletion Modal */}
      <AccountSettingsModal
        isOpen={accountSettingsOpen}
        onClose={() => setAccountSettingsOpen(false)}
        student={student}
        currentBoard={selectedBoard}
        currentGrade={selectedGrade}
        currentStream={selectedStream}
        currentLanguage={userProfile?.preferred_language || 'English'}
        onProfileUpdated={(updated) => {
          if (updated.board) setSelectedBoard(updated.board);
          if (updated.grade) setSelectedGrade(updated.grade);
          if (updated.stream) setSelectedStream(updated.stream);
          setUserProfile((prev) => ({ ...prev, ...updated }));
        }}
        onAccountDeleted={() => {
          signOut();
          setAccountSettingsOpen(false);
        }}
        apiHeaders={apiHeaders}
      />

      {/* Student Content Feedback & Error Reporting Modal */}
      <ContentReportModal
        isOpen={contentReportOpen}
        onClose={() => setContentReportOpen(false)}
        topic={selectedTopic}
        subject={selectedSubject}
        chapter={selectedChapter}
        grade={selectedGrade}
        board={selectedBoard}
        apiHeaders={apiHeaders}
      />

      {/* Create Custom AI Lecture Modal ("Own Lectures") */}
      <CreateCustomLectureModal
        isOpen={createLectureModalOpen}
        onClose={() => setCreateLectureModalOpen(false)}
        defaultGrade={selectedGrade}
        defaultBoard={selectedBoard}
        apiHeaders={apiHeaders}
        onCreated={handleOwnLectureCreated}
      />
    </div>
  );
}
