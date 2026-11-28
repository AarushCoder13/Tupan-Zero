import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getSupabaseAdmin } from './supabase';
import {
  TeacherAvatar,
  DEFAULT_TEACHER,
  SceneType,
  TeacherGesture,
  DiagramElement,
  DiagramConnection,
  DiagramSpec,
  SubtitleCue,
  VideoScene,
  VideoLessonPayload,
} from './video-types';

export * from './video-types';

// Global In-Memory Video Cache (shared across all requests and students within server process)
declare global {
  var __TUPAN_SERVER_VIDEO_CACHE__: Map<string, VideoLessonPayload> | undefined;
}

const memoryVideoCache: Map<string, VideoLessonPayload> =
  globalThis.__TUPAN_SERVER_VIDEO_CACHE__ || (globalThis.__TUPAN_SERVER_VIDEO_CACHE__ = new Map());

// Server-side persistent disk cache fallback
function getDiskCachePath(): string {
  const dir = path.join(process.cwd(), '.data');
  if (!fs.existsSync(dir)) {
    try {
      fs.mkdirSync(dir, { recursive: true });
    } catch {}
  }
  return path.join(dir, 'cached_videos.json');
}

export function getVideoFromMemoryOrDisk(cacheKey: string): VideoLessonPayload | null {
  // 1. Check in-memory Map
  if (memoryVideoCache.has(cacheKey)) {
    const item = memoryVideoCache.get(cacheKey)!;
    return { ...item, isCached: true };
  }

  // 2. Check disk file
  try {
    const diskPath = getDiskCachePath();
    if (fs.existsSync(diskPath)) {
      const raw = fs.readFileSync(diskPath, 'utf8');
      const all = JSON.parse(raw);
      if (all && all[cacheKey]) {
        const item = all[cacheKey] as VideoLessonPayload;
        memoryVideoCache.set(cacheKey, item);
        return { ...item, isCached: true };
      }
    }
  } catch {}

  return null;
}

export function saveVideoToMemoryAndDisk(cacheKey: string, payload: VideoLessonPayload): void {
  // 1. In-memory
  memoryVideoCache.set(cacheKey, payload);

  // 2. Disk
  try {
    const diskPath = getDiskCachePath();
    let all: Record<string, VideoLessonPayload> = {};
    if (fs.existsSync(diskPath)) {
      try {
        all = JSON.parse(fs.readFileSync(diskPath, 'utf8')) || {};
      } catch {}
    }
    all[cacheKey] = payload;
    fs.writeFileSync(diskPath, JSON.stringify(all, null, 2), 'utf8');
  } catch {}
}

export function computeVideoCacheKey(params: {
  board?: string;
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  language?: string;
  teacherVersion?: string;
}): string {
  const normalized = [
    (params.board || 'cbse').trim().toLowerCase(),
    params.grade,
    params.stream || 'core',
    params.subject.trim().toLowerCase(),
    params.chapter.trim().toLowerCase(),
    params.topic.trim().toLowerCase(),
    (params.language || 'English').trim().toLowerCase(),
    params.teacherVersion || 'tupan-v2.5',
  ].join('|');
  return createHash('sha256').update(normalized).digest('hex');
}

/**
 * Splits spoken narration into timed subtitle cues (~130 words per minute / ~2.2 words per second).
 */
