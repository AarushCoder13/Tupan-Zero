export interface TeacherAvatar {
  id: string;
  displayName: string;
  title: string;
  jacketColor: string;
  accentColor: string;
  tieColor: string;
  badgeText: string;
  gender: 'male' | 'female' | 'neutral';
  glasses: boolean;
  languages: string[];
}

export const DEFAULT_TEACHER: TeacherAvatar = {
  id: 'tupan_prof_primary',
  displayName: 'Professor Tupan',
  title: 'Lead Tupan AI Master Teacher',
  jacketColor: '#1E1B4B', // Deep navy
  accentColor: '#7C3AED', // Tupan Purple
  tieColor: '#4F46E5',    // Indigo
  badgeText: 'Tupan Zero',
  gender: 'neutral',
  glasses: true,
  languages: ['English', 'Hindi'],
};

export type SceneType =
  | 'intro'
  | 'objectives'
  | 'concept'
  | 'diagram'
  | 'formula'
  | 'demonstration'
  | 'example'
  | 'revision'
  | 'summary';

export type TeacherGesture =
  | 'welcome'
  | 'explaining'
  | 'pointing_board'
  | 'thinking'
  | 'celebrating'
  | 'nodding';

export interface DiagramElement {
  id: string;
  label: string;
  sublabel?: string;
  x: number; // percentage 0 - 100
  y: number; // percentage 0 - 100
  color?: string;
  type?: 'box' | 'circle' | 'atom' | 'source' | 'lens' | 'battery' | 'resistor' | 'vector';
}

export interface DiagramConnection {
  from: string;
  to: string;
  label?: string;
  dashed?: boolean;
}

export interface DiagramSpec {
  type: 'flowchart' | 'circuit' | 'molecular' | 'ray_optics' | 'coordinate_graph' | 'timeline' | 'cycle' | 'concept_map';
  title: string;
  caption: string;
  elements: DiagramElement[];
  connections?: DiagramConnection[];
  graphFormula?: string;
}

export interface SubtitleCue {
  start: number; // seconds
  end: number;   // seconds
  text: string;
}

export interface VideoScene {
  id: string;
  sceneNumber: number;
  title: string;
  sceneType: SceneType;
  narration: string;
  narrationHindi?: string;
  teacherGesture: TeacherGesture;
  boardContent: {
    headline: string;
    bulletPoints: string[];
    formulas?: string[];
    diagramSpec?: DiagramSpec;
    highlightNotes?: string;
    practiceQuestion?: {
      question: string;
      options: string[];
      answer: string;
      explanation: string;
    };
  };
  subtitles: SubtitleCue[];
  duration: number; // in seconds
}

export interface VideoLessonPayload {
  cacheKey: string;
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  language: string;
  teacher: TeacherAvatar;
  totalDuration: number;
  scenes: VideoScene[];
  assetPath?: string | null;
  videoUrl?: string | null;
  isCached: boolean;
  generatedAt: string;
  contentVersion: string;
}
