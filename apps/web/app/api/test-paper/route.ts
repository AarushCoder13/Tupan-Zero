import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { getSupabaseAdmin } from '@/lib/supabase';
import { requireStudent } from '@/lib/require-student';

export const runtime = 'nodejs';
export const maxDuration = 120;

export interface TestQuestion {
  id: string;
  questionNumber: number;
  questionText: string;
  marks: number;
  section: string;
  type: 'short' | 'reasoning' | 'numerical' | 'long';
  hints?: string;
  expectedKeywords?: string[];
}

export interface TestPaperResult {
  totalMarks: number;
  marksObtained: number;
  percentage: number;
  grade: string;
  overallFeedback: string;
  questionFeedback: {
    questionId: string;
    questionNumber: number;
    marksAwarded: number;
    maxMarks: number;
    feedback: string;
    modelAnswer: string;
  }[];
}

// Generate default structured questions if offline or fallback
function generateDeterministicQuestions(subject: string, topic: string, chapter: string): TestQuestion[] {
  return [
    {
      id: 'q1',
      questionNumber: 1,
      section: 'Section A (Short Answer)',
      marks: 2,
      type: 'short',
      questionText: `State the fundamental definition and core scientific principle governing "${topic}".`,
      expectedKeywords: ['definition', 'law', 'principle'],
    },
    {
      id: 'q2',
      questionNumber: 2,
      section: 'Section B (Conceptual Reasoning)',
      marks: 3,
      type: 'reasoning',
      questionText: `Explain why "${topic}" is significant in ${subject}. Provide at least two key observations or conditions under which this phenomenon occurs.`,
      expectedKeywords: ['conditions', 'cause', 'effect', 'relationship'],
    },
    {
      id: 'q3',
      questionNumber: 3,
      section: 'Section C (Analytical & Numerical Application)',
      marks: 5,
      type: 'numerical',
      questionText: `Derive the mathematical relationship or solve a step-by-step problem illustrating "${topic}". Clearly state the formulas, SI units, and intermediate calculations.`,
      expectedKeywords: ['formula', 'derivation', 'calculation', 'units'],
    },
    {
      id: 'q4',
      questionNumber: 4,
      section: 'Section D (Long Answer & Real-World Case Study)',
      marks: 5,
      type: 'long',
      questionText: `Discuss a practical engineering or everyday application of "${topic}". How does changing key variables alter the final outcome? Support your explanation with a brief conceptual diagram description.`,
      expectedKeywords: ['application', 'variables', 'diagram', 'conclusion'],
    },
    {
      id: 'q5',
      questionNumber: 5,
      section: 'Section E (Board Exam High-Yield Check)',
      marks: 5,
      type: 'long',
      questionText: `What are common misconceptions or errors students make when applying "${topic}" in examinations? State how to avoid them with correct scientific terminology.`,
      expectedKeywords: ['misconceptions', 'correct method', 'precautions'],
    },
  ];
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { action = 'generate', grade, subject, chapter, topic, board = 'CBSE', studentAnswers, questions } = body;

    if (!grade || !subject || !chapter || !topic) {
      return NextResponse.json({ error: 'Class, subject, chapter, and topic are required.' }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

    // -------------------------------------------------------------
    // ACTION 1: GENERATE TEST PAPER
    // -------------------------------------------------------------
    if (action === 'generate') {
      const cacheKey = createHash('sha256')
        .update(`test-paper|${board}|${grade}|${subject}|${chapter}|${topic}`)
        .digest('hex');

      // Check DB Cache if available
      let db: ReturnType<typeof getSupabaseAdmin> | null = null;
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        try { db = getSupabaseAdmin(); } catch {}
      }

      if (db) {
        try {
          const { data } = await db.from('cached_lessons').select('lesson').eq('cache_key', `test_${cacheKey}`).maybeSingle();
          if (data?.lesson?.testPaper) {
            return NextResponse.json({ questions: data.lesson.testPaper, cached: true });
          }
        } catch {}
      }

      if (!apiKey) {
        return NextResponse.json({
          questions: generateDeterministicQuestions(subject, topic, chapter),
          cached: false,
        });
      }

      const prompt = `You are a Senior CBSE & Maharashtra State Board Exam Paper Setter for Class ${grade} ${subject}.
Generate a comprehensive 5-question Sample Test Paper for the specific chapter "${chapter}" and topic "${topic}".
Total Marks: 20 Marks.

Return STRICT JSON ONLY conforming to this array format:
[
  {
    "id": "q1",
    "questionNumber": 1,
    "section": "Section A (Definition & Concept)",
    "marks": 2,
    "type": "short",
    "questionText": "...",
    "expectedKeywords": ["keyword1", "keyword2"]
  },
  {
    "id": "q2",
    "questionNumber": 2,
    "section": "Section B (Scientific Reasoning)",
    "marks": 3,
    "type": "reasoning",
    "questionText": "...",
    "expectedKeywords": ["keyword1", "keyword2"]
  },
  {
    "id": "q3",
    "questionNumber": 3,
    "section": "Section C (Derivation & Problem Solving)",
    "marks": 5,
    "type": "numerical",
    "questionText": "...",
    "expectedKeywords": ["formula", "steps"]
  },
  {
    "id": "q4",
    "questionNumber": 4,
    "section": "Section D (Application & Long Answer)",
    "marks": 5,
    "type": "long",
    "questionText": "...",
    "expectedKeywords": ["application", "analysis"]
  },
  {
    "id": "q5",
    "questionNumber": 5,
    "section": "Section E (Critical Analysis)",
    "marks": 5,
    "type": "long",
    "questionText": "...",
    "expectedKeywords": ["concept", "diagram"]
  }
]
No markdown fences, pure JSON array.`;

      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.25, maxOutputTokens: 2000 },
          }),
        });

        const data = await response.json();
        const text = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('').trim();
        const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
        const parsedQuestions = JSON.parse(cleaned);

        if (Array.isArray(parsedQuestions) && parsedQuestions.length > 0) {
          if (db) {
            try {
              await db.from('cached_lessons').upsert(
                {
                  cache_key: `test_${cacheKey}`,
                  grade,
                  subject,
                  chapter,
                  topic,
                  language: 'English',
                  prompt_version: '2.5',
                  lesson: { testPaper: parsedQuestions },
                },
                { onConflict: 'cache_key' }
              );
            } catch {}
          }
          return NextResponse.json({ questions: parsedQuestions, cached: false });
        }
      } catch {}

      return NextResponse.json({
        questions: generateDeterministicQuestions(subject, topic, chapter),
        cached: false,
      });
    }

    // -------------------------------------------------------------
    // ACTION 2: GRADE / EVALUATE TEST PAPER
    // -------------------------------------------------------------
    if (action === 'grade') {
      const qList: TestQuestion[] = Array.isArray(questions) ? questions : generateDeterministicQuestions(subject, topic, chapter);
      const answers: Record<string, string> = studentAnswers || {};

      if (!apiKey) {
        // Fallback grading heuristic
        let score = 0;
        const totalMarks = qList.reduce((acc, q) => acc + q.marks, 0);
        const questionFeedback = qList.map((q) => {
          const ans = (answers[q.id] || '').trim();
          const wordCount = ans.split(/\s+/).filter(Boolean).length;
          let awarded = 0;
          if (wordCount >= 20) awarded = q.marks;
          else if (wordCount >= 8) awarded = Math.max(1, Math.round(q.marks * 0.6));
          score += awarded;

          return {
            questionId: q.id,
            questionNumber: q.questionNumber,
            marksAwarded: awarded,
            maxMarks: q.marks,
            feedback: ans
              ? `Good attempt! You demonstrated understanding of the core concept. Ensure all standard formulas and SI units are clearly written in board exams.`
              : `No answer provided. Please review chapter notes to solve this question.`,
            modelAnswer: `Standard Board Answer: State definition clearly, include key terms (${(q.expectedKeywords || []).join(', ')}), show step-by-step mathematical reasoning, and conclude with physical significance.`,
          };
        });

        const percentage = Math.round((score / totalMarks) * 100);
        return NextResponse.json({
          totalMarks,
          marksObtained: score,
          percentage,
          grade: percentage >= 85 ? 'A+ (Distinction)' : percentage >= 70 ? 'A (Excellent)' : percentage >= 50 ? 'B (Proficient)' : 'C (Needs Revision)',
          overallFeedback: `You scored ${score}/${totalMarks} (${percentage}%). Review the model answers to maximize your board exam score.`,
          questionFeedback,
        });
      }

      const prompt = `You are an expert CBSE & Maharashtra State Board Senior Examiner grading a student's answer sheet.
Subject: ${subject}
Class: ${grade}
Chapter: ${chapter}
Topic: ${topic}

Questions and Student Submitted Answers:
${qList
  .map(
    (q) => `
[QUESTION ${q.questionNumber}] (Max Marks: ${q.marks})
Question: ${q.questionText}
Keywords Expected: ${(q.expectedKeywords || []).join(', ')}
Student Answer: ${answers[q.id] ? `"${answers[q.id]}"` : '[EMPTY / UNANSWERED]'}
`
  )
  .join('\n')}

EVALUATE STRICTLY BUT CONSTRUCTIVELY.
For each question:
1. marksAwarded (integer between 0 and maxMarks)
2. feedback (2-3 sentences explaining what was good, what was missing, and how to improve)
3. modelAnswer (ideal 100% textbook board answer)

Return STRICT JSON ONLY matching:
{
  "totalMarks": 20,
  "marksObtained": 16,
  "percentage": 80,
  "grade": "A (Distinction)",
  "overallFeedback": "Great conceptual grasp. Work on writing formulas with proper SI units.",
  "questionFeedback": [
    {
      "questionId": "q1",
      "questionNumber": 1,
      "marksAwarded": 2,
      "maxMarks": 2,
      "feedback": "...",
      "modelAnswer": "..."
    }
  ]
}
No markdown fences, pure JSON.`;

      const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 2500 },
        }),
      });

      const data = await response.json();
      const text = data.candidates?.[0]?.content?.parts?.map((p: any) => p.text || '').join('').trim();
      const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
      const result: TestPaperResult = JSON.parse(cleaned);

      return NextResponse.json(result);
    }

    return NextResponse.json({ error: 'Invalid action. Choose generate or grade.' }, { status: 400 });
  } catch (error: any) {
    return NextResponse.json({ error: error?.message || 'Test paper processing failed.' }, { status: 500 });
  }
}