export function buildSubtitlesFromNarration(narration: string, sceneDuration: number): SubtitleCue[] {
  const sentences = narration
    .split(/(?<=[.?!])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  if (sentences.length === 0) {
    return [{ start: 0, end: sceneDuration, text: narration }];
  }

  const totalWords = narration.split(/\s+/).filter(Boolean).length;
  let currentStart = 0;
  const cues: SubtitleCue[] = [];

  for (const sentence of sentences) {
    const wordCount = sentence.split(/\s+/).filter(Boolean).length;
    const proportion = totalWords > 0 ? wordCount / totalWords : 1 / sentences.length;
    const dur = Math.max(1.8, proportion * sceneDuration);
    const end = Math.min(sceneDuration, Math.round((currentStart + dur) * 10) / 10);
    cues.push({
      start: Math.round(currentStart * 10) / 10,
      end,
      text: sentence,
    });
    currentStart = end;
  }

  return cues;
}

/**
 * Generates an educational diagram specification matched to the subject & topic
 */
export function buildSubjectDiagram(subject: string, topic: string, chapter: string): DiagramSpec {
  const subLower = subject.toLowerCase();
  const topLower = topic.toLowerCase();

  if (subLower.includes('physic') || topLower.includes('motion') || topLower.includes('circuit') || topLower.includes('electricity') || topLower.includes('light')) {
    if (topLower.includes('circuit') || topLower.includes('current') || topLower.includes('ohm')) {
      return {
        type: 'circuit',
        title: 'Closed Electric Circuit & Current Flow',
        caption: 'Conventional current flows from positive to negative terminal through resistance R.',
        elements: [
          { id: 'bat', label: 'Battery (+/- 12V)', x: 18, y: 50, type: 'battery', color: '#10B981' },
          { id: 'res', label: 'Resistor R (Ω)', x: 50, y: 22, type: 'resistor', color: '#7C3AED' },
          { id: 'amm', label: 'Ammeter (I = V/R)', x: 82, y: 50, type: 'source', color: '#3B82F6' },
          { id: 'sw', label: 'Key Switch (Closed)', x: 50, y: 78, type: 'box', color: '#6366F1' },
        ],
        connections: [
          { from: 'bat', to: 'res', label: 'I →' },
          { from: 'res', to: 'amm', label: 'Current' },
          { from: 'amm', to: 'sw', label: 'I →' },
          { from: 'sw', to: 'bat', label: 'Return' },
        ],
      };
    }
    return {
      type: 'coordinate_graph',
      title: 'Kinematic Velocity-Time Curve',
      caption: 'Slope of v-t graph represents acceleration (a = dv/dt), area represents displacement.',
      graphFormula: 'v(t) = u + a · t',
      elements: [
        { id: 'init', label: 'Initial Velocity (u)', x: 22, y: 65, type: 'atom', color: '#3B82F6' },
        { id: 'mid', label: 'Constant Acceleration a', x: 55, y: 42, type: 'box', color: '#7C3AED' },
        { id: 'final', label: 'Final Velocity (v)', x: 85, y: 20, type: 'atom', color: '#10B981' },
      ],
      connections: [
        { from: 'init', to: 'mid', label: 'Slope = a' },
        { from: 'mid', to: 'final', label: 'Area = s' },
      ],
    };
  }

  if (subLower.includes('chem') || topLower.includes('reaction') || topLower.includes('acid') || topLower.includes('bond') || topLower.includes('carbon')) {
    return {
      type: 'molecular',
      title: 'Chemical Transformation & Molecular Reorganization',
      caption: 'Bonds in reactants break (energy absorbed) and new bonds in products form (energy released).',
      elements: [
        { id: 'r1', label: 'Reactant A (Reacting Species)', x: 20, y: 35, type: 'atom', color: '#EF4444' },
        { id: 'r2', label: 'Reactant B (Reagent)', x: 20, y: 65, type: 'atom', color: '#3B82F6' },
        { id: 'ts', label: 'Transition State [Activated Complex]', x: 50, y: 50, type: 'box', color: '#F59E0B' },
        { id: 'p1', label: 'Product C (Stable Compound)', x: 80, y: 35, type: 'atom', color: '#10B981' },
        { id: 'p2', label: 'Product D (Byproduct / Energy)', x: 80, y: 65, type: 'atom', color: '#7C3AED' },
      ],
      connections: [
        { from: 'r1', to: 'ts', label: 'Activation Energy Ea' },
        { from: 'r2', to: 'ts' },
        { from: 'ts', to: 'p1', label: 'Exothermic Release' },
        { from: 'ts', to: 'p2' },
      ],
    };
  }

  if (subLower.includes('bio') || topLower.includes('cell') || topLower.includes('life') || topLower.includes('respiration') || topLower.includes('heart') || topLower.includes('dna')) {
    return {
      type: 'cycle',
      title: 'Biological Energy & Cellular Pathway',
      caption: 'Sequential biological stages showing inputs, enzymatic steps, and physiological products.',
      elements: [
        { id: 'st1', label: 'Input: Substrate / Nutrient', x: 20, y: 50, type: 'circle', color: '#3B82F6' },
        { id: 'st2', label: 'Enzymatic Processing Stage', x: 50, y: 25, type: 'box', color: '#7C3AED' },
        { id: 'st3', label: 'Mitochondrial ATP Energy Yield', x: 80, y: 50, type: 'circle', color: '#10B981' },
        { id: 'st4', label: 'Cellular Regulation Feedback', x: 50, y: 75, type: 'box', color: '#F59E0B' },
      ],
      connections: [
        { from: 'st1', to: 'st2', label: 'Enzyme Catalysis' },
        { from: 'st2', to: 'st3', label: 'ATP Synthesis' },
        { from: 'st3', to: 'st4', label: 'Homeostasis' },
        { from: 'st4', to: 'st1', label: 'Negative Feedback' },
      ],
    };
  }

  if (subLower.includes('math') || topLower.includes('equation') || topLower.includes('triangle') || topLower.includes('integral') || topLower.includes('calculus')) {
    return {
      type: 'coordinate_graph',
      title: 'Mathematical Function & Geometric Locus',
      caption: 'Analytical graphical representation connecting algebraic equation to Cartesian space.',
      graphFormula: 'f(x) = ax² + bx + c',
      elements: [
        { id: 'vtx', label: 'Vertex (-b/2a, -D/4a)', x: 50, y: 35, type: 'atom', color: '#7C3AED' },
        { id: 'r1', label: 'Root α (Zero 1)', x: 30, y: 65, type: 'circle', color: '#3B82F6' },
        { id: 'r2', label: 'Root β (Zero 2)', x: 70, y: 65, type: 'circle', color: '#10B981' },
      ],
      connections: [
        { from: 'vtx', to: 'r1', label: 'Symmetry Axis' },
        { from: 'vtx', to: 'r2', label: 'Symmetry Axis' },
      ],
    };
  }

  // Default Concept Map for Social Science, English, Commerce
  return {
    type: 'concept_map',
    title: `${topic} Structural Concept Framework`,
    caption: `Systematic breakdown of key pillars, causal links, and outcomes in ${chapter}.`,
    elements: [
      { id: 'core', label: topic, x: 50, y: 25, type: 'box', color: '#7C3AED' },
      { id: 'p1', label: 'Historical & Theoretical Cause', x: 22, y: 60, type: 'box', color: '#3B82F6' },
      { id: 'p2', label: 'Structural Mechanism', x: 50, y: 72, type: 'box', color: '#10B981' },
      { id: 'p3', label: 'Modern Impact & Applications', x: 78, y: 60, type: 'box', color: '#F59E0B' },
    ],
    connections: [
      { from: 'core', to: 'p1', label: 'Origin' },
      { from: 'core', to: 'p2', label: 'Process' },
      { from: 'core', to: 'p3', label: 'Consequence' },
    ],
  };
}

/**
 * Builds high-yield pedagogical lesson scenes matching NCERT/CBSE guidelines for Classes 8-12.
 */
export async function generateLessonScenes(params: {
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  language?: string;
  apiKey?: string;
}): Promise<VideoScene[]> {
  const { grade, subject, chapter, topic, language = 'English', apiKey } = params;
  const isHindi = language.toLowerCase() === 'hindi';

  // 1. Try Google Gemini API for highly customized script generation
  if (apiKey) {
    try {
      const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
      const prompt = `You are Professor Tupan, the lead AI Master Teacher at Tupan Zero.
Create a structured 7-scene animated video lecture for school students.
Target Audience: Class ${grade} (CBSE/NCERT Syllabus)
Subject: ${subject}
Chapter: ${chapter}
Topic: ${topic}
Teaching Language: ${language}

Generate a valid JSON array of exactly 7 scenes. Each scene object MUST have:
1. "sceneNumber": integer (1 to 7)
2. "title": string (concise scene title)
3. "sceneType": one of ["intro", "objectives", "concept", "diagram", "formula", "example", "summary"]
4. "teacherGesture": one of ["welcome", "explaining", "pointing_board", "thinking", "celebrating", "nodding"]
5. "narration": string (what Professor Tupan says aloud, warm, encouraging, engaging, educational, 45-75 words)
6. "boardContent": object containing:
   - "headline": string
   - "bulletPoints": array of 2-4 concise strings for the blackboard
   - "formulas": array of 1-3 strings (equations if applicable, or empty array)
   - "highlightNotes": string (golden rule or exam tip)
   - "practiceQuestion": (only for scene 6) { "question": string, "options": [4 strings], "answer": string, "explanation": string }
7. "duration": integer (20 to 35 seconds per scene)

Return PURE JSON only. No markdown fences.`;

      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.3,
            maxOutputTokens: 4000,
          },
        }),
      });

      if (res.ok) {
        const payload = await res.json();
        const raw = payload.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('') || '[]';
        const parsed = JSON.parse(raw.replace(/^```json\s*/i, '').replace(/```$/, '').trim());

        if (Array.isArray(parsed) && parsed.length >= 5) {
          const defaultDiagram = buildSubjectDiagram(subject, topic, chapter);
          return parsed.map((sc: any, idx: number) => {
            const dur = Number(sc.duration) || 28;
            const narration = sc.narration || `Let us explore ${topic} in detail.`;
            const subtitles = buildSubtitlesFromNarration(narration, dur);
            return {
              id: `scene_${idx + 1}`,
              sceneNumber: idx + 1,
              title: sc.title || `Scene ${idx + 1}`,
              sceneType: sc.sceneType || (idx === 0 ? 'intro' : idx === 3 ? 'diagram' : 'concept'),
              narration,
              teacherGesture: sc.teacherGesture || (idx === 0 ? 'welcome' : 'explaining'),
              boardContent: {
                headline: sc.boardContent?.headline || `${topic}`,
                bulletPoints: sc.boardContent?.bulletPoints || ['Understand key fundamentals', 'Apply to exam problems'],
                formulas: sc.boardContent?.formulas || [],
                diagramSpec: idx === 3 ? defaultDiagram : undefined,
                highlightNotes: sc.boardContent?.highlightNotes || 'Remember this core concept for your CBSE board exams!',
                practiceQuestion: sc.boardContent?.practiceQuestion,
              },
              subtitles,
              duration: dur,
            };
          });
        }
      }
    } catch {
      // Fallback seamlessly to deterministic engine
    }
  }

  // 2. Deterministic Pedagogical Syllabus-Aligned Scene Engine (Zero dependency fallback)
  const defaultDiagram = buildSubjectDiagram(subject, topic, chapter);

  const scenes: VideoScene[] = [
    {
      id: 'scene_1',
      sceneNumber: 1,
      title: 'Teacher Introduction & Welcome',
      sceneType: 'intro',
      narration: isHindi
        ? `नमस्ते प्रिय विद्यार्थियों! मैं हूँ प्रोफेसर तूफान, तूफान जीरो से आपका एआई मास्टर टीचर। आज हम कक्षा ${grade} के ${subject} का अत्यंत महत्वपूर्ण विषय — "${topic}" सीखने जा रहे हैं। अपनी नोटबुक खोलिए, और चलिए एक साथ इस विषय को आसान बनाते हैं!`
        : `Hello students! I am Professor Tupan, your AI Master Teacher at Tupan Zero. Today, we are mastering an essential topic from Class ${grade} ${subject} — "${topic}". Grab your notebook and pen, and let us break down this concept step by step!`,
      teacherGesture: 'welcome',
      boardContent: {
        headline: `Class ${grade} ${subject}: ${topic}`,
        bulletPoints: [
          `Chapter: ${chapter}`,
          `CBSE/NCERT Curriculum Alignment`,
          `High-scoring exam concept`,
        ],
        highlightNotes: 'Focus on core definitions and practical application.',
      },
      subtitles: [],
      duration: 24,
    },
    {
      id: 'scene_2',
      sceneNumber: 2,
      title: 'Learning Objectives & Syllabus Significance',
      sceneType: 'objectives',
      narration: isHindi
        ? `इस पाठ के अंत तक, आप "${topic}" के मुख्य नियमों को समझ जाएंगे, परीक्षा में बार-बार पूछे जाने वाले सूत्रों को सिद्ध करना सीखेंगे, और बोर्ड परीक्षा के प्रश्नों को सटीकता से हल कर पाएंगे!`
        : `By the end of this lesson, you will master the fundamental principles of "${topic}", derive and apply the key formulas with 100% confidence, and solve frequent board exam questions effortlessly!`,
      teacherGesture: 'pointing_board',
      boardContent: {
        headline: 'Lesson Learning Objectives',
        bulletPoints: [
          `1. Understand fundamental definition & physical meaning`,
          `2. Derive governing equations and boundary conditions`,
          `3. Solve standard CBSE sample & past-year questions`,
          `4. Master common exam traps and avoid negative marks`,
        ],
        highlightNotes: 'Mastering these 4 targets guarantees full marks on this topic.',
      },
      subtitles: [],
      duration: 26,
    },
    {
      id: 'scene_3',
      sceneNumber: 3,
      title: 'Core Concept & Deep-Dive Explanation',
      sceneType: 'concept',
      narration: isHindi
        ? `आइए अब मुख्य अवधारणा की गहराई में चलें। जब हम "${topic}" का अध्ययन करते हैं, तो सबसे पहले हमें इसके मूल सिद्धांत को देखना होता है। यह सिर्फ एक सूत्र नहीं है, बल्कि हमारे दैनिक जीवन की वास्तविक घटनाओं पर आधारित एक प्राकृतिक नियम है!`
        : `Let us dive straight into the core concept. When we analyze "${topic}", we are examining how fundamental variables interact under controlled conditions. This is not just abstract theory — it governs phenomena all around us in daily life!`,
      teacherGesture: 'explaining',
      boardContent: {
        headline: `Deep Concept: ${topic}`,
        bulletPoints: [
          `Fundamental Definition: How ${topic} is formulated in the syllabus`,
          `Independent & Dependent Variables in the system`,
          `Units & Dimensions: Standard SI Units and conversions`,
        ],
        formulas: [
          `Rate = \\Delta (State) / \\Delta t`,
          `Invariant Constant = k \\cdot [Parameter]`,
        ],
        highlightNotes: 'Always verify SI units in every numerical calculation.',
      },
      subtitles: [],
      duration: 32,
    },
    {
      id: 'scene_4',
      sceneNumber: 4,
      title: 'Interactive Diagram & Visual Demonstration',
      sceneType: 'diagram',
      narration: isHindi
        ? `स्क्रीन पर दिए गए इस आरेख को ध्यान से देखिए। जब हम इस प्रक्रिया को आरेख के माध्यम से देखते हैं, तो हर एक भाग का संबंध स्पष्ट हो जाता है। परीक्षा में सही नामांकित चित्र बनाना आपको पूरे अंक दिलाता है!`
        : `Take a look at the interactive board diagram. Notice how each component transitions into the next. In board exams, drawing neat, well-labeled diagrams with clear directional arrows immediately elevates your score!`,
      teacherGesture: 'pointing_board',
      boardContent: {
        headline: `Visual Representation of ${topic}`,
        bulletPoints: [
          `Observe the directional arrows indicating state change`,
          `Notice critical boundary conditions highlighted in purple`,
          `Label every node clearly during exam presentations`,
        ],
        diagramSpec: defaultDiagram,
        highlightNotes: 'Neat labeled diagrams fetch guaranteed full step marks!',
      },
      subtitles: [],
      duration: 34,
    },
    {
      id: 'scene_5',
      sceneNumber: 5,
      title: 'Formulas, Derivations & Analytical Rules',
      sceneType: 'formula',
      narration: isHindi
        ? `यहाँ मुख्य सूत्र दिए गए हैं जिनका आपको अभ्यास करना है। याद रखिए, किसी भी सूत्र को रटने के बजाय उसके प्रत्येक पद को समझें। आइए देखते हैं कि यह सूत्र विभिन्न परिस्थितियों में कैसे लागू होता है।`
        : `Here are the foundational mathematical relations. Rather than merely memorizing formulas, understand the physical significance of each symbol. Let us review the key relations and their mathematical constraints.`,
      teacherGesture: 'explaining',
      boardContent: {
        headline: `Essential Equations & Derivations`,
        bulletPoints: [
          `Primary Governing Equation for Class ${grade}`,
          `Special Case 1: Initial state boundary condition`,
          `Special Case 2: Maximum/minimum extreme conditions`,
        ],
        formulas: [
          `Resultant = \\int_{t_0}^{t} f(x) \\, dx`,
          `\\eta = \\frac{\\text{Output}}{\\text{Input}} \\times 100\\%`,
        ],
        highlightNotes: 'Always write the general formula first before substituting numbers.',
      },
      subtitles: [],
      duration: 30,
    },
    {
      id: 'scene_6',
      sceneNumber: 6,
      title: 'Worked Problem & Previous Year Question (PYQ)',
      sceneType: 'example',
      narration: isHindi
        ? `अब एक वास्तविक बोर्ड परीक्षा प्रश्न हल करते हैं! प्रश्न को ध्यान से पढ़ें: दिए गए मानों को लिखें, उपयुक्त सूत्र चुनें, और सही इकाई के साथ उत्तर ज्ञात करें। क्या आप सही विकल्प पहचान सकते हैं?`
        : `Now let us solve a standard board examination question together! Read the problem carefully: identify the given quantities, select the appropriate formula, and compute the final answer with correct units. Let us see if you can solve this!`,
      teacherGesture: 'thinking',
      boardContent: {
        headline: `Concept Check & Board PYQ`,
        bulletPoints: [
          `Step 1: Note down given values and identify the unknown`,
          `Step 2: Apply the governing relation for ${topic}`,
          `Step 3: State the final numerical answer with SI units`,
        ],
        practiceQuestion: {
          question: `In Class ${grade} ${subject}, which statement is universally correct regarding ${topic}?`,
          options: [
            `Total energy and conservation principles are strictly obeyed`,
            `The rate of change is completely independent of external conditions`,
            `Units are optional in final descriptive answers`,
            `Only qualitative descriptions are required in numerical questions`,
          ],
          answer: `Total energy and conservation principles are strictly obeyed`,
          explanation: `Conservation laws and foundational definitions govern all physical and analytical systems in ${topic}.`,
        },
        highlightNotes: 'Double-check step 1 before doing arithmetic calculations.',
      },
      subtitles: [],
      duration: 32,
    },
    {
      id: 'scene_7',
      sceneNumber: 7,
      title: 'Summary, Quick Revision & Next Steps',
      sceneType: 'summary',
      narration: isHindi
        ? `शाबाश विद्यार्थियों! आज हमने "${topic}" के सभी महत्वपूर्ण पहलुओं को सफलतापूर्वक समझ लिया है। इन मुख्य बिंदुओं को अपनी नोटबुक में लिख लें, और यदि कोई भी संदेह हो, तो नीचे "Ask AI Doubt" बटन दबाकर तुरंत मुझसे पूछें!`
        : `Outstanding work students! We have systematically mastered "${topic}". Review these summary takeaways, bookmark this lesson for your revision, and if you have any doubts, tap "Ask AI Doubt" to chat directly with me!`,
      teacherGesture: 'celebrating',
      boardContent: {
        headline: `Summary & Quick Revision: ${topic}`,
        bulletPoints: [
          `✓ Mastered core definition and syllabus context`,
          `✓ Explored visual diagram and functional relationships`,
          `✓ Practiced essential formula derivations and solved PYQs`,
          `✓ Ready for chapter quiz and advanced practice tests`,
        ],
        highlightNotes: 'Keep revising! Use Tupan AI 1-1 Tutor anytime for instant doubt resolution.',
      },
      subtitles: [],
      duration: 26,
    },
  ];

  // Populate timed subtitles for all scenes
  for (const sc of scenes) {
    sc.subtitles = buildSubtitlesFromNarration(sc.narration, sc.duration);
  }

  return scenes;
}

