'use client';

import React, { useState, useEffect } from 'react';

interface TestQuestion {
  id: string;
  questionNumber: number;
  questionText: string;
  marks: number;
  section: string;
  type: 'short' | 'reasoning' | 'numerical' | 'long';
  hints?: string;
  expectedKeywords?: string[];
}

interface TestPaperResult {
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

interface SampleTestPaperProps {
  grade: number;
  board: string;
  subject: string;
  chapter: string;
  topic: string;
  apiHeaders?: () => Promise<Record<string, string>>;
}

export default function SampleTestPaper({
  grade,
  board,
  subject,
  chapter,
  topic,
  apiHeaders,
}: SampleTestPaperProps) {
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [studentAnswers, setStudentAnswers] = useState<Record<string, string>>({});
  const [loadingQuestions, setLoadingQuestions] = useState(true);
  const [gradingBusy, setGradingBusy] = useState(false);
  const [result, setResult] = useState<TestPaperResult | null>(null);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<'paper' | 'results'>('paper');

  // Load questions on mount or when topic changes
  useEffect(() => {
    let isMounted = true;
    async function loadTest() {
      setLoadingQuestions(true);
      setError('');
      setResult(null);
      setStudentAnswers({});
      setActiveTab('paper');

      try {
        const headers = apiHeaders ? await apiHeaders() : { 'Content-Type': 'application/json' };
        const res = await fetch('/api/test-paper', {
          method: 'POST',
          headers,
          body: JSON.stringify({
            action: 'generate',
            grade,
            board,
            subject,
            chapter,
            topic,
          }),
        });
        const data = await res.json();
        if (data.questions && isMounted) {
          setQuestions(data.questions);
        }
      } catch (err: any) {
        if (isMounted) setError('Could not prepare the sample test paper.');
      } finally {
        if (isMounted) setLoadingQuestions(false);
      }
    }

    loadTest();
    return () => {
      isMounted = false;
    };
  }, [grade, board, subject, chapter, topic]);

  async function handleGradeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setGradingBusy(true);
    setError('');

    try {
      const headers = apiHeaders ? await apiHeaders() : { 'Content-Type': 'application/json' };
      const res = await fetch('/api/test-paper', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          action: 'grade',
          grade,
          board,
          subject,
          chapter,
          topic,
          questions,
          studentAnswers,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Evaluation failed.');

      setResult(data);
      setActiveTab('results');
    } catch (err: any) {
      setError(err?.message || 'Failed to grade test paper.');
    } finally {
      setGradingBusy(false);
    }
  }

  const answeredCount = Object.values(studentAnswers).filter((a) => a && a.trim().length > 0).length;
  const totalQuestions = questions.length || 5;

  return (
    <div
      style={{
        background: '#FFFFFF',
        borderRadius: '20px',
        border: '1px solid #E2E8F0',
        padding: '28px 24px',
        boxShadow: '0 4px 16px rgba(0, 0, 0, 0.03)',
        marginTop: '20px',
      }}
    >
      {/* Test Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          borderBottom: '1px solid #F1F5F9',
          paddingBottom: '18px',
          marginBottom: '20px',
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px' }}>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                textTransform: 'uppercase',
                background: '#EEF2FF',
                color: '#4F46E5',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              {board} Board Assessment
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                background: '#ECFDF5',
                color: '#059669',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              Max Marks: 20
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 700,
                background: '#FEF3C7',
                color: '#B45309',
                padding: '3px 8px',
                borderRadius: '6px',
              }}
            >
              Time: 25 Mins
            </span>
          </div>
          <h3 style={{ margin: 0, fontSize: '20px', fontWeight: 800, color: '#0F172A' }}>
            📝 Sample Test Paper · {topic}
          </h3>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748B' }}>
            Chapter: {chapter} · Class {grade}th {subject}
          </p>
        </div>

        {result && (
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={() => setActiveTab('paper')}
              style={{
                padding: '8px 14px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 700,
                background: activeTab === 'paper' ? '#4F46E5' : '#F1F5F9',
                color: activeTab === 'paper' ? '#FFFFFF' : '#475569',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Test Sheet
            </button>
            <button
              onClick={() => setActiveTab('results')}
              style={{
                padding: '8px 14px',
                borderRadius: '10px',
                fontSize: '13px',
                fontWeight: 700,
                background: activeTab === 'results' ? '#059669' : '#ECFDF5',
                color: activeTab === 'results' ? '#FFFFFF' : '#059669',
                border: 'none',
                cursor: 'pointer',
              }}
            >
              Scorecard ({result.marksObtained}/{result.totalMarks})
            </button>
          </div>
        )}
      </div>

      {loadingQuestions ? (
        <div style={{ padding: '40px 20px', textAlign: 'center' }}>
          <div
            style={{
              width: '32px',
              height: '32px',
              border: '3px solid #E2E8F0',
              borderTopColor: '#4F46E5',
              borderRadius: '50%',
              margin: '0 auto 12px',
              animation: 'spin 0.8s linear infinite',
            }}
          />
          <p style={{ margin: 0, fontSize: '14px', color: '#64748B' }}>
            Preparing board standard sample test paper with model questions…
          </p>
        </div>
      ) : activeTab === 'results' && result ? (
        /* SCORECARD & FEEDBACK VIEW */
        <div>
          {/* Result Banner */}
          <div
            style={{
              background: result.percentage >= 70 ? 'linear-gradient(135deg, #ECFDF5 0%, #D1FAE5 100%)' : '#FFFBEB',
              border: `1.5px solid ${result.percentage >= 70 ? '#10B981' : '#F59E0B'}`,
              borderRadius: '16px',
              padding: '24px',
              marginBottom: '24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '16px',
            }}
          >
            <div>
              <span
                style={{
                  fontSize: '12px',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  color: result.percentage >= 70 ? '#065F46' : '#92400E',
                }}
              >
                Official AI Examiner Evaluation · {result.grade}
              </span>
              <h2
                style={{
                  fontSize: '32px',
                  fontWeight: 900,
                  margin: '6px 0',
                  color: result.percentage >= 70 ? '#047857' : '#B45309',
                }}
              >
                {result.marksObtained} / {result.totalMarks} Marks ({result.percentage}%)
              </h2>
              <p style={{ margin: 0, fontSize: '14px', color: '#334155', maxWidth: '600px' }}>
                {result.overallFeedback}
              </p>
            </div>

            <button
              onClick={() => {
                setActiveTab('paper');
                setResult(null);
                setStudentAnswers({});
              }}
              style={{
                background: '#FFFFFF',
                border: '1px solid #CBD5E1',
                padding: '10px 18px',
                borderRadius: '12px',
                fontWeight: 700,
                fontSize: '13px',
                color: '#1E293B',
                cursor: 'pointer',
                boxShadow: '0 2px 6px rgba(0,0,0,0.05)',
              }}
            >
              🔄 Retake Test Paper
            </button>
          </div>

          {/* Question by Question Feedback */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
            {result.questionFeedback.map((fb, idx) => {
              const originalQ = questions.find((q) => q.id === fb.questionId);
              const studentText = studentAnswers[fb.questionId] || '[Not Answered]';
              const isFullMarks = fb.marksAwarded === fb.maxMarks;

              return (
                <div
                  key={fb.questionId || idx}
                  style={{
                    background: '#F8FAFC',
                    border: '1px solid #E2E8F0',
                    borderRadius: '14px',
                    padding: '18px 20px',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginBottom: '10px',
                    }}
                  >
                    <strong style={{ fontSize: '14px', color: '#0F172A' }}>
                      Question {fb.questionNumber}
                    </strong>
                    <span
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        fontSize: '12px',
                        fontWeight: 800,
                        background: isFullMarks ? '#DCFCE7' : fb.marksAwarded > 0 ? '#FEF3C7' : '#FEE2E2',
                        color: isFullMarks ? '#15803D' : fb.marksAwarded > 0 ? '#B45309' : '#B91C1C',
                      }}
                    >
                      {fb.marksAwarded} / {fb.maxMarks} Marks
                    </span>
                  </div>

                  <p style={{ margin: '0 0 10px', fontSize: '14px', color: '#334155', fontWeight: 600 }}>
                    {originalQ?.questionText}
                  </p>

                  <div
                    style={{
                      background: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      fontSize: '13px',
                      color: '#475569',
                      marginBottom: '10px',
                    }}
                  >
                    <strong style={{ display: 'block', fontSize: '11px', color: '#94A3B8', marginBottom: '4px' }}>
                      YOUR SUBMITTED ANSWER:
                    </strong>
                    {studentText}
                  </div>

                  <div
                    style={{
                      background: '#F0FDF4',
                      border: '1px solid #BBF7D0',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      fontSize: '13px',
                      color: '#166534',
                      marginBottom: '10px',
                    }}
                  >
                    <strong style={{ display: 'block', fontSize: '11px', color: '#15803D', marginBottom: '4px' }}>
                      EXAMINER FEEDBACK:
                    </strong>
                    {fb.feedback}
                  </div>

                  <div
                    style={{
                      background: '#EFF6FF',
                      border: '1px solid #BFDBFE',
                      borderRadius: '10px',
                      padding: '12px 14px',
                      fontSize: '13px',
                      color: '#1E40AF',
                    }}
                  >
                    <strong style={{ display: 'block', fontSize: '11px', color: '#2563EB', marginBottom: '4px' }}>
                      MODEL TEXTBOOK ANSWER FOR FULL MARKS:
                    </strong>
                    {fb.modelAnswer}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* QUESTION SHEET FORM */
        <form onSubmit={handleGradeSubmit}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
            {questions.map((q) => (
              <div
                key={q.id}
                style={{
                  background: '#F8FAFC',
                  border: '1px solid #E2E8F0',
                  borderRadius: '14px',
                  padding: '18px 20px',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    marginBottom: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span
                      style={{
                        background: '#EEF2FF',
                        color: '#4338CA',
                        fontSize: '11px',
                        fontWeight: 800,
                        padding: '2px 8px',
                        borderRadius: '6px',
                      }}
                    >
                      {q.section}
                    </span>
                    <strong style={{ fontSize: '14px', color: '#0F172A' }}>
                      Q{q.questionNumber}.
                    </strong>
                  </div>
                  <span
                    style={{
                      fontSize: '12px',
                      fontWeight: 800,
                      color: '#6366F1',
                      background: '#FFFFFF',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      border: '1px solid #E0E7FF',
                    }}
                  >
                    [{q.marks} Marks]
                  </span>
                </div>

                <p style={{ margin: '0 0 12px', fontSize: '14px', color: '#1E293B', fontWeight: 600, lineHeight: 1.5 }}>
                  {q.questionText}
                </p>

                <textarea
                  value={studentAnswers[q.id] || ''}
                  onChange={(e) =>
                    setStudentAnswers((prev) => ({
                      ...prev,
                      [q.id]: e.target.value,
                    }))
                  }
                  placeholder={`Write your answer here for ${q.marks} marks. Include definitions, formulas, calculations, and reasons...`}
                  rows={4}
                  style={{
                    width: '100%',
                    padding: '12px 14px',
                    borderRadius: '10px',
                    border: '1px solid #CBD5E1',
                    fontSize: '13px',
                    lineHeight: 1.5,
                    fontFamily: 'inherit',
                    resize: 'vertical',
                    outline: 'none',
                    boxSizing: 'border-box',
                  }}
                />
              </div>
            ))}

            {error && (
              <div
                style={{
                  background: '#FEE2E2',
                  border: '1px solid #FCA5A5',
                  color: '#B91C1C',
                  padding: '12px',
                  borderRadius: '10px',
                  fontSize: '13px',
                }}
              >
                ⚠️ {error}
              </div>
            )}

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
                paddingTop: '10px',
              }}
            >
              <span style={{ fontSize: '13px', color: '#64748B' }}>
                Completed <strong>{answeredCount}</strong> of <strong>{totalQuestions}</strong> questions
              </span>

              <button
                type="submit"
                disabled={gradingBusy || answeredCount === 0}
                style={{
                  background: gradingBusy || answeredCount === 0 ? '#94A3B8' : 'linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%)',
                  color: '#FFFFFF',
                  fontWeight: 700,
                  fontSize: '14px',
                  padding: '12px 24px',
                  borderRadius: '12px',
                  border: 'none',
                  cursor: gradingBusy || answeredCount === 0 ? 'not-allowed' : 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  boxShadow: answeredCount > 0 ? '0 4px 14px rgba(79, 70, 229, 0.35)' : 'none',
                }}
              >
                {gradingBusy ? (
                  <>
                    <span
                      style={{
                        width: '14px',
                        height: '14px',
                        border: '2px solid #FFFFFF',
                        borderTopColor: 'transparent',
                        borderRadius: '50%',
                        animation: 'spin 0.8s linear infinite',
                      }}
                    />
                    <span>AI Examiner is Checking Paper…</span>
                  </>
                ) : (
                  <>
                    <span>✨</span>
                    <span>Submit Test Paper for AI Evaluation & Marks</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
}
