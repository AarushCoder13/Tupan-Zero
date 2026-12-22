import { useEffect, useMemo, useState, useRef } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  SafeAreaView,
  Modal,
} from 'react-native';
import * as Speech from 'expo-speech';
import { supabase } from '../lib/supabase';
import { MAHARASHTRA_MOBILE_CATALOG, type BoardName } from '../lib/maharashtra-catalog';
import { COMPUTER_MOBILE_SUBJECT, COMPUTER_MOBILE_TOPICS } from '../lib/computer-curriculum';

type Message = { role: 'user' | 'assistant'; content: string; time?: string };
type Lesson = {
  title: string;
  explanation: string;
  worked_example?: string;
  diagram_description?: string;
  key_points?: string[];
  quiz?: { question: string; options?: string[]; answer: string; explanation?: string }[];
};

const PURPLE_PRIMARY = '#5B3EE8';
const PURPLE_GRADIENT_START = '#6C5CE7';
const PURPLE_LIGHT = '#F3F0FF';
const PURPLE_BORDER = '#E0D9FF';
const BG_COLOR = '#F8F9FE';
const CARD_BG = '#FFFFFF';
const TEXT_MAIN = '#181A2A';
const TEXT_MUTED = '#626A84';
const TEXT_SOFT = '#94A3B8';
const BORDER_COLOR = '#E8EBF8';
const EMERALD = '#10B981';

const apiBase = process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:3000';

type StreamName = 'Science' | 'Commerce' | 'Arts';

type SubjectItem = {
  subject: string;
  stream?: StreamName;
  icon: string;
  accent: string;
  bgLight: string;
  chapters: string[];
};

const CATALOG: Record<string, SubjectItem[]> = {
  '8': [
    { subject: 'Science', icon: '⚛️', accent: '#6C5CE7', bgLight: '#F3F0FF', chapters: ['Crop Production', 'Microorganisms', 'Coal and Petroleum', 'Combustion and Flame', 'Cell Structure and Functions', 'Force and Pressure', 'Sound', 'Light'] },
    { subject: 'Mathematics', icon: '📐', accent: '#4F46E5', bgLight: '#EEF2FF', chapters: ['Rational Numbers', 'Linear Equations in One Variable', 'Understanding Quadrilaterals', 'Data Handling', 'Squares and Square Roots', 'Comparing Quantities', 'Mensuration'] },
    { subject: 'English', icon: '📖', accent: '#059669', bgLight: '#ECFDF5', chapters: ['The Best Christmas Present', 'The Tsunami', 'Glimpses of the Past', 'Grammar Essentials', 'Formal Letters'] },
    { subject: 'Social Science', icon: '🌍', accent: '#D97706', bgLight: '#FFFBEB', chapters: ['Resources', 'The Indian Constitution', 'Understanding Secularism', 'Agriculture', 'Industries', 'Human Resources'] },
  ],
  '9': [
    { subject: 'Science', icon: '⚛️', accent: '#6C5CE7', bgLight: '#F3F0FF', chapters: ['Matter in Our Surroundings', 'Is Matter Around Us Pure', 'Atoms and Molecules', 'The Fundamental Unit of Life', 'Tissues', 'Motion', 'Force and Laws of Motion', 'Gravitation', 'Work and Energy'] },
    { subject: 'Mathematics', icon: '📐', accent: '#4F46E5', bgLight: '#EEF2FF', chapters: ['Number Systems', 'Polynomials', 'Coordinate Geometry', 'Linear Equations in Two Variables', 'Lines and Angles', 'Triangles', 'Quadrilaterals', 'Circles', 'Surface Areas and Volumes'] },
    { subject: 'English', icon: '📖', accent: '#059669', bgLight: '#ECFDF5', chapters: ['The Fun They Had', 'The Sound of Music', 'A Truly Beautiful Mind', 'Grammar Synthesis', 'Descriptive Paragraphs'] },
    { subject: 'Social Science', icon: '🌍', accent: '#D97706', bgLight: '#FFFBEB', chapters: ['The French Revolution', 'Socialism in Europe', 'India: Size and Location', 'Physical Features of India', 'What is Democracy?', 'Economics: Village Palampur'] },
  ],
  '10': [
    { subject: 'Science', icon: '⚛️', accent: '#6C5CE7', bgLight: '#F3F0FF', chapters: ['Chemical Reactions and Equations', 'Acids, Bases and Salts', 'Metals and Non-Metals', 'Carbon and its Compounds', 'Life Processes', 'Control and Coordination', 'Light: Reflection and Refraction', 'The Human Eye', 'Electricity', 'Magnetic Effects of Current'] },
    { subject: 'Mathematics', icon: '📐', accent: '#4F46E5', bgLight: '#EEF2FF', chapters: ['Real Numbers', 'Polynomials', 'Pair of Linear Equations', 'Quadratic Equations', 'Arithmetic Progressions', 'Triangles', 'Coordinate Geometry', 'Introduction to Trigonometry', 'Applications of Trigonometry', 'Circles', 'Surface Areas and Volumes', 'Statistics', 'Probability'] },
    { subject: 'English', icon: '📖', accent: '#059669', bgLight: '#ECFDF5', chapters: ['A Letter to God', 'Nelson Mandela: Long Walk to Freedom', 'Two Stories about Flying', 'From the Diary of Anne Frank', 'Analytical Paragraphs', 'Formal Letter Writing'] },
    { subject: 'Social Science', icon: '🌍', accent: '#D97706', bgLight: '#FFFBEB', chapters: ['The Rise of Nationalism in Europe', 'Nationalism in India', 'Resources and Development', 'Forest and Wildlife', 'Water Resources', 'Agriculture', 'Power Sharing', 'Federalism', 'Money and Credit', 'Globalisation'] },
  ],
  '11': [
    // Science Stream
    { subject: 'Physics', stream: 'Science', icon: '⚛️', accent: '#6C5CE7', bgLight: '#F3F0FF', chapters: ['Units and Measurements', 'Motion in a Straight Line', 'Motion in a Plane', 'Laws of Motion', 'Work, Energy and Power', 'Gravitation', 'Mechanical Properties of Solids', 'Thermodynamics'] },
    { subject: 'Chemistry', stream: 'Science', icon: '🧪', accent: '#EC4899', bgLight: '#FDF2F8', chapters: ['Some Basic Concepts of Chemistry', 'Structure of Atom', 'Classification of Elements', 'Chemical Bonding and Molecular Structure', 'Thermodynamics', 'Equilibrium', 'Organic Chemistry Basics'] },
    { subject: 'Mathematics', stream: 'Science', icon: '📐', accent: '#4F46E5', bgLight: '#EEF2FF', chapters: ['Sets', 'Relations and Functions', 'Trigonometric Functions', 'Complex Numbers and Quadratic Equations', 'Linear Inequalities', 'Permutations and Combinations', 'Binomial Theorem', 'Limits and Derivatives'] },
    { subject: 'Biology', stream: 'Science', icon: '🧬', accent: '#10B981', bgLight: '#ECFDF5', chapters: ['The Living World', 'Biological Classification', 'Plant Kingdom', 'Animal Kingdom', 'Cell: The Unit of Life', 'Biomolecules', 'Photosynthesis in Higher Plants', 'Human Respiration'] },
    // Commerce Stream
    { subject: 'Accountancy', stream: 'Commerce', icon: '📊', accent: '#0D9488', bgLight: '#F0FDFA', chapters: ['Introduction to Accounting', 'Theory Base of Accounting', 'Recording of Transactions - I', 'Recording of Transactions - II', 'Bank Reconciliation Statement', 'Trial Balance', 'Financial Statements of Sole Proprietorship'] },
    { subject: 'Business Studies', stream: 'Commerce', icon: '💼', accent: '#F59E0B', bgLight: '#FFFBEB', chapters: ['Business, Trade and Commerce', 'Forms of Business Organisations', 'Private, Public and Global Enterprises', 'Business Services', 'Emerging Modes of Business', 'Social Responsibilities of Business'] },
    { subject: 'Economics', stream: 'Commerce', icon: '📈', accent: '#6366F1', bgLight: '#EEF2FF', chapters: ['Introduction to Microeconomics', 'Consumer Equilibrium and Demand', 'Producer Behaviour and Supply', 'Forms of Market and Price Determination', 'Statistics: Collection and Organisation of Data', 'Measures of Central Tendency'] },
    // Arts Stream
    { subject: 'History', stream: 'Arts', icon: '🏛️', accent: '#D97706', bgLight: '#FFFBEB', chapters: ['Writing and City Life', 'An Empire Across Three Continents', 'Nomadic Empires', 'The Three Orders', 'Changing Cultural Traditions', 'Displacing Indigenous Peoples', 'Paths to Modernisation'] },
    { subject: 'Political Science', stream: 'Arts', icon: '⚖️', accent: '#8B5CF6', bgLight: '#F5F3FF', chapters: ['Constitution: Why and How?', 'Rights in the Indian Constitution', 'Election and Representation', 'Executive', 'Legislature', 'Judiciary', 'Federalism', 'Local Governments'] },
    { subject: 'Psychology', stream: 'Arts', icon: '🧠', accent: '#EC4899', bgLight: '#FDF2F8', chapters: ['What is Psychology?', 'Methods of Enquiry in Psychology', 'The Bases of Human Behaviour', 'Human Development', 'Sensory, Attentional and Perceptual Processes', 'Learning', 'Human Memory'] },
  ],
  '12': [
    // Science Stream
    { subject: 'Physics', stream: 'Science', icon: '⚛️', accent: '#6C5CE7', bgLight: '#F3F0FF', chapters: ['Electric Charges and Fields', 'Electrostatic Potential and Capacitance', 'Current Electricity', 'Moving Charges and Magnetism', 'Magnetism and Matter', 'Electromagnetic Induction', 'Alternating Current', 'Ray Optics and Optical Instruments', 'Wave Optics', 'Dual Nature of Radiation and Matter', 'Semiconductor Electronics'] },
    { subject: 'Chemistry', stream: 'Science', icon: '🧪', accent: '#EC4899', bgLight: '#FDF2F8', chapters: ['Solutions', 'Electrochemistry', 'Chemical Kinetics', 'The d- and f-Block Elements', 'Coordination Compounds', 'Haloalkanes and Haloarenes', 'Alcohols, Phenols and Ethers', 'Aldehydes, Ketones and Carboxylic Acids', 'Amines', 'Biomolecules'] },
    { subject: 'Mathematics', stream: 'Science', icon: '📐', accent: '#4F46E5', bgLight: '#EEF2FF', chapters: ['Relations and Functions', 'Inverse Trigonometric Functions', 'Matrices', 'Determinants', 'Continuity and Differentiability', 'Application of Derivatives', 'Integrals', 'Application of Integrals', 'Differential Equations', 'Vector Algebra', 'Three Dimensional Geometry', 'Probability'] },
    { subject: 'Biology', stream: 'Science', icon: '🧬', accent: '#10B981', bgLight: '#ECFDF5', chapters: ['Sexual Reproduction in Flowering Plants', 'Human Reproduction', 'Reproductive Health', 'Principles of Inheritance and Variation', 'Molecular Basis of Inheritance', 'Evolution', 'Human Health and Disease', 'Microbes in Human Welfare', 'Biotechnology: Principles and Processes', 'Organisms and Populations', 'Ecosystem'] },
    // Commerce Stream
    { subject: 'Accountancy', stream: 'Commerce', icon: '📊', accent: '#0D9488', bgLight: '#F0FDFA', chapters: ['Accounting for Partnership: Basic Concepts', 'Reconstitution of a Partnership Firm - Admission', 'Reconstitution - Retirement/Death of a Partner', 'Dissolution of Partnership Firm', 'Accounting for Share Capital', 'Issue and Redemption of Debentures', 'Financial Statements Analysis', 'Cash Flow Statement'] },
    { subject: 'Business Studies', stream: 'Commerce', icon: '💼', accent: '#F59E0B', bgLight: '#FFFBEB', chapters: ['Nature and Significance of Management', 'Principles of Management', 'Business Environment', 'Planning', 'Organising', 'Staffing', 'Directing', 'Controlling', 'Financial Management', 'Marketing Management', 'Consumer Protection'] },
    { subject: 'Economics', stream: 'Commerce', icon: '📈', accent: '#6366F1', bgLight: '#EEF2FF', chapters: ['National Income Accounting', 'Money and Banking', 'Determination of Income and Employment', 'Government Budget and the Economy', 'Open Economy Macroeconomics', 'Indian Economy on the Eve of Independence', 'Rural Development', 'Employment: Growth and Informalisation'] },
    // Arts Stream
    { subject: 'History', stream: 'Arts', icon: '🏛️', accent: '#D97706', bgLight: '#FFFBEB', chapters: ['Bricks, Beads and Bones (Harappan Civilisation)', 'Kings, Farmers and Towns (Early States)', 'Kinship, Caste and Class', 'Thinkers, Beliefs and Buildings', 'Through the Eyes of Travellers', 'Bhakti-Sufi Traditions', 'An Imperial Capital: Vijayanagara', 'Peasants, Zamindars and the State', 'Colonialism and the Countryside', 'Mahatma Gandhi and the Nationalist Movement', 'Framing the Constitution'] },
    { subject: 'Political Science', stream: 'Arts', icon: '⚖️', accent: '#8B5CF6', bgLight: '#F5F3FF', chapters: ['The End of Bipolarity', 'Contemporary Centres of Power', 'Contemporary South Asia', 'International Organisations', 'Security in the Contemporary World', 'Environment and Natural Resources', 'Globalisation', 'Challenges of Nation-Building', 'Era of One-Party Dominance', 'Politics of Planned Development', 'Crisis of the Democratic Order'] },
    { subject: 'Geography', stream: 'Arts', icon: '🗺️', accent: '#059669', bgLight: '#ECFDF5', chapters: ['Human Geography: Nature and Scope', 'The World Population Distribution, Density and Growth', 'Human Development', 'Primary Activities', 'Secondary Activities', 'Tertiary and Quaternary Activities', 'Transport and Communication', 'International Trade'] },
  ],
};