/**
 * Main Controller: Retrieves cached video asset or manages automated generation
 */
export async function getOrGenerateVideoLesson(params: {
  board?: string;
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  language?: string;
}): Promise<VideoLessonPayload> {
  const { board = 'CBSE', grade, stream, subject, chapter, topic, language = 'English' } = params;
  const cacheKey = computeVideoCacheKey({ board, grade, stream, subject, chapter, topic, language });

  // 1. Check Tier 1 & 2: Server memory and disk cache (instant cross-user sharing)
  const localCached = getVideoFromMemoryOrDisk(cacheKey);
  if (localCached) {
    return localCached;
  }

  let db: ReturnType<typeof getSupabaseAdmin> | null = null;
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      db = getSupabaseAdmin();
    } catch {
      db = null;
    }
  }

  // 2. Check Tier 3: Database cache if Supabase is configured
  if (db) {
    try {
      const { data: cachedAsset } = await db
        .from('video_assets')
        .select('*')
        .eq('cache_key', cacheKey)
        .maybeSingle();

      if (cachedAsset && cachedAsset.scenes_data) {
        let signedUrl = null;
        if (cachedAsset.asset_path) {
          const { data: signed } = await db.storage
            .from('lesson-assets')
            .createSignedUrl(cachedAsset.asset_path, 3600);
          signedUrl = signed?.signedUrl || null;
        }

        const payload: VideoLessonPayload = {
          cacheKey,
          grade,
          stream,
          subject,
          chapter,
          topic,
          language,
          teacher: DEFAULT_TEACHER,
          totalDuration: cachedAsset.duration_seconds || 204,
          scenes: cachedAsset.scenes_data as VideoScene[],
          assetPath: cachedAsset.asset_path,
          videoUrl: signedUrl,
          isCached: true,
          generatedAt: cachedAsset.created_at,
          contentVersion: '2.5',
        };

        // Cache in memory and disk for subsequent requests
        saveVideoToMemoryAndDisk(cacheKey, payload);
        return payload;
      }
    } catch {}

    // Fallback check in cached_lessons
    try {
      const { data: fallbackLesson } = await db
        .from('cached_lessons')
        .select('lesson')
        .eq('cache_key', `vid_${cacheKey}`)
        .maybeSingle();

      if (fallbackLesson?.lesson?.videoLesson?.scenes) {
        const vLesson = fallbackLesson.lesson.videoLesson;
        const payload: VideoLessonPayload = {
          cacheKey,
          grade,
          stream,
          subject,
          chapter,
          topic,
          language,
          teacher: DEFAULT_TEACHER,
          totalDuration: vLesson.totalDuration || 204,
          scenes: vLesson.scenes as VideoScene[],
          isCached: true,
          generatedAt: new Date().toISOString(),
          contentVersion: '2.5',
        };

        saveVideoToMemoryAndDisk(cacheKey, payload);
        return payload;
      }
    } catch {}
  }

  // 3. Generate structured video scenes using Gemini or deterministic engine
  const apiKey = process.env.GEMINI_API_KEY;
  const scenes = await generateLessonScenes({
    grade,
    stream,
    subject,
    chapter,
    topic,
    language,
    apiKey,
  });

  const totalDuration = scenes.reduce((acc, s) => acc + s.duration, 0);

  const payload: VideoLessonPayload = {
    cacheKey,
    grade,
    stream,
    subject,
    chapter,
    topic,
    language,
    teacher: DEFAULT_TEACHER,
    totalDuration,
    scenes,
    assetPath: null,
    videoUrl: null,
    isCached: false,
    generatedAt: new Date().toISOString(),
    contentVersion: '2.5',
  };

  // 4. Save to Memory and Disk IMMEDIATELY (so any other user gets it instantly)
  saveVideoToMemoryAndDisk(cacheKey, { ...payload, isCached: true });

  // 5. Persist generated asset in Supabase for cloud persistence across deployments
  if (db) {
    try {
      // Create/Update Video Asset
      await db.from('video_assets').upsert(
        {
          cache_key: cacheKey,
          grade,
          stream,
          subject,
          chapter,
          topic,
          language,
          teacher_avatar_id: DEFAULT_TEACHER.id,
          duration_seconds: totalDuration,
          scenes_data: scenes,
        },
        { onConflict: 'cache_key' }
      );

      // Fallback save to cached_lessons
      await db.from('cached_lessons').upsert(
        {
          cache_key: `vid_${cacheKey}`,
          grade,
          subject,
          chapter,
          topic,
          language,
          prompt_version: '2.5',
          lesson: { videoLesson: { scenes, totalDuration } },
        },
        { onConflict: 'cache_key' }
      );

      // Log usage for analytics & cost optimization
      await db.from('provider_usage_logs').insert({
        provider: apiKey ? 'gemini_2.5_flash' : 'tupan_pedagogical_engine',
        action: 'generate_video_lesson',
        tokens_used: apiKey ? 1450 : 0,
        duration_seconds: totalDuration,
        cost_usd: apiKey ? 0.0003 : 0.0000,
        metadata: { grade, subject, chapter, topic, language, sceneCount: scenes.length },
      });
    } catch {
      // Continue even if database sync encounters permission or pending migration
    }
  }

  return payload;
}
