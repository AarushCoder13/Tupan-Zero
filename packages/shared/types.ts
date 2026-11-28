export type Grade = 8 | 9 | 10 | 11 | 12;
export type Stream = 'Science' | 'Commerce' | 'Arts';
export type TutorRole = 'user' | 'assistant';
export type TutorMessage = { role: TutorRole; content: string; time?: string };
export type LessonQuizQuestion = { question: string; options: string[]; answer: string; explanation: string };
export type LessonDiagram = { nodes: { id: string; label: string; detail?: string }[]; edges: { from: string; to: string; label?: string }[] };
export type GeneratedLesson = { title: string; learning_objectives: string[]; explanation: string; worked_example: string; diagram_description: string; diagram: LessonDiagram; key_points: string[]; quiz: LessonQuizQuestion[] };

export interface CourseSubject {
  id: string;
  subject: string;
  stream?: Stream;
  icon: string;
  accent: string;
  bgLight: string;
  description: string;
  board: string;
  chapters: CourseChapter[];
}

export interface CourseChapter {
  id: string;
  number: number;
  title: string;
  description: string;
  topics: CourseTopic[];
}

export interface CourseTopic {
  id: string;
  title: string;
  durationMinutes: number;
  description?: string;
  teacher?: {
    name: string;
    role: string;
    avatar?: string;
  };
}

export interface BookmarkItem {
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  createdAt: string;
}

export interface PersonalNoteItem {
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic: string;
  content: string;
  updatedAt: string;
}

export interface GlobalSearchResult {
  type: 'subject' | 'chapter' | 'topic' | 'note';
  title: string;
  subtitle: string;
  grade: number;
  stream?: string;
  subject: string;
  chapter: string;
  topic?: string;
}