Object.values(CATALOG).forEach((list) => list.push(COMPUTER_MOBILE_SUBJECT));
Object.values(MAHARASHTRA_MOBILE_CATALOG).forEach((list) => {
  if (!list.some((s) => s.subject === COMPUTER_MOBILE_SUBJECT.subject)) {
    list.push(COMPUTER_MOBILE_SUBJECT);
  }
});

const CHAPTER_TOPICS_MOBILE: Record<string, string[]> = {
  ...COMPUTER_MOBILE_TOPICS,
  'Motion': ['Distance & Displacement', 'Speed & Velocity', 'Acceleration', 'Equations of Motion'],
  'Motion in a Straight Line': ['Position & Displacement', 'Average vs Instantaneous Velocity', 'Acceleration Equations', 'Relative Velocity'],
  'Laws of Motion': ['Newton\'s First Law & Inertia', 'Second Law & Momentum', 'Third Law (Action-Reaction)', 'Friction & Circular Motion'],
  'Electricity': ['Electric Current & Charge', 'Ohm\'s Law & Resistance', 'Series & Parallel Circuits', 'Joule\'s Heating Effect'],
  'Chemical Reactions and Equations': ['Balancing Chemical Equations', 'Combination & Decomposition', 'Displacement Reactions', 'Oxidation & Reduction'],
  'Life Processes': ['Autotrophic Nutrition', 'Human Respiration', 'Circulatory System & Heart', 'Excretion in Humans'],
  'Real Numbers': ['Fundamental Theorem of Arithmetic', 'Irrationality Proofs', 'Decimal Expansions'],
  'Quadratic Equations': ['Standard Form', 'Factorisation Method', 'Quadratic Formula', 'Discriminant & Roots'],
};

function getTopics(ch: string): string[] {
  return CHAPTER_TOPICS_MOBILE[ch] || [
    `Introduction to ${ch}`,
    `Core Concepts & Formulas`,
    `Step-by-Step Worked Problems`,
    `PYQs & Practice Concept Check`,
  ];
}

