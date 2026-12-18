import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  HelpCircle,
  Layers,
  Send,
  Trash2,
} from 'lucide-react';
import { SUBJECTS_LIST } from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  createDoubtQuestion,
  deleteDoubtQuestion,
  submitOnlineTest,
} from '../../services/portalService';
import type {
  DoubtQuestion,
  DppItem,
  OnlineTest,
  TestSubmission,
  UserAccount,
} from '../../types/portal';

// ── Student Online Tests Runner & Review ──────────────────────────────────────
export const StudentOnlineTestsTab: React.FC<{
  student: UserAccount;
  tests: OnlineTest[];
  submissions: TestSubmission[];
  onRefresh: () => Promise<void>;
}> = ({ student, tests, submissions, onRefresh }) => {
  const [activeTest, setActiveTest] = useState<OnlineTest | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [reviewSubmission, setReviewSubmission] = useState<{
    test: OnlineTest;
    sub: TestSubmission;
  } | null>(null);

  const answersRef = useRef<number[]>([]);
  const submittedRef = useRef(false);

  const submissionByTestId = useMemo(() => {
    const map = new Map<string, TestSubmission>();
    submissions.forEach((s) => map.set(s.testId, s));
    return map;
  }, [submissions]);

  const archivedSubmissions = useMemo(() => {
    const activeIds = new Set(tests.map((t) => t.id));
    return submissions.filter((s) => !activeIds.has(s.testId));
  }, [tests, submissions]);

  const handleStartTest = (testItem: OnlineTest) => {
    const initialAnswers = new Array(testItem.questions.length).fill(-1);
    submittedRef.current = false;
    answersRef.current = initialAnswers;
    setSubmitError('');
    setReviewSubmission(null);
    setActiveTest(testItem);
    setAnswers(initialAnswers);
    setSecondsLeft(Math.max(1, testItem.durationMinutes) * 60);
  };

  const handleSubmit = useCallback(
    async (testToSubmit: OnlineTest, selectedAnswers: number[]) => {
      if (submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      setSubmitError('');
      try {
        const sub = await submitOnlineTest({
          testItem: testToSubmit,
          answers: selectedAnswers,
          student,
        });
        setActiveTest(null);
        setReviewSubmission({ test: testToSubmit, sub });
        await onRefresh();
      } catch (err) {
        submittedRef.current = false;
        setSubmitError(
          formatFriendlyError(err, 'Could not submit your test. Please try clicking Submit again.')
        );
      } finally {
        setSubmitting(false);
      }
    },
    [student, onRefresh]
  );

  // Pure 1-second tick interval tied only to activeTest (does not reset when selecting answers)
  useEffect(() => {
    if (!activeTest) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activeTest]);

  // Trigger auto-submit safely outside the interval state updater when timer reaches 0
  useEffect(() => {
    if (activeTest && secondsLeft === 0 && !submittedRef.current) {
      void handleSubmit(activeTest, answersRef.current);
    }
  }, [activeTest, secondsLeft, handleSubmit]);

  if (activeTest) {
    const mins = Math.floor(secondsLeft / 60);
    const secs = secondsLeft % 60;
    const answeredCount = answers.filter((a) => a >= 0).length;

    return (
      <div className="space-y-6">
        <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-3 sticky top-20 z-10">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1E3A8A]">
                {activeTest.subject} · Class {activeTest.classLevel}
              </p>
              <h2 className="font-display text-lg font-bold text-[#0F172A]">{activeTest.title}</h2>
            </div>
            <div className="flex items-center gap-4">
              <div className="text-right">
                <p className="text-[11px] text-[#64748B]">Time Remaining</p>
                <p className="font-mono text-lg font-extrabold text-[#EA580C] tabular-nums">
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </p>
              </div>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit(activeTest, answersRef.current)}
                className="px-5 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-sm font-bold hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Submitting...' : `Submit (${answeredCount}/${activeTest.questions.length})`}
              </button>
            </div>
          </div>
          {submitError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {submitError}
            </div>
          )}
        </div>

        <div className="space-y-4">
          {activeTest.questions.map((q, qIdx) => (
            <div
              key={q.id}
              className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center justify-between text-xs text-[#64748B]">
                <span className="font-bold text-[#1E3A8A]">Question {qIdx + 1}</span>
                <span className="tabular-nums">{q.marks} Marks</span>
              </div>
              <p className="text-base font-semibold text-[#0F172A]">{q.prompt}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {q.options.map((opt, optIdx) => {
                  const selected = answers[qIdx] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      type="button"
                      onClick={() =>
                        setAnswers((prev) => {
                          const next = prev.map((val, i) => (i === qIdx ? optIdx : val));
                          answersRef.current = next;
                          return next;
                        })
                      }
                      className={`text-left px-4 py-3 rounded-xl border text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'bg-[#0D1B2A] border-[#0D1B2A] text-white font-semibold'
                          : 'bg-[#FAF8F5] border-[#E5E1D8] text-[#334155] hover:bg-[#EFECE6]'
                      }`}
                    >
                      <span className="font-mono text-xs font-bold mr-2">
                        {String.fromCharCode(65 + optIdx)}.
                      </span>
                      {opt}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (reviewSubmission) {
    const { test, sub } = reviewSubmission;
    return (
      <div className="space-y-6">
        <div className="hero-atelier-grid text-white border border-[#1E293B] rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#FBBF24]">Test Result & Answer Key</p>
            <h2 className="font-display text-2xl font-bold mt-0.5">{test.title}</h2>
            <p className="text-sm text-[#CBD5E1] mt-1 tabular-nums">
              {sub.correctCount} out of {sub.totalQuestions} questions correct
            </p>
          </div>
          <div className="flex items-center gap-4">
            <div className="bg-white/10 border border-white/15 rounded-xl px-5 py-3 text-right">
              <p className="text-xs text-[#CBD5E1]">Your Score</p>
              <p className="font-display text-2xl font-extrabold text-[#FBBF24] tabular-nums">
                {sub.score} / {sub.totalMarks}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReviewSubmission(null)}
              className="px-4 py-2.5 rounded-xl bg-white text-[#0D1B2A] text-xs font-bold hover:bg-[#FAF8F5] cursor-pointer"
            >
              Back to All Tests
            </button>
          </div>
        </div>

        <div className="space-y-4">
          {test.questions.map((q, idx) => {
            const chosen = sub.answers[idx];
            const isCorrect = chosen === q.correctIndex;
            return (
              <div
                key={q.id}
                className="bg-white border border-[#E5E1D8] rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#334155]">Question {idx + 1}</span>
                  <span className={isCorrect ? 'font-bold text-[#059669]' : 'font-bold text-rose-600'}>
                    {isCorrect ? `Correct (+${q.marks})` : 'Incorrect (0)'}
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#0F172A]">{q.prompt}</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  {q.options.map((opt, optIdx) => {
                    const isRightOpt = optIdx === q.correctIndex;
                    const isPicked = optIdx === chosen;
                    return (
                      <div
                        key={optIdx}
                        className={`px-3 py-2 rounded-lg border ${
                          isRightOpt
                            ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                            : isPicked
                              ? 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-[#FAF8F5] border-[#E5E1D8] text-[#475569]'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}. {opt}
                        {isRightOpt ? ' ✓' : isPicked ? ' ✗' : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
        <h2 className="font-display text-xl font-bold text-[#0F172A]">
          Online Tests (Class {student.studentClass})
        </h2>
        <p className="text-xs text-[#64748B] mt-1">
          Attempt scheduled MCQ tests and view instant marks & solutions.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {tests.map((t) => {
          const prevSub = submissionByTestId.get(t.id);
          return (
            <div
              key={t.id}
              className="bg-white border border-[#E5E1D8] rounded-2xl p-6 flex flex-col justify-between gap-4"
            >
              <div>
                <p className="text-xs font-semibold text-[#1E3A8A]">
                  {t.subject} · {t.scheduledDate}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0F172A] mt-1">{t.title}</h3>
                <p className="text-xs text-[#475569] mt-1.5 tabular-nums">
                  {t.questions.length} Questions · {t.totalMarks} Marks · {t.durationMinutes} Minutes
                </p>
              </div>

              <div className="pt-4 border-t border-[#EFECE6] flex items-center justify-between gap-3">
                {prevSub ? (
                  <>
                    <div className="text-xs font-bold text-[#059669] tabular-nums">
                      Score: {prevSub.score} / {prevSub.totalMarks} ({prevSub.correctCount}/
                      {prevSub.totalQuestions})
                    </div>
                    <button
                      type="button"
                      onClick={() => setReviewSubmission({ test: t, sub: prevSub })}
                      className="px-4 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-[#0D1B2A] text-xs font-bold hover:bg-[#EFECE6] cursor-pointer"
                    >
                      View Answers
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-xs text-[#64748B]">Not attempted yet</span>
                    <button
                      type="button"
                      onClick={() => handleStartTest(t)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EA580C] text-white text-xs font-bold hover:bg-[#C2410C] cursor-pointer"
                    >
                      <ClipboardCheck className="w-3.5 h-3.5" />
                      Start Online Test
                    </button>
                  </>
                )}
              </div>
            </div>
          );
        })}

        {tests.length === 0 && (
          <div className="md:col-span-2 bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            No online tests are active for your class right now.
          </div>
        )}
      </div>

      {archivedSubmissions.length > 0 && (
        <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E5E1D8]">
            <h3 className="font-display text-base font-bold text-[#0F172A]">
              Previous Test Scores ({archivedSubmissions.length})
            </h3>
          </div>
          <div className="divide-y divide-[#EFECE6]">
            {archivedSubmissions.map((sub) => (
              <div key={sub.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">{sub.testTitle}</p>
                  <p className="text-xs text-[#64748B]">{sub.subject}</p>
                </div>
                <div className="font-mono text-sm font-bold text-[#059669] tabular-nums">
                  {sub.score} / {sub.totalMarks} ({sub.correctCount}/{sub.totalQuestions})
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ── Student Daily Practice Problems (DPP) Tab ─────────────────────────────────
export const StudentDppTab: React.FC<{
  student: UserAccount;
  dpps: DppItem[];
}> = ({ student, dpps }) => {
  const [subjectFilter, setSubjectFilter] = useState('ALL');

  const filtered = useMemo(() => {
    if (subjectFilter === 'ALL') return dpps;
    return dpps.filter((d) => d.subject === subjectFilter);
  }, [dpps, subjectFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Daily Practice Problems (DPP)
          </h2>
          <p className="text-xs text-[#64748B]">
            Class {student.studentClass} practice sheets to solve after class.
          </p>
        </div>
        <select
          value={subjectFilter}
          onChange={(e) => setSubjectFilter(e.target.value)}
          className="px-3.5 py-2 rounded-xl bg-[#FAF8F5] border border-[#D8D2C5] text-xs font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
        >
          <option value="ALL">All Subjects</option>
          {SUBJECTS_LIST.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      <div className="space-y-4">
        {filtered.map((d) => (
          <div
            key={d.id}
            className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-3"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#1E3A8A]">
                  {d.subject} · {d.date} · {d.questionCount} Questions
                </p>
                <h3 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">{d.title}</h3>
                {d.instructions && (
                  <p className="text-xs text-[#475569] mt-1">{d.instructions}</p>
                )}
              </div>
              {d.attachmentUrl && (
                <a
                  href={d.attachmentUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] shrink-0"
                >
                  <Download className="w-3.5 h-3.5" />
                  Open Worksheet
                </a>
              )}
            </div>

            {d.practiceQuestions && (
              <pre className="whitespace-pre-wrap font-sans text-sm text-[#1E293B] bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-4 leading-relaxed">
                {d.practiceQuestions}
              </pre>
            )}
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            <Layers className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            No DPPs posted for Class {student.studentClass} yet.
          </div>
        )}
      </div>
    </div>
  );
};

// ── Student Question / Problem Solving Tab ────────────────────────────────────
export const StudentDoubtsTab: React.FC<{
  student: UserAccount;
  doubts: DoubtQuestion[];
  onRefresh: () => Promise<void>;
}> = ({ student, doubts, onRefresh }) => {
  const [title, setTitle] = useState('');
  const [subject, setSubject] = useState<string>(SUBJECTS_LIST[0]);
  const [questionText, setQuestionText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [scope, setScope] = useState<'mine' | 'class'>('mine');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (attachmentUrl.trim() && !attachmentUrl.trim().startsWith('https://')) {
      setErrorMsg('Optional image link must start with https://');
      return;
    }
    setSubmitting(true);
    try {
      await createDoubtQuestion({
        title,
        questionText,
        subject,
        attachmentUrl: attachmentUrl.trim() || undefined,
        student,
      });
      setTitle('');
      setQuestionText('');
      setAttachmentUrl('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to post your question.'));
    } finally {
      setSubmitting(false);
    }
  };

  const displayedDoubts = useMemo(() => {
    if (scope === 'mine') {
      return doubts.filter((d) => d.studentUid === student.uid);
    }
    return doubts.filter((d) => d.status === 'solved' || d.studentUid === student.uid);
  }, [doubts, scope, student.uid]);

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Ask a Question / Problem Solving
          </h2>
          <p className="text-xs text-[#64748B]">
            Post any tricky Maths or Science problem and get a step-by-step reply from your teacher.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Question Title / Chapter
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Quadratic Equations DPP Q4 Doubt"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Subject</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {SUBJECTS_LIST.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Write the Question / Where You Got Stuck
          </label>
          <textarea
            rows={3}
            required
            value={questionText}
            onChange={(e) => setQuestionText(e.target.value)}
            placeholder="Type the problem clearly..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Optional Question Image Link (https://)
          </label>
          <input
            type="url"
            value={attachmentUrl}
            onChange={(e) => setAttachmentUrl(e.target.value)}
            placeholder="https://..."
            className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            {submitting ? 'Sending...' : 'Submit Question'}
          </button>
        </div>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-display text-base font-bold text-[#0F172A]">
          Questions & Solutions ({displayedDoubts.length})
        </h3>
        <div className="inline-flex p-1 bg-white border border-[#E5E1D8] rounded-xl">
          <button
            type="button"
            onClick={() => setScope('mine')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              scope === 'mine' ? 'bg-[#0D1B2A] text-white' : 'text-[#475569]'
            }`}
          >
            My Questions
          </button>
          <button
            type="button"
            onClick={() => setScope('class')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
              scope === 'class' ? 'bg-[#0D1B2A] text-white' : 'text-[#475569]'
            }`}
          >
            Class {student.studentClass} Solved Q&As
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {displayedDoubts.map((d) => (
          <div key={d.id} className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
                  <span
                    className={`inline-flex items-center gap-1 font-bold ${
                      d.status === 'solved' ? 'text-[#059669]' : 'text-[#EA580C]'
                    }`}
                  >
                    {d.status === 'solved' ? (
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    ) : (
                      <Clock className="w-3.5 h-3.5" />
                    )}
                    {d.status === 'solved' ? 'Solved' : 'Waiting for Teacher Reply'}
                  </span>
                  <span>·</span>
                  <span>{d.subject}</span>
                </div>
                <h4 className="font-display text-base font-bold text-[#0F172A]">{d.title}</h4>
              </div>

              {d.studentUid === student.uid && d.status === 'open' && (
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMsg('');
                    try {
                      await deleteDoubtQuestion(d.id);
                      await onRefresh();
                    } catch (err) {
                      setErrorMsg(formatFriendlyError(err, 'Unable to delete question.'));
                    }
                  }}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Delete open question"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>

            <p className="text-sm text-[#334155] whitespace-pre-wrap">{d.questionText}</p>

            {d.status === 'solved' && d.solutionText && (
              <div className="bg-emerald-50/70 border border-emerald-200 rounded-xl p-4 space-y-1">
                <p className="text-xs font-bold text-emerald-800">
                  Solution by {d.solvedByName || 'Teacher'}:
                </p>
                <p className="text-sm text-[#0F172A] whitespace-pre-wrap">{d.solutionText}</p>
              </div>
            )}
          </div>
        ))}

        {displayedDoubts.length === 0 && (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            <HelpCircle className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            No questions posted yet. Ask your first problem above.
          </div>
        )}
      </div>
    </div>
  );
};