export default function App() {
  const [tab, setTab] = useState<'home' | 'courses' | 'tutor' | 'lessons' | 'account'>('home');
  const [grade, setGrade] = useState('10');
  const [subject, setSubject] = useState('Science');
  const [chapter, setChapter] = useState('Chemical Reactions and Equations');
  const [topic, setTopic] = useState('Balancing Chemical Equations');
  const [expandedChapter, setExpandedChapter] = useState<string | null>('Chemical Reactions and Equations');

  // AI Tutor State
  const [question, setQuestion] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content: 'Hello! I am your Tupan 1-1 AI Tutor. Ask me any doubt from your syllabus or tap a question below!',
      time: '10:00 AM',
    },
  ]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  // Lesson State
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [lessonBusy, setLessonBusy] = useState(false);
  const [lessonError, setLessonError] = useState('');
  const [cached, setCached] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<number, string>>({});

  // Auth & Student State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [authMode, setAuthMode] = useState<'signin' | 'signup'>('signin');
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authMessage, setAuthMessage] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [board, setBoard] = useState<BoardName>('CBSE');
  const [stream, setStream] = useState<StreamName>('Science');
  const [bookmarks, setBookmarks] = useState<string[]>([]);
  const [personalNotes, setPersonalNotes] = useState<Record<string, string>>({});
  const [personalNoteText, setPersonalNoteText] = useState('');

  // AI Teacher Video State
  const [videoLoaded, setVideoLoaded] = useState(true);
  const [videoBusy, setVideoBusy] = useState(false);
  const [videoPlaying, setVideoPlaying] = useState(false);
  const [videoSceneIdx, setVideoSceneIdx] = useState(0);
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [videoSpeed, setVideoSpeed] = useState(1);

  const currentSubjects = useMemo(() => {
    const activeCatalog = board === 'MSBSHSE' ? MAHARASHTRA_MOBILE_CATALOG : CATALOG;
    const list = activeCatalog[grade] || [];
    if (grade === '11' || grade === '12') {
      return list.filter((s) => !s.stream || s.stream === stream);
    }
    return list;
  }, [grade, stream, board]);

  // Fallback: reset subject if not present in the selected board's curriculum
  useEffect(() => {
    if (currentSubjects.length > 0) {
      const exists = currentSubjects.some((s) => s.subject === subject);
      if (!exists) {
        const first = currentSubjects[0];
        setSubject(first.subject);
        if (first.chapters.length > 0) {
          setChapter(first.chapters[0]);
          setExpandedChapter(first.chapters[0]);
          const tops = getTopics(first.chapters[0]);
          if (tops.length > 0) setTopic(tops[0]);
        }
      }
    }
  }, [currentSubjects, subject]);

  const currentSubjectObj = useMemo(
    () => currentSubjects.find((s) => s.subject === subject) || currentSubjects[0],
    [currentSubjects, subject]
  );

  const currentTopics = useMemo(() => getTopics(chapter), [chapter]);
  const topicIdx = currentTopics.indexOf(topic);
  const hasPrevTopic = topicIdx > 0;
  const hasNextTopic = topicIdx >= 0 && topicIdx < currentTopics.length - 1;

  function prevTopic() {
    if (hasPrevTopic) loadLesson(chapter, currentTopics[topicIdx - 1]);
  }

  function nextTopic() {
    if (hasNextTopic) loadLesson(chapter, currentTopics[topicIdx + 1]);
  }

  const isBookmarked = bookmarks.includes(`${grade}-${subject}-${chapter}-${topic}`);

  function toggleBookmark() {
    const key = `${grade}-${subject}-${chapter}-${topic}`;
    if (isBookmarked) {
      setBookmarks((b) => b.filter((x) => x !== key));
    } else {
      setBookmarks((b) => [...b, key]);
    }
  }

  function savePersonalNote() {
    const key = `${grade}-${subject}-${chapter}-${topic}`;
    setPersonalNotes((prev) => ({ ...prev, [key]: personalNoteText }));
  }

  const mobileScenes = useMemo(() => [
    {
      title: 'Teacher Introduction',
      type: 'intro',
      narration: `Hello students! I am Professor Tupan, your Tupan Zero AI Master Teacher. Today we are mastering Class ${grade} ${subject} — "${topic}". Let us break down every concept step-by-step!`,
      points: [`Class ${grade} ${subject}`, `Chapter: ${chapter}`, 'CBSE/NCERT Syllabus Focus'],
      formula: '',
    },
    {
      title: 'Learning Objectives',
      type: 'objectives',
      narration: `By the end of this lesson, you will master the definitions, derive the core equations, and solve standard board exam questions with 100% confidence.`,
      points: ['1. Core Definitions', '2. Governing Equations', '3. Past Year Board Questions'],
      formula: '',
    },
    {
      title: 'Core Concept & Breakdown',
      type: 'concept',
      narration: `Let us examine how fundamental variables interact in ${topic}. Notice how each principle connects directly to real-world applications.`,
      points: ['Fundamental definition and laws', 'Independent and dependent variables', 'Standard SI units & dimensions'],
      formula: 'Rate = Δ(State) / Δt',
    },
    {
      title: 'Formulas & Derivations',
      type: 'formula',
      narration: `Here are the foundational mathematical relations you need for your exams. Remember each parameter\'s physical meaning and boundary conditions.`,
      points: ['Primary governing equation', 'Initial boundary conditions', 'High-scoring derivation steps'],
      formula: 'Resultant = ∫ f(x) dx',
    },
    {
      title: 'PYQ Concept Check',
      type: 'example',
      narration: `Let us apply what we learned to a standard CBSE examination problem. Carefully identify given values before applying formulas!`,
      points: ['Step 1: Write given values', 'Step 2: Select governing equation', 'Step 3: State answer with SI units'],
      formula: 'Efficiency η = (Output / Input) × 100%',
    },
    {
      title: 'Quick Revision & Summary',
      type: 'summary',
      narration: `Outstanding work! You have successfully mastered ${topic}. Bookmark this lesson for revision and tap "Ask AI Doubt" anytime for instant help!`,
      points: ['✓ Mastered core definitions', '✓ Solved typical board questions', '✓ Ready for chapter practice tests'],
      formula: '',
    },
  ], [grade, subject, chapter, topic]);

  const activeMobileScene = mobileScenes[videoSceneIdx] || mobileScenes[0];

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getUser().then(({ data }) => setUserEmail(data.user?.email || null));
    const { data } = supabase.auth.onAuthStateChange((_event, session) =>
      setUserEmail(session?.user?.email || null)
    );
    return () => data.subscription.unsubscribe();
  }, []);

  async function apiHeaders() {
    const { data } = supabase ? await supabase.auth.getSession() : { data: { session: null } };
    return {
      'Content-Type': 'application/json',
      ...(data.session?.access_token ? { Authorization: `Bearer ${data.session.access_token}` } : {}),
    };
  }

  // Ask AI Tutor
  async function ask(text = question) {
    const clean = text.trim();
    if (!clean || busy) return;
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setQuestion('');
    setError('');
    setMessages((prev) => [...prev, { role: 'user', content: clean, time }]);
    setBusy(true);

    try {
      const endpoint = `${apiBase.replace(/\/$/, '')}/api/tutor`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({
          grade: Number(grade),
          subject,
          question: clean,
          history: messages.map((m) => ({
            role: m.role === 'assistant' ? 'model' : 'user',
            text: m.content,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Tutor request failed.');
      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setMessages((prev) => [...prev, { role: 'assistant', content: data.answer, time: replyTime }]);

      if (supabase) {
        const { data: auth } = await supabase.auth.getUser();
        if (auth.user) {
          await supabase.from('study_sessions').insert({
            user_id: auth.user.id,
            grade: Number(grade),
            subject,
            question_count: 1,
          });
        }
      }
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Could not connect.';
      setError(msg);
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: `I had trouble connecting: ${msg}`, time: 'Now' },
      ]);
    } finally {
      setBusy(false);
    }
  }

  // Generate / Load Lesson
  async function loadLesson(targetCh = chapter, targetTopic = topic) {
    setChapter(targetCh);
    setTopic(targetTopic);
    setTab('lessons');
    setLessonBusy(true);
    setLessonError('');
    setQuizAnswers({});

    try {
      const endpoint = `${apiBase.replace(/\/$/, '')}/api/lessons`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: await apiHeaders(),
        body: JSON.stringify({
          grade: Number(grade),
          board,
          subject,
          chapter: targetCh,
          topic: targetTopic,
          language: 'English',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || data.message || 'Lesson generation failed.');
      setLesson(data.lesson?.lesson || data.lesson);
      setCached(Boolean(data.cached));

      if (supabase) {
        const { data: auth } = await supabase.auth.getUser();
        if (auth.user) {
          await supabase.from('learning_progress').upsert(
            {
              user_id: auth.user.id,
              grade: Number(grade),
              board,
              subject,
              chapter: targetCh,
              topic: targetTopic,
              status: 'started',
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id,grade,subject,chapter,topic' }
          );
        }
      }
    } catch (e) {
      setLessonError(e instanceof Error ? e.message : 'Could not load lesson.');
    } finally {
      setLessonBusy(false);
    }
  }

  // Text-To-Speech
  function handleSpeak(text: string) {
    if (isSpeaking) {
      Speech.stop();
      setIsSpeaking(false);
    } else {
      setIsSpeaking(true);
      Speech.speak(text, {
        language: 'en-IN',
        rate: 0.95,
        onDone: () => setIsSpeaking(false),
        onError: () => setIsSpeaking(false),
      });
    }
  }

  // Auth
  async function authenticate() {
    setAuthBusy(true);
    setAuthMessage('');
    if (!supabase) {
      setAuthMessage('Add Supabase credentials to apps/mobile/.env');
      setAuthBusy(false);
      return;
    }
    try {
      if (authMode === 'signup') {
        const { data, error: err } = await supabase.auth.signUp({
          email,
          password,
          options: { data: { name: name || 'Student', grade: Number(grade) } },
        });
        if (err) throw err;
        setAuthMessage(data.session ? 'Account created and signed in!' : 'Check your email to verify.');
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password });
        if (err) throw err;
        setAuthMessage('Signed in successfully.');
      }
    } catch (e) {
      setAuthMessage(e instanceof Error ? e.message : 'Authentication failed.');
    } finally {
      setAuthBusy(false);
    }
  }

  return (
    <SafeAreaView style={s.safeArea}>
      <KeyboardAvoidingView
        style={s.root}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* TOP APP HEADER (Clean White/Purple Pill from Reference Screenshot 2) */}
        <View style={s.topHeader}>
          <View style={s.headerLeft}>
            <View style={s.mascotEmblem}>
              <View style={s.mascotEyes}>
                <View style={s.eyeDot} />
                <View style={s.eyeDot} />
              </View>
            </View>
            <Pressable style={s.classPillDropdown} onPress={() => setClassModalOpen(true)}>
              <Text style={s.classPillText}>Class {grade}th · {board}</Text>
              <Text style={s.dropdownArrow}>▾</Text>
            </Pressable>
          </View>

          <View style={s.headerRight}>
            <View style={s.streakPill}>
              <Text style={s.streakIcon}>🔥</Text>
              <Text style={s.streakText}>3 Days</Text>
            </View>
            <Pressable style={s.avatarCircle} onPress={() => setTab('account')}>
              <Text style={s.avatarInitial}>{userEmail ? userEmail[0].toUpperCase() : 'S'}</Text>
            </Pressable>
          </View>
        </View>

        {/* SCROLLABLE MAIN CONTENT */}
        <ScrollView contentContainerStyle={s.contentScroll} keyboardShouldPersistTaps="handled">
          {/* TAB 1: HOME / DASHBOARD (Screenshot 2 Reference) */}
          {tab === 'home' && (
            <View style={s.tabContainer}>
              {/* Greeting */}
              <View style={s.greetingCard}>
                <View style={{ flex: 1 }}>
                  <Text style={s.greetingHi}>Hi Learner,</Text>
                  <Text style={s.greetingTitle}>What are we learning today?</Text>
                </View>
                <View style={s.mascotBig}>
                  <View style={s.mascotEyes}>
                    <View style={s.eyeDot} />
                    <View style={s.eyeDot} />
                  </View>
                </View>
              </View>

              {/* Continue Learning Banner (Purple Gradient Waves from Screenshot 2) */}
              <View style={s.continueCard}>
                <View style={s.continueKicker}>
                  <Text style={s.continueKickerText}>CONTINUE LEARNING</Text>
                </View>
                <Text style={s.continueSubject}>{subject}</Text>
                <Text style={s.continueTitle}>{chapter}</Text>
                <Text style={s.continueSubtitle}>Lesson 1 of {getTopics(chapter).length}</Text>

                <View style={s.progressBarTrack}>
                  <View style={[s.progressBarFill, { width: '45%' }]} />
                </View>
                <View style={s.progressRow}>
                  <Text style={s.progressText}>45% Completed</Text>
                  <Pressable
                    style={s.resumePillBtn}
                    onPress={() => loadLesson(chapter, getTopics(chapter)[0])}
                  >
                    <Text style={s.resumePillBtnText}>Resume →</Text>
                  </Pressable>
                </View>
              </View>

              {/* Stream Selector for Class 11 & 12 */}
              {(grade === '11' || grade === '12') && (
                <View style={{ flexDirection: 'row', gap: 8, marginVertical: 8 }}>
                  {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                    <Pressable
                      key={st}
                      style={[
                        { paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EBF8' },
                        stream === st && { backgroundColor: PURPLE_PRIMARY, borderColor: PURPLE_PRIMARY },
                      ]}
                      onPress={() => {
                        setStream(st);
                        const first = (CATALOG[grade] || []).find((s) => s.stream === st);
                        if (first) {
                          setSubject(first.subject);
                          if (first.chapters.length > 0) {
                            setChapter(first.chapters[0]);
                            setExpandedChapter(first.chapters[0]);
                          }
                        }
                      }}
                    >
                      <Text style={[{ fontSize: 13, fontWeight: '700', color: TEXT_MUTED }, stream === st && { color: '#FFFFFF' }]}>
                        {st === 'Science' ? '🧪 ' : st === 'Commerce' ? '💼 ' : '🎨 '}{st}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {/* Subject Cards Grid (Screenshot 2: 2-column cards) */}
              <View style={s.sectionHeader}>
                <Text style={s.sectionHeaderTitle}>Subjects for Class {grade} {grade === '11' || grade === '12' ? `(${stream})` : ''}</Text>
                <Pressable onPress={() => setTab('courses')}>
                  <Text style={s.sectionLink}>View All →</Text>
                </Pressable>
              </View>

              <View style={s.subjectGrid}>
                {currentSubjects.map((sub) => (
                  <Pressable
                    key={sub.subject}
                    style={s.subjectCard}
                    onPress={() => {
                      setSubject(sub.subject);
                      if (sub.chapters.length > 0) {
                        setChapter(sub.chapters[0]);
                        setExpandedChapter(sub.chapters[0]);
                      }
                      setTab('courses');
                    }}
                  >
                    <View style={[s.subjectIconWrap, { backgroundColor: sub.bgLight }]}>
                      <Text style={s.subjectIconText}>{sub.icon}</Text>
                    </View>
                    <Text style={s.subjectCardTitle}>{sub.subject}</Text>
                    <Text style={s.subjectCardCount}>{sub.chapters.length} Chapters</Text>
                    <View style={[s.subjectCardBottomLine, { backgroundColor: sub.accent }]} />
                  </Pressable>
                ))}
              </View>

              {/* Ask Doubt Quick Banner */}
              <Pressable style={s.doubtBanner} onPress={() => setTab('tutor')}>
                <View style={s.doubtBannerIconWrap}>
                  <Text style={s.doubtBannerIcon}>💬</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.doubtBannerTitle}>Stuck on a question?</Text>
                  <Text style={s.doubtBannerSub}>Ask Tupan AI for step-by-step doubt solving</Text>
                </View>
                <Text style={s.doubtBannerArrow}>→</Text>
              </Pressable>
            </View>
          )}

          {/* TAB 2: COURSES & CHAPTERS (Class -> Stream -> Subject -> Chapter -> Topic) */}
          {tab === 'courses' && (
            <View style={s.tabContainer}>
              {/* Stream Selector for Class 11 & 12 */}
              {(grade === '11' || grade === '12') && (
                <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
                  {(['Science', 'Commerce', 'Arts'] as StreamName[]).map((st) => (
                    <Pressable
                      key={st}
                      style={[
                        { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E8EBF8' },
                        stream === st && { backgroundColor: PURPLE_PRIMARY, borderColor: PURPLE_PRIMARY },
                      ]}
                      onPress={() => {
                        setStream(st);
                        const first = (CATALOG[grade] || []).find((s) => s.stream === st);
                        if (first) {
                          setSubject(first.subject);
                          if (first.chapters.length > 0) {
                            setChapter(first.chapters[0]);
                            setExpandedChapter(first.chapters[0]);
                          }
                        }
                      }}
                    >
                      <Text style={[{ fontSize: 12, fontWeight: '700', color: TEXT_MUTED }, stream === st && { color: '#FFFFFF' }]}>
                        {st === 'Science' ? '🧪 ' : st === 'Commerce' ? '💼 ' : '🎨 '}{st}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={s.subjectSelectorRow}>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {currentSubjects.map((sub) => (
                    <Pressable
                      key={sub.subject}
                      style={[s.subjectTabChip, subject === sub.subject && s.subjectTabChipActive]}
                      onPress={() => {
                        setSubject(sub.subject);
                        if (sub.chapters.length > 0) {
                          setChapter(sub.chapters[0]);
                          setExpandedChapter(sub.chapters[0]);
                        }
                      }}
                    >
                      <Text style={s.subjectTabIcon}>{sub.icon}</Text>
                      <Text
                        style={[
                          s.subjectTabText,
                          subject === sub.subject && s.subjectTabTextActive,
                        ]}
                      >
                        {sub.subject}
                      </Text>
                    </Pressable>
                  ))}
                </ScrollView>
              </View>

              <Text style={s.subheading}>
                Choose what to learn in {subject} (Class {grade})
              </Text>

              {/* Numbered Chapter Cards (Screenshot 3) */}
              <View style={s.chapterList}>
                {(currentSubjectObj?.chapters || []).map((ch, idx) => {
                  const chNum = (idx + 1).toString().padStart(2, '0');
                  const isExpanded = expandedChapter === ch;
                  const topics = getTopics(ch);

                  return (
                    <View key={ch} style={s.chapterCardWrapper}>
                      <Pressable
                        style={[s.chapterCard, isExpanded && s.chapterCardExpanded]}
                        onPress={() => setExpandedChapter(isExpanded ? null : ch)}
                      >
                        <View style={s.chapterCardLeft}>
                          <View
                            style={[
                              s.chNumberBadge,
                              idx === 0 ? s.chNumberBadgeGreen : s.chNumberBadgePurple,
                            ]}
                          >
                            <Text
                              style={[
                                s.chNumberText,
                                idx === 0 ? s.chNumberTextGreen : s.chNumberTextPurple,
                              ]}
                            >
                              {chNum}
                            </Text>
                          </View>
                          <View style={{ flex: 1 }}>
                            <Text style={s.chapterCardTitle}>{ch}</Text>
                            <Text style={s.chapterCardSub}>{topics.length} topics · AI lessons</Text>
                          </View>
                        </View>
                        <Text style={s.chapterChevron}>{isExpanded ? '▲' : '›'}</Text>
                        <View
                          style={[
                            s.chapterAccentBottom,
                            { backgroundColor: idx === 0 ? EMERALD : PURPLE_PRIMARY },
                          ]}
                        />
                      </Pressable>

                      {/* Collapsible Topic List */}
                      {isExpanded && (
                        <View style={s.topicAccordion}>
                          {topics.map((t, tIdx) => (
                            <Pressable
                              key={t}
                              style={s.topicItem}
                              onPress={() => loadLesson(ch, t)}
                            >
                              <View style={s.topicDot} />
                              <Text style={s.topicItemTitle}>{t}</Text>
                              <Text style={s.topicLearnBtn}>Learn →</Text>
                            </Pressable>
                          ))}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            </View>
          )}

          {/* TAB 3: AI 1-1 TUTOR (Screenshot 6: "Every Doubt Deserves an Answer") */}
          {tab === 'tutor' && (
            <View style={s.tabContainer}>
              <View style={s.tutorHeadBar}>
                <View style={s.mascotEmblemSmall}>
                  <Text style={{ fontSize: 16 }}>🤖</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.tutorHeadTitle}>Tupan 1-1 AI Tutor</Text>
                  <Text style={s.tutorHeadSub}>Online · Always ready to explain</Text>
                </View>
                <Pressable
                  style={s.newChatPill}
                  onPress={() => {
                    setMessages([
                      {
                        role: 'assistant',
                        content: `Hello! I am ready to help you with Class ${grade} ${subject}. Ask me anything!`,
                        time: 'Now',
                      },
                    ]);
                  }}
                >
                  <Text style={s.newChatPillText}>↻ New</Text>
                </Pressable>
              </View>

              {/* Messages Thread (Screenshot 6 Bubbles) */}
              <View style={s.messagesThread}>
                {messages.map((m, i) => (
                  <View
                    key={i}
                    style={[
                      s.bubbleRow,
                      m.role === 'user' ? s.bubbleRowUser : s.bubbleRowAi,
                    ]}
                  >
                    <View
                      style={[
                        s.bubbleBox,
                        m.role === 'user' ? s.bubbleUser : s.bubbleAi,
                      ]}
                    >
                      <Text
                        style={[
                          s.bubbleText,
                          m.role === 'user' ? s.bubbleTextUser : s.bubbleTextAi,
                        ]}
                      >
                        {m.content}
                      </Text>
                    </View>
                    <View style={s.bubbleMetaRow}>
                      <Text style={s.bubbleTime}>{m.time || 'Now'}</Text>
                      {m.role === 'assistant' && (
                        <Pressable onPress={() => handleSpeak(m.content)}>
                          <Text style={s.readAloudText}>🔊 Read aloud</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                ))}

                {busy && (
                  <View style={s.loadingBubble}>
                    <ActivityIndicator size="small" color={PURPLE_PRIMARY} />
                    <Text style={s.loadingText}>Tupan AI is thinking…</Text>
                  </View>
                )}
              </View>

              {/* Suggested Starters */}
              {messages.length <= 1 && (
                <View style={s.startersContainer}>
                  <Text style={s.startersHeading}>Suggested Doubts:</Text>
                  {[
                    'Explain Newton\'s Third Law with real examples',
                    'How does refraction of light work?',
                    'Steps to solve quadratic equations',
                  ].map((st) => (
                    <Pressable key={st} style={s.starterCard} onPress={() => ask(st)}>
                      <Text style={s.starterCardText}>{st}</Text>
                      <Text style={s.starterCardArrow}>↗</Text>
                    </Pressable>
                  ))}
                </View>
              )}

              {error ? <Text style={s.errorText}>{error}</Text> : null}

              {/* Chat Input Field (Screenshot 6 Bottom Bar) */}
              <View style={s.inputBar}>
                <TextInput
                  value={question}
                  onChangeText={setQuestion}
                  placeholder="Type your doubt here…"
                  placeholderTextColor={TEXT_SOFT}
                  style={s.chatInput}
                  multiline
                />
                <Pressable
                  style={[s.sendBtn, (!question.trim() || busy) && s.sendBtnDisabled]}
                  disabled={!question.trim() || busy}
                  onPress={() => ask()}
                >
                  <Text style={s.sendBtnText}>↑</Text>
                </Pressable>
              </View>
            </View>
          )}

          {/* TAB 4: LESSONS (Screenshots 4 & 5 Reference) */}
          {tab === 'lessons' && (
            <View style={s.tabContainer}>
              <View style={[s.lessonHeaderRow, { justifyContent: 'space-between' }]}>
                <Pressable style={s.backPill} onPress={() => setTab('courses')}>
                  <Text style={s.backPillText}>← Chapters</Text>
                </Pressable>

                <View style={{ flexDirection: 'row', gap: 6 }}>
                  <Pressable
                    style={[s.backPill, !hasPrevTopic && { opacity: 0.4 }]}
                    disabled={!hasPrevTopic}
                    onPress={prevTopic}
                  >
                    <Text style={s.backPillText}>← Prev</Text>
                  </Pressable>
                  <Pressable
                    style={[s.backPill, !hasNextTopic && { opacity: 0.4 }]}
                    disabled={!hasNextTopic}
                    onPress={nextTopic}
                  >
                    <Text style={s.backPillText}>Next →</Text>
                  </Pressable>
                  <Pressable style={s.backPill} onPress={toggleBookmark}>
                    <Text style={[s.backPillText, isBookmarked && { color: '#D97706', fontWeight: '800' }]}>
                      {isBookmarked ? '★ Saved' : '☆ Save'}
                    </Text>
                  </Pressable>
                </View>
              </View>

              {lessonBusy && (
                <View style={s.centerLoading}>
                  <ActivityIndicator size="large" color={PURPLE_PRIMARY} />
                  <Text style={s.loadingSubText}>Preparing your lesson & concept check…</Text>
                </View>
              )}

              {lessonError ? <Text style={s.errorText}>{lessonError}</Text> : null}

              {/* AI Teacher Animated Video Lecture Card */}
              <View style={s.mobileVideoCard}>
                {/* Header HUD */}
                <View style={s.mobileVideoHudRow}>
                  <View style={s.mobileVideoBadge}>
                    <Text style={s.mobileVideoBadgeDot}>●</Text>
                    <Text style={s.mobileVideoBadgeText}>AI TEACHER LECTURE</Text>
                  </View>
                  <Text style={s.mobileVideoTopicMeta}>
                    Class {grade} {subject}
                  </Text>
                </View>

                {/* Stage: Teacher Rig & Blackboard */}
                <View style={s.mobileVideoStage}>
                  {/* Left: Blackboard Display */}
                  <View style={s.mobileVideoBlackboard}>
                    <Text style={s.mobileVideoSceneBadge}>
                      SCENE {videoSceneIdx + 1} OF {mobileScenes.length} • {activeMobileScene.type.toUpperCase()}
                    </Text>
                    <Text style={s.mobileVideoSceneTitle}>{activeMobileScene.title}</Text>

                    {activeMobileScene.points.map((pt, i) => (
                      <View key={i} style={s.mobileVideoBulletRow}>
                        <Text style={s.mobileVideoBulletDot}>▸</Text>
                        <Text style={s.mobileVideoBulletText}>{pt}</Text>
                      </View>
                    ))}

                    {activeMobileScene.formula ? (
                      <View style={s.mobileVideoFormulaBox}>
                        <Text style={s.mobileVideoFormulaText}>{activeMobileScene.formula}</Text>
                      </View>
                    ) : null}
                  </View>

                  {/* Right: Teacher Avatar Silhouette */}
                  <View style={s.mobileTeacherAvatarCol}>
                    <View style={s.mobileTeacherAvatarRing}>
                      <Text style={s.mobileTeacherIcon}>👨‍🏫</Text>
                    </View>
                    <Text style={s.mobileTeacherName}>Prof. Tupan</Text>
                    <Text style={s.mobileTeacherTitle}>Master Teacher</Text>
                    <View style={s.mobileTeacherUniformBadge}>
                      <Text style={s.mobileTeacherUniformText}>⭐ Navy Blazer</Text>
                    </View>
                  </View>
                </View>

                {/* Subtitles Overlay */}
                {subtitlesEnabled && (
                  <View style={s.mobileVideoSubtitlesBox}>
                    <Text style={s.mobileVideoSubtitlesSpeaker}>Prof. Tupan: </Text>
                    <Text style={s.mobileVideoSubtitlesText}>"{activeMobileScene.narration}"</Text>
                  </View>
                )}

                {/* Scrubber Progress Bar */}
                <View style={s.mobileVideoScrubberTrack}>
                  <View
                    style={[
                      s.mobileVideoScrubberFill,
                      { width: `${((videoSceneIdx + 1) / mobileScenes.length) * 100}%` },
                    ]}
                  />
                </View>

                {/* Controls Bar */}
                <View style={s.mobileVideoControlsRow}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Pressable
                      style={s.mobileVideoPlayBtn}
                      onPress={() => setVideoPlaying(!videoPlaying)}
                    >
                      <Text style={s.mobileVideoPlayBtnText}>{videoPlaying ? '❚❚' : '▶'}</Text>
                    </Pressable>

                    <Pressable
                      style={[s.mobileVideoNavBtn, videoSceneIdx === 0 && { opacity: 0.4 }]}
                      disabled={videoSceneIdx === 0}
                      onPress={() => setVideoSceneIdx(Math.max(0, videoSceneIdx - 1))}
                    >
                      <Text style={s.mobileVideoNavBtnText}>⏮ Prev</Text>
                    </Pressable>

                    <Pressable
                      style={[s.mobileVideoNavBtn, videoSceneIdx === mobileScenes.length - 1 && { opacity: 0.4 }]}
                      disabled={videoSceneIdx === mobileScenes.length - 1}
                      onPress={() => setVideoSceneIdx(Math.min(mobileScenes.length - 1, videoSceneIdx + 1))}
                    >
                      <Text style={s.mobileVideoNavBtnText}>Next ⏭</Text>
                    </Pressable>
                  </View>

                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <Pressable
                      style={[s.mobileVideoNavBtn, subtitlesEnabled && { borderColor: PURPLE_PRIMARY, backgroundColor: '#312E81' }]}
                      onPress={() => setSubtitlesEnabled(!subtitlesEnabled)}
                    >
                      <Text style={[s.mobileVideoNavBtnText, subtitlesEnabled && { color: '#DDD6FE' }]}>CC</Text>
                    </Pressable>

                    <Pressable
                      style={s.mobileVideoAskDoubtBtn}
                      onPress={() => {
                        setQuestion(`I am watching the video lecture for "${topic}" (Scene: ${activeMobileScene.title}). Can you explain it simply?`);
                        setTab('tutor');
                      }}
                    >
                      <Text style={s.mobileVideoAskDoubtText}>💬 Ask AI</Text>
                    </Pressable>
                  </View>
                </View>
              </View>

              {lesson && !lessonBusy && (
                <View style={s.lessonBodyCard}>
                  <View style={s.lessonBadgeRow}>
                    <Text style={s.lessonBadgeCached}>
                      {cached ? '✓ CACHED LESSON' : '✦ AI GENERATED'}
                    </Text>
                    <Text style={s.lessonBadgeTopic}>{topic}</Text>
                  </View>

                  <Text style={s.lessonH1}>{lesson.title || topic}</Text>

                  {/* Conversational Explanation */}
                  <Text style={s.lessonExplanation}>{lesson.explanation}</Text>

                  {/* Worked Example */}
                  {lesson.worked_example && (
                    <View style={s.workedExampleCard}>
                      <Text style={s.workedExampleTitle}>📝 Worked Example:</Text>
                      <Text style={s.workedExampleText}>{lesson.worked_example}</Text>
                    </View>
                  )}

                  {/* Concept Check Quiz (Screenshot 5 Reference) */}
                  {lesson.quiz && lesson.quiz.length > 0 && (
                    <View style={s.quizCard}>
                      <View style={s.quizHeaderRow}>
                        <Text style={s.conceptCheckPill}>⚡ Concept Check</Text>
                        <Text style={s.pyqPill}>PYQ 2025</Text>
                      </View>

                      {lesson.quiz.map((q, qIndex) => {
                        const chosen = quizAnswers[qIndex];
                        return (
                          <View key={qIndex} style={s.quizItemWrap}>
                            <Text style={s.quizItemQuestion}>
                              {qIndex + 1}. {q.question}
                            </Text>

                            <View style={s.optionsGrid}>
                              {(q.options || ['Option A', 'Option B', 'Option C', 'Option D']).map(
                                (opt, oIdx) => {
                                  const letters = ['A', 'B', 'C', 'D'];
                                  const isSelected = chosen === opt;
                                  const isRight = chosen && opt === q.answer;
                                  return (
                                    <Pressable
                                      key={opt}
                                      style={[
                                        s.optionBtn,
                                        isSelected && s.optionBtnSelected,
                                        isRight && s.optionBtnCorrect,
                                      ]}
                                      onPress={() =>
                                        setQuizAnswers((prev) => ({ ...prev, [qIndex]: opt }))
                                      }
                                    >
                                      <Text style={s.optionLetter}>{letters[oIdx]}</Text>
                                      <Text style={s.optionLabel}>{opt}</Text>
                                    </Pressable>
                                  );
                                }
                              )}
                            </View>

                            {chosen && (
                              <Text
                                style={[
                                  s.quizFeedbackText,
                                  chosen === q.answer ? s.feedbackSuccess : s.feedbackInfo,
                                ]}
                              >
                                {chosen === q.answer
                                  ? '✓ Correct!'
                                  : `Review: Correct is ${q.answer}`}
                              </Text>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}

                  {/* Personal Notes Scratchpad */}
                  <View style={{ backgroundColor: '#F8FAFC', borderRadius: 14, padding: 14, marginTop: 16, borderWidth: 1, borderColor: '#E2E8F0' }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                      <Text style={{ fontSize: 13, fontWeight: '800', color: TEXT_MAIN }}>✍️ Personal Notes for this Topic</Text>
                      <Pressable onPress={toggleBookmark}>
                        <Text style={{ fontSize: 13, color: isBookmarked ? '#D97706' : TEXT_MUTED, fontWeight: '700' }}>
                          {isBookmarked ? '★ Saved' : '☆ Bookmark'}
                        </Text>
                      </Pressable>
                    </View>
                    <TextInput
                      style={{ backgroundColor: '#FFFFFF', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2E8F0', minHeight: 65, textAlignVertical: 'top', fontSize: 13, color: TEXT_MAIN }}
                      value={personalNoteText}
                      onChangeText={setPersonalNoteText}
                      placeholder="Jot down notes, formulas, or key points..."
                      placeholderTextColor={TEXT_SOFT}
                      multiline
                    />
                    <Pressable
                      style={{ alignSelf: 'flex-end', backgroundColor: PURPLE_PRIMARY, paddingHorizontal: 14, paddingVertical: 6, borderRadius: 8, marginTop: 8 }}
                      onPress={savePersonalNote}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Save Note</Text>
                    </Pressable>
                  </View>

                  {/* Floating Action Dock (Screenshots 4 & 5 Reference) */}
                  <View style={s.pillDock}>
                    <Pressable
                      style={s.dockPillBtn}
                      onPress={() => handleSpeak(lesson.explanation)}
                    >
                      <Text style={s.dockIcon}>{isSpeaking ? '⏸️' : '🔊'}</Text>
                      <Text style={s.dockText}>{isSpeaking ? 'Pause' : 'Listen'}</Text>
                    </Pressable>

                    <Pressable
                      style={[s.dockPillBtn, s.dockPillBtnPurple]}
                      onPress={() => {
                        setQuestion(`Explain doubt about ${topic}: `);
                        setTab('tutor');
                      }}
                    >
                      <Text style={s.dockIconWhite}>💬</Text>
                      <Text style={s.dockTextWhite}>Ask Doubt</Text>
                    </Pressable>
                  </View>
                </View>
              )}
            </View>
          )}

          {/* TAB 5: ACCOUNT & PROFILE */}
          {tab === 'account' && (
            <View style={s.tabContainer}>
              <View style={s.profileHeaderCard}>
                <View style={s.profileAvatarBig}>
                  <Text style={s.profileAvatarText}>
                    {userEmail ? userEmail[0].toUpperCase() : 'S'}
                  </Text>
                </View>
                <Text style={s.profileName}>
                  {userEmail ? userEmail.split('@')[0] : 'Guest Student'}
                </Text>
                <Text style={s.profileGrade}>
                  Class {grade}th · {board === 'CBSE' ? 'CBSE' : 'Maharashtra'} Student
                </Text>
              </View>

              {userEmail ? (
                <View style={s.authCard}>
                  <Text style={s.accountStatusText}>
                    ✓ Signed in as {userEmail}
                  </Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 10, padding: 10, backgroundColor: BG_COLOR, borderRadius: 10 }}>
                    <Text style={{ fontSize: 13, fontWeight: '700', color: TEXT_MAIN }}>
                      {board === 'CBSE' ? '🏛️ CBSE / NCERT' : '🚩 Maharashtra Board'}
                    </Text>
                    <Pressable
                      style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, backgroundColor: PURPLE_PRIMARY }}
                      onPress={() => setBoard(board === 'CBSE' ? 'MSBSHSE' : 'CBSE')}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: '#FFFFFF' }}>Switch Board</Text>
                    </Pressable>
                  </View>
                  <Pressable
                    style={s.authSubmitBtn}
                    onPress={async () => {
                      await supabase?.auth.signOut();
                      setUserEmail(null);
                    }}
                  >
                    <Text style={s.authSubmitBtnText}>Sign Out</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={s.authCard}>
                  <Text style={s.authCardTitle}>
                    {authMode === 'signin' ? 'Sign In to Your Account' : 'Create Student Account'}
                  </Text>
                  <Text style={s.authCardSub}>
                    Sync your class, chapters and progress across web and mobile.
                  </Text>

                  {authMode === 'signup' && (
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      placeholder="Your Name"
                      placeholderTextColor={TEXT_SOFT}
                      style={s.authInput}
                    />
                  )}

                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    placeholder="Email Address"
                    placeholderTextColor={TEXT_SOFT}
                    style={s.authInput}
                  />

                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry
                    placeholder="Password (6+ chars)"
                    placeholderTextColor={TEXT_SOFT}
                    style={s.authInput}
                  />

                  <Pressable
                    style={s.authSubmitBtn}
                    onPress={authenticate}
                    disabled={authBusy}
                  >
                    <Text style={s.authSubmitBtnText}>
                      {authBusy ? 'Please wait…' : authMode === 'signin' ? 'Sign In' : 'Sign Up'}
                    </Text>
                  </Pressable>

                  <Pressable
                    onPress={() => setAuthMode(authMode === 'signin' ? 'signup' : 'signin')}
                  >
                    <Text style={s.authSwitchText}>
                      {authMode === 'signin'
                        ? 'New to Tupan Zero? Create Account'
                        : 'Already have an account? Sign In'}
                    </Text>
                  </Pressable>

                  {authMessage ? <Text style={s.errorText}>{authMessage}</Text> : null}
                </View>
              )}
            </View>
          )}
        </ScrollView>

        {/* BOTTOM NAVIGATION BAR (Inspired by Tuto PW Navigation) */}
        <View style={s.bottomNavBar}>
          <Pressable
            style={[s.navTabBtn, tab === 'home' && s.navTabBtnActive]}
            onPress={() => setTab('home')}
          >
            <Text style={s.navTabIcon}>🏠</Text>
            <Text style={[s.navTabLabel, tab === 'home' && s.navTabLabelActive]}>Home</Text>
          </Pressable>

          <Pressable
            style={[s.navTabBtn, tab === 'courses' && s.navTabBtnActive]}
            onPress={() => setTab('courses')}
          >
            <Text style={s.navTabIcon}>📚</Text>
            <Text style={[s.navTabLabel, tab === 'courses' && s.navTabLabelActive]}>Courses</Text>
          </Pressable>

          <Pressable
            style={[s.navTabBtn, tab === 'tutor' && s.navTabBtnActive]}
            onPress={() => setTab('tutor')}
          >
            <View style={s.aiTutorTabIconWrap}>
              <Text style={s.navTabIcon}>✨</Text>
            </View>
            <Text style={[s.navTabLabel, tab === 'tutor' && s.navTabLabelActive]}>AI Tutor</Text>
          </Pressable>

          <Pressable
            style={[s.navTabBtn, tab === 'lessons' && s.navTabBtnActive]}
            onPress={() => setTab('lessons')}
          >
            <Text style={s.navTabIcon}>📝</Text>
            <Text style={[s.navTabLabel, tab === 'lessons' && s.navTabLabelActive]}>Lessons</Text>
          </Pressable>

          <Pressable
            style={[s.navTabBtn, tab === 'account' && s.navTabBtnActive]}
            onPress={() => setTab('account')}
          >
            <Text style={s.navTabIcon}>👤</Text>
            <Text style={[s.navTabLabel, tab === 'account' && s.navTabLabelActive]}>Account</Text>
          </Pressable>
        </View>

        {/* CLASS & BOARD SELECTION MODAL */}
        <Modal visible={classModalOpen} transparent animationType="slide">
          <View style={s.modalOverlay}>
            <View style={s.modalBox}>
              <Text style={s.modalTitle}>Curriculum & Class Selection</Text>
              <Text style={s.modalSub}>Select your education board:</Text>
              
              <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
                <Pressable
                  style={[
                    s.classModalItem,
                    { flex: 1, paddingVertical: 10, marginBottom: 0 },
                    board === 'CBSE' && s.classModalItemActive,
                  ]}
                  onPress={() => setBoard('CBSE')}
                >
                  <Text style={[s.classModalItemText, board === 'CBSE' && s.classModalItemTextActive, { textAlign: 'center' }]}>
                    🏛️ CBSE / NCERT
                  </Text>
                </Pressable>
                <Pressable
                  style={[
                    s.classModalItem,
                    { flex: 1, paddingVertical: 10, marginBottom: 0 },
                    board === 'MSBSHSE' && s.classModalItemActive,
                  ]}
                  onPress={() => setBoard('MSBSHSE')}
                >
                  <Text style={[s.classModalItemText, board === 'MSBSHSE' && s.classModalItemTextActive, { textAlign: 'center' }]}>
                    🚩 Maharashtra
                  </Text>
                </Pressable>
              </View>

              <Text style={s.modalSub}>Select your class:</Text>
              {['8', '9', '10', '11', '12'].map((g) => (
                <Pressable
                  key={g}
                  style={[s.classModalItem, grade === g && s.classModalItemActive]}
                  onPress={() => {
                    setGrade(g);
                    const subList = (board === 'MSBSHSE' ? MAHARASHTRA_MOBILE_CATALOG : CATALOG)[g] || [];
                    if (subList.length > 0) {
                      setSubject(subList[0].subject);
                      if (subList[0].chapters.length > 0) {
                        setChapter(subList[0].chapters[0]);
                        setExpandedChapter(subList[0].chapters[0]);
                        const tops = getTopics(subList[0].chapters[0]);
                        if (tops.length > 0) setTopic(tops[0]);
                      }
                    }
                    setClassModalOpen(false);
                  }}
                >
                  <Text style={[s.classModalItemText, grade === g && s.classModalItemTextActive]}>
                    Class {g}th · {board === 'CBSE' ? 'CBSE' : 'Maharashtra Board'}
                  </Text>
                  {grade === g && <Text style={s.checkMark}>✓</Text>}
                </Pressable>
              ))}
              <Pressable style={s.modalCloseBtn} onPress={() => setClassModalOpen(false)}>
                <Text style={s.modalCloseBtnText}>Done</Text>
              </Pressable>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: BG_COLOR,
  },
  root: {
    flex: 1,
    backgroundColor: BG_COLOR,
  },
  topHeader: {
    height: 60,
    backgroundColor: CARD_BG,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: BORDER_COLOR,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  mascotEmblem: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: PURPLE_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotEmblemSmall: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: PURPLE_LIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotBig: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: PURPLE_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mascotEyes: {
    flexDirection: 'row',
    gap: 4,
  },
  eyeDot: {
    width: 3.5,
    height: 6,
    borderRadius: 2,
    backgroundColor: '#FFFFFF',
  },
  classPillDropdown: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: PURPLE_LIGHT,
    borderWidth: 1,
    borderColor: PURPLE_BORDER,
  },
  classPillText: {
    fontSize: 12,
    fontWeight: '700',
    color: PURPLE_PRIMARY,
  },
  dropdownArrow: {
    fontSize: 11,
    color: PURPLE_PRIMARY,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  streakPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FFEDD5',
  },
  streakIcon: {
    fontSize: 12,
  },
  streakText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C2410C',
  },
  avatarCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: PURPLE_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  contentScroll: {
    padding: 16,
    paddingBottom: 90,
  },
  tabContainer: {
    gap: 16,
  },
  greetingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  greetingHi: {
    fontSize: 13,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  greetingTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: TEXT_MAIN,
    marginTop: 2,
  },
  continueCard: {
    backgroundColor: PURPLE_PRIMARY,
    borderRadius: 22,
    padding: 20,
    shadowColor: PURPLE_PRIMARY,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 6,
  },
  continueKicker: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    marginBottom: 8,
  },
  continueKickerText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  continueSubject: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    fontWeight: '600',
  },
  continueTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  continueSubtitle: {
    fontSize: 12,
    color: 'rgba(255,255,255,0.85)',
    marginTop: 2,
    marginBottom: 14,
  },
  progressBarTrack: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 10,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  progressText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  resumePillBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  resumePillBtnText: {
    fontSize: 12,
    fontWeight: '800',
    color: PURPLE_PRIMARY,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  sectionHeaderTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  sectionLink: {
    fontSize: 12,
    fontWeight: '700',
    color: PURPLE_PRIMARY,
  },
  subjectGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  subjectCard: {
    width: '48%',
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 18,
    padding: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  subjectIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  subjectIconText: {
    fontSize: 20,
  },
  subjectCardTitle: {
    fontSize: 14,
    fontWeight: '800',
    color: TEXT_MAIN,
    marginBottom: 4,
  },
  subjectCardCount: {
    fontSize: 11,
    color: TEXT_MUTED,
  },
  subjectCardBottomLine: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3.5,
  },
  doubtBanner: {
    backgroundColor: CARD_BG,
    borderWidth: 1.5,
    borderColor: PURPLE_BORDER,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginTop: 6,
  },
  doubtBannerIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: PURPLE_LIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doubtBannerIcon: {
    fontSize: 20,
  },
  doubtBannerTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  doubtBannerSub: {
    fontSize: 11,
    color: TEXT_MUTED,
    marginTop: 2,
  },
  doubtBannerArrow: {
    fontSize: 16,
    color: PURPLE_PRIMARY,
    fontWeight: '800',
  },
  subjectSelectorRow: {
    marginBottom: 6,
  },
  subjectTabChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    marginRight: 8,
  },
  subjectTabChipActive: {
    backgroundColor: PURPLE_LIGHT,
    borderColor: PURPLE_PRIMARY,
  },
  subjectTabIcon: {
    fontSize: 14,
  },
  subjectTabText: {
    fontSize: 12,
    fontWeight: '700',
    color: TEXT_MUTED,
  },
  subjectTabTextActive: {
    color: PURPLE_PRIMARY,
  },
  subheading: {
    fontSize: 13,
    color: TEXT_MUTED,
    fontWeight: '600',
  },
  chapterList: {
    gap: 10,
  },
  chapterCardWrapper: {
    gap: 6,
  },
  chapterCard: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 16,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    position: 'relative',
    overflow: 'hidden',
  },
  chapterCardExpanded: {
    borderColor: PURPLE_PRIMARY,
    backgroundColor: '#FAFAFF',
  },
  chapterCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  chNumberBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  chNumberBadgeGreen: {
    backgroundColor: '#E8F5E9',
  },
  chNumberBadgePurple: {
    backgroundColor: PURPLE_LIGHT,
  },
  chNumberText: {
    fontSize: 12,
    fontWeight: '800',
  },
  chNumberTextGreen: {
    color: '#2E7D32',
  },
  chNumberTextPurple: {
    color: PURPLE_PRIMARY,
  },
  chapterCardTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_MAIN,
  },
  chapterCardSub: {
    fontSize: 10,
    color: TEXT_SOFT,
    marginTop: 2,
  },
  chapterChevron: {
    fontSize: 14,
    color: TEXT_SOFT,
    marginLeft: 8,
  },
  chapterAccentBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
  },
  topicAccordion: {
    backgroundColor: '#F1F4FD',
    borderRadius: 14,
    padding: 8,
    gap: 6,
  },
  topicItem: {
    backgroundColor: CARD_BG,
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  topicDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: PURPLE_PRIMARY,
    marginRight: 8,
  },
  topicItemTitle: {
    fontSize: 12,
    fontWeight: '600',
    color: TEXT_MAIN,
    flex: 1,
  },
  topicLearnBtn: {
    fontSize: 11,
    fontWeight: '700',
    color: PURPLE_PRIMARY,
    marginLeft: 6,
  },
  tutorHeadBar: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  tutorHeadTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  tutorHeadSub: {
    fontSize: 10,
    color: EMERALD,
    fontWeight: '600',
  },
  newChatPill: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  newChatPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_MUTED,
  },
  messagesThread: {
    gap: 12,
    paddingVertical: 6,
  },
  bubbleRow: {
    maxWidth: '85%',
  },
  bubbleRowUser: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubbleRowAi: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubbleBox: {
    padding: 12,
    borderRadius: 16,
  },
  bubbleUser: {
    backgroundColor: PURPLE_PRIMARY,
    borderBottomRightRadius: 4,
  },
  bubbleAi: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderBottomLeftRadius: 4,
  },
  bubbleText: {
    fontSize: 13,
    lineHeight: 18,
  },
  bubbleTextUser: {
    color: '#FFFFFF',
  },
  bubbleTextAi: {
    color: TEXT_MAIN,
  },
  bubbleMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
    paddingHorizontal: 4,
  },
  bubbleTime: {
    fontSize: 9,
    color: TEXT_SOFT,
  },
  readAloudText: {
    fontSize: 10,
    fontWeight: '700',
    color: PURPLE_PRIMARY,
  },
  loadingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    alignSelf: 'flex-start',
  },
  loadingText: {
    fontSize: 11,
    color: TEXT_MUTED,
  },
  startersContainer: {
    gap: 6,
    marginTop: 8,
  },
  startersHeading: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_SOFT,
    textTransform: 'uppercase',
  },
  starterCard: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  starterCardText: {
    fontSize: 12,
    color: TEXT_MAIN,
    fontWeight: '600',
    flex: 1,
  },
  starterCardArrow: {
    fontSize: 13,
    color: PURPLE_PRIMARY,
    fontWeight: '800',
  },
  inputBar: {
    backgroundColor: CARD_BG,
    borderWidth: 1.5,
    borderColor: BORDER_COLOR,
    borderRadius: 16,
    padding: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
  },
  chatInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 90,
    fontSize: 13,
    color: TEXT_MAIN,
    paddingHorizontal: 8,
  },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: PURPLE_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
  sendBtnText: {
    color: '#FFFFFF',
    fontWeight: '900',
    fontSize: 16,
  },
  lessonHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backPill: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 10,
  },
  backPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: TEXT_MAIN,
  },
  lessonTitleHeader: {
    fontSize: 14,
    fontWeight: '800',
    color: TEXT_MAIN,
    flex: 1,
  },
  centerLoading: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingSubText: {
    fontSize: 12,
    color: TEXT_MUTED,
    marginTop: 10,
  },
  lessonBodyCard: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 20,
    padding: 20,
    gap: 14,
  },
  lessonBadgeRow: {
    flexDirection: 'row',
    gap: 6,
  },
  lessonBadgeCached: {
    backgroundColor: '#ECFDF5',
    color: '#059669',
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  lessonBadgeTopic: {
    backgroundColor: PURPLE_LIGHT,
    color: PURPLE_PRIMARY,
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  lessonH1: {
    fontSize: 18,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  lessonExplanation: {
    fontSize: 13.5,
    lineHeight: 22,
    color: '#334155',
  },
  workedExampleCard: {
    backgroundColor: '#FFFBEB',
    borderWidth: 1,
    borderColor: '#FDE68A',
    borderRadius: 14,
    padding: 14,
  },
  workedExampleTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: '#92400E',
    marginBottom: 4,
  },
  workedExampleText: {
    fontSize: 12,
    lineHeight: 18,
    color: '#78350F',
  },
  quizCard: {
    borderTopWidth: 1,
    borderTopColor: BORDER_COLOR,
    paddingTop: 14,
    gap: 12,
  },
  quizHeaderRow: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
  },
  conceptCheckPill: {
    backgroundColor: PURPLE_LIGHT,
    color: PURPLE_PRIMARY,
    fontSize: 10,
    fontWeight: '800',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pyqPill: {
    backgroundColor: '#FEE2E2',
    color: '#B91C1C',
    fontSize: 9,
    fontWeight: '800',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 6,
  },
  quizItemWrap: {
    gap: 8,
  },
  quizItemQuestion: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_MAIN,
  },
  optionsGrid: {
    gap: 6,
  },
  optionBtn: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: CARD_BG,
  },
  optionBtnSelected: {
    borderColor: PURPLE_PRIMARY,
    backgroundColor: PURPLE_LIGHT,
  },
  optionBtnCorrect: {
    borderColor: EMERALD,
    backgroundColor: '#ECFDF5',
  },
  optionLetter: {
    width: 22,
    height: 22,
    borderRadius: 6,
    backgroundColor: '#F1F4FD',
    textAlign: 'center',
    lineHeight: 22,
    fontSize: 10,
    fontWeight: '800',
    color: TEXT_MUTED,
  },
  optionLabel: {
    fontSize: 12,
    color: TEXT_MAIN,
    flex: 1,
  },
  quizFeedbackText: {
    fontSize: 11,
    padding: 8,
    borderRadius: 8,
  },
  feedbackSuccess: {
    backgroundColor: '#ECFDF5',
    color: '#065F46',
  },
  feedbackInfo: {
    backgroundColor: '#FFFBEB',
    color: '#92400E',
  },
  pillDock: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: BORDER_COLOR,
  },
  dockPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: PURPLE_LIGHT,
  },
  dockPillBtnPurple: {
    backgroundColor: PURPLE_PRIMARY,
  },
  dockIcon: {
    fontSize: 13,
  },
  dockText: {
    fontSize: 12,
    fontWeight: '700',
    color: PURPLE_PRIMARY,
  },
  dockIconWhite: {
    fontSize: 13,
  },
  dockTextWhite: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  profileHeaderCard: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  profileAvatarBig: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: PURPLE_PRIMARY,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  profileAvatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  profileName: {
    fontSize: 16,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  profileGrade: {
    fontSize: 12,
    color: TEXT_MUTED,
    marginTop: 2,
  },
  authCard: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 20,
    padding: 20,
    gap: 10,
  },
  authCardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  authCardSub: {
    fontSize: 12,
    color: TEXT_MUTED,
    marginBottom: 4,
  },
  authInput: {
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    borderRadius: 10,
    padding: 10,
    fontSize: 13,
    color: TEXT_MAIN,
  },
  authSubmitBtn: {
    backgroundColor: PURPLE_PRIMARY,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginTop: 4,
  },
  authSubmitBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  authSwitchText: {
    fontSize: 11,
    color: PURPLE_PRIMARY,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 4,
  },
  accountStatusText: {
    fontSize: 12,
    color: EMERALD,
    fontWeight: '700',
  },
  errorText: {
    fontSize: 11,
    color: '#DC2626',
    marginVertical: 4,
  },
  bottomNavBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 65,
    backgroundColor: CARD_BG,
    borderTopWidth: 1,
    borderTopColor: BORDER_COLOR,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingBottom: Platform.OS === 'ios' ? 12 : 0,
  },
  navTabBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
    flex: 1,
  },
  navTabBtnActive: {},
  navTabIcon: {
    fontSize: 18,
  },
  aiTutorTabIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: PURPLE_LIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navTabLabel: {
    fontSize: 10,
    fontWeight: '600',
    color: TEXT_SOFT,
    marginTop: 2,
  },
  navTabLabelActive: {
    color: PURPLE_PRIMARY,
    fontWeight: '800',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  modalBox: {
    backgroundColor: CARD_BG,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    gap: 8,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: TEXT_MAIN,
  },
  modalSub: {
    fontSize: 12,
    color: TEXT_MUTED,
    marginBottom: 8,
  },
  classModalItem: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  classModalItemActive: {
    backgroundColor: PURPLE_LIGHT,
    borderColor: PURPLE_PRIMARY,
  },
  classModalItemText: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_MAIN,
  },
  classModalItemTextActive: {
    color: PURPLE_PRIMARY,
  },
  checkMark: {
    color: PURPLE_PRIMARY,
    fontWeight: '900',
  },
  modalCloseBtn: {
    backgroundColor: '#F1F4FD',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 6,
  },
  modalCloseBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: TEXT_MUTED,
  },
  // Mobile AI Teacher Video Player Styles
  mobileVideoCard: {
    backgroundColor: '#0B0F19',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.3)',
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
  },
  mobileVideoHudRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255, 255, 255, 0.08)',
  },
  mobileVideoBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(124, 58, 237, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  mobileVideoBadgeDot: {
    color: '#10B981',
    fontSize: 9,
  },
  mobileVideoBadgeText: {
    color: '#DDD6FE',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.5,
  },
  mobileVideoTopicMeta: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  mobileVideoStage: {
    flexDirection: 'row',
    padding: 14,
    backgroundColor: '#090D16',
    gap: 12,
  },
  mobileVideoBlackboard: {
    flex: 1,
    justifyContent: 'center',
  },
  mobileVideoSceneBadge: {
    color: '#A78BFA',
    fontSize: 10,
    fontWeight: '800',
    marginBottom: 4,
    letterSpacing: 0.4,
  },
  mobileVideoSceneTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '800',
    marginBottom: 8,
    lineHeight: 20,
  },
  mobileVideoBulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginBottom: 4,
  },
  mobileVideoBulletDot: {
    color: '#7C3AED',
    fontSize: 11,
    fontWeight: '900',
  },
  mobileVideoBulletText: {
    color: '#CBD5E1',
    fontSize: 11,
    lineHeight: 16,
    flex: 1,
  },
  mobileVideoFormulaBox: {
    backgroundColor: 'rgba(124, 58, 237, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
    marginTop: 6,
    borderWidth: 1,
    borderColor: 'rgba(124, 58, 237, 0.4)',
    alignSelf: 'flex-start',
  },
  mobileVideoFormulaText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '700',
    fontFamily: 'monospace',
  },
  mobileTeacherAvatarCol: {
    width: 90,
    alignItems: 'center',
    justifyContent: 'center',
    borderLeftWidth: 1,
    borderLeftColor: 'rgba(255, 255, 255, 0.08)',
    paddingLeft: 8,
  },
  mobileTeacherAvatarRing: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#1E1B4B',
    borderWidth: 2,
    borderColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  mobileTeacherIcon: {
    fontSize: 28,
  },
  mobileTeacherName: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    textAlign: 'center',
  },
  mobileTeacherTitle: {
    color: '#94A3B8',
    fontSize: 9,
    textAlign: 'center',
  },
  mobileTeacherUniformBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 4,
  },
  mobileTeacherUniformText: {
    color: '#FCD34D',
    fontSize: 8,
    fontWeight: '700',
  },
  mobileVideoSubtitlesBox: {
    backgroundColor: 'rgba(11, 15, 25, 0.9)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginHorizontal: 12,
    marginBottom: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  mobileVideoSubtitlesSpeaker: {
    color: '#A78BFA',
    fontSize: 11,
    fontWeight: '800',
  },
  mobileVideoSubtitlesText: {
    color: '#F8FAFC',
    fontSize: 11,
    lineHeight: 16,
    fontStyle: 'italic',
  },
  mobileVideoScrubberTrack: {
    height: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    width: '100%',
  },
  mobileVideoScrubberFill: {
    height: 4,
    backgroundColor: '#7C3AED',
  },
  mobileVideoControlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#0F172A',
  },
  mobileVideoPlayBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#7C3AED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mobileVideoPlayBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  mobileVideoNavBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  mobileVideoNavBtnText: {
    color: '#CBD5E1',
    fontSize: 10,
    fontWeight: '700',
  },
  mobileVideoAskDoubtBtn: {
    backgroundColor: 'rgba(124, 58, 237, 0.25)',
    borderWidth: 1,
    borderColor: '#7C3AED',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 6,
  },
  mobileVideoAskDoubtText: {
    color: '#DDD6FE',
    fontSize: 11,
    fontWeight: '700',
  },
});
