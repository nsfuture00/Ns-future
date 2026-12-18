import React, { useMemo, useState } from 'react';
import {
  Award,
  Briefcase,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Edit3,
  ExternalLink,
  FileQuestion,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Plus,
  Send,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  CLASS_LEVELS,
  getBatchNamesForClass,
  type CatalogBatchView,
} from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  createDppItem,
  createOnlineTest,
  createTeacherShowcase,
  createTopperCelebration,
  deleteDoubtQuestion,
  deleteDppItem,
  deleteOnlineTest,
  deleteTeacherShowcase,
  deleteTestSubmission,
  deleteTopperCelebration,
  solveDoubtQuestion,
  toggleOnlineTestActive,
  updateTeacherShowcase,
  uploadNoteFileToStorage,
  uploadTeacherPhotoToStorage,
  uploadTopperPhotoToStorage,
} from '../../services/portalService';
import type {
  ClassLevel,
  DoubtQuestion,
  DppItem,
  OnlineTest,
  TeacherProfile,
  TeacherShowcase,
  TestQuestion,
  TestSubmission,
  TopperCelebration,
  UserAccount,
} from '../../types/portal';
import { getTodayLocalDate } from '../../utils/idAndExcel';

const BUILTIN_TOPPER_PHOTOS = [
  {
    label: 'Trophy & Merit Celebration',
    url: '/src/assets/images/topper_celebration_trophy_1797359444940.jpg',
  },
  {
    label: 'Medal & Certificate Award',
    url: '/src/assets/images/topper_celebration_award_1797359445742.jpg',
  },
  {
    label: 'Board Topper Portrait (Girl)',
    url: '/src/assets/images/topper_student_girl_1796977944273.jpg',
  },
  {
    label: 'Board Topper Portrait (Boy)',
    url: '/src/assets/images/topper_student_boy_1796977946319.jpg',
  },
];

const BUILTIN_TEACHER_PHOTOS = [
  {
    label: 'Science & Physics Faculty Portrait',
    url: '/src/assets/images/faculty_physics_science_1796977944193.jpg',
  },
  {
    label: 'Mathematics Faculty Portrait',
    url: '/src/assets/images/faculty_mathematics_1796977945222.jpg',
  },
  {
    label: 'English & Humanities Faculty Portrait',
    url: '/src/assets/images/faculty_english_humanities_1796977943848.jpg',
  },
];

function emptyQuestion(idx: number): TestQuestion {
  return {
    id: `q_${Date.now()}_${idx}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    marks: 1,
  };
}

// ── Online Tests Manager (Admin & Teacher) ────────────────────────────────────
export const OnlineTestsManagerPanel: React.FC<{
  actor: UserAccount;
  tests: OnlineTest[];
  submissions: TestSubmission[];
  allowedClasses: ClassLevel[];
  allowedSubjects: string[];
  allowedBatches: string[];
  catalogBatches?: CatalogBatchView[];
  onRefresh: () => Promise<void>;
}> = ({
  actor,
  tests,
  submissions,
  allowedClasses,
  allowedSubjects,
  allowedBatches,
  catalogBatches,
  onRefresh,
}) => {
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>(allowedClasses[0] || '10');
  const [batch, setBatch] = useState('ALL');
  const [subject, setSubject] = useState(allowedSubjects[0] || 'Mathematics');
  const [durationMinutes, setDurationMinutes] = useState(20);
  const [scheduledDate, setScheduledDate] = useState(() => getTodayLocalDate());
  const [isActive, setIsActive] = useState(true);
  const [questions, setQuestions] = useState<TestQuestion[]>([emptyQuestion(1)]);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedTestIdForResults, setSelectedTestIdForResults] = useState<string | null>(null);

  const classBatchOptions = useMemo(() => {
    const matches = getBatchNamesForClass(classLevel, catalogBatches).filter((b) =>
      allowedBatches.includes(b)
    );
    return matches.length > 0 ? matches : allowedBatches;
  }, [classLevel, allowedBatches, catalogBatches]);

  const updateQuestion = (index: number, patch: Partial<TestQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIndex: number, optIndex: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIndex) return q;
        const nextOpts: [string, string, string, string] = [...q.options] as [
          string,
          string,
          string,
          string,
        ];
        nextOpts[optIndex] = value;
        return { ...q, options: nextOpts };
      })
    );
  };

  const handleLoadQuickTemplate = () => {
    setTitle((t) => t || `Class ${classLevel} ${subject} Quick Practice Test`);
    setQuestions([
      {
        id: `q_${Date.now()}_1`,
        prompt: 'If 3x + 7 = 22, what is the value of x?',
        options: ['3', '4', '5', '6'],
        correctIndex: 2,
        marks: 2,
      },
      {
        id: `q_${Date.now()}_2`,
        prompt: 'Which SI unit is used to measure electric current?',
        options: ['Volt', 'Ampere', 'Ohm', 'Watt'],
        correctIndex: 1,
        marks: 2,
      },
      {
        id: `q_${Date.now()}_3`,
        prompt: 'What is the sum of interior angles of a triangle?',
        options: ['90°', '180°', '270°', '360°'],
        correctIndex: 1,
        marks: 2,
      },
    ]);
  };

  const handleCreateTest = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (allowedClasses.length === 0 || allowedSubjects.length === 0) {
      setErrorMsg('No classes or subjects are assigned to your account.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.prompt.trim() || q.options.some((opt) => !opt.trim())) {
        setErrorMsg(`Please fill in the question text and all 4 options for Question ${i + 1}.`);
        return;
      }
    }

    const totalMarks = questions.reduce(
      (s, q) => s + Math.max(1, Math.min(20, Math.round(Number(q.marks) || 1))),
      0
    );
    if (totalMarks > 500) {
      setErrorMsg('Total marks across all questions cannot exceed 500.');
      return;
    }

    setSaving(true);
    try {
      await createOnlineTest({
        title,
        classLevel,
        batch,
        subject,
        durationMinutes,
        scheduledDate,
        isActive,
        questions: questions.map((q, idx) => ({
          id: q.id || `q_${idx + 1}`,
          prompt: q.prompt.trim().slice(0, 500),
          options: q.options.map((o) => o.trim().slice(0, 200)) as [string, string, string, string],
          correctIndex: q.correctIndex,
          marks: Math.max(1, Math.min(20, Math.round(Number(q.marks) || 1))),
        })),
        actor,
      });
      setTitle('');
      setQuestions([emptyQuestion(1)]);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to save online test.'));
    } finally {
      setSaving(false);
    }
  };

  const viewedSubmissions = useMemo(() => {
    if (!selectedTestIdForResults) return submissions;
    return submissions.filter((s) => s.testId === selectedTestIdForResults);
  }, [submissions, selectedTestIdForResults]);

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreateTest}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              Create Online MCQ Test
            </h2>
            <p className="text-xs text-[#64748B]">
              Students take tests inside their portal with automatic scoring and instant review.
            </p>
          </div>
          <button
            type="button"
            onClick={handleLoadQuickTemplate}
            className="px-3.5 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs font-semibold text-[#334155] hover:bg-[#F3EFE6] cursor-pointer"
          >
            Load Sample Questions
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="sm:col-span-2 lg:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Test Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Weekly Maths Test #4"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
            <select
              value={classLevel}
              onChange={(e) => {
                setClassLevel(e.target.value as ClassLevel);
                setBatch('ALL');
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {allowedClasses.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Subject</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {allowedSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Batch</label>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="ALL">All Class {classLevel} Batches</option>
              {classBatchOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Duration (Mins)
            </label>
            <input
              type="number"
              min={1}
              max={180}
              required
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value) || 15)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Test Date</label>
            <input
              type="date"
              required
              value={scheduledDate}
              onChange={(e) => setScheduledDate(e.target.value)}
              className="w-full sm:w-56 px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#334155] sm:justify-end cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="rounded border-[#D8D2C5] text-[#0D1B2A]"
            />
            Publish immediately (students can attempt right away)
          </label>
        </div>

        {/* Questions Builder */}
        <div className="space-y-4 pt-3 border-t border-[#E5E1D8]">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#0F172A]">
              MCQ Questions ({questions.length} · Total Marks:{' '}
              {questions.reduce((s, q) => s + Math.max(1, Math.min(20, Math.round(Number(q.marks) || 1))), 0)})
            </h3>
            <button
              type="button"
              onClick={() => setQuestions((prev) => [...prev, emptyQuestion(prev.length + 1)])}
              disabled={questions.length >= 50}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#EFF4FF] text-[#1E3A8A] text-xs font-bold hover:bg-[#DCE7FE] cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Question
            </button>
          </div>

          {questions.map((q, qIdx) => (
            <div
              key={q.id}
              className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#1E3A8A]">Question {qIdx + 1}</span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-[#475569]">
                    Marks:
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={q.marks}
                      onChange={(e) =>
                        updateQuestion(qIdx, { marks: Number(e.target.value) || 1 })
                      }
                      className="w-16 px-2 py-1 rounded-lg border border-[#D8D2C5] bg-white text-xs text-[#0F172A] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                  </label>
                  {questions.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setQuestions((prev) => prev.filter((_, idx) => idx !== qIdx))
                      }
                      className="text-xs text-rose-600 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>

              <input
                type="text"
                required
                value={q.prompt}
                onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                placeholder="Type the question here..."
                className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-white text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[0, 1, 2, 3].map((optIdx) => (
                  <div key={optIdx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct_${q.id}`}
                      checked={q.correctIndex === optIdx}
                      onChange={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                      title="Mark as correct option"
                      className="cursor-pointer accent-[#0D1B2A]"
                    />
                    <input
                      type="text"
                      required
                      value={q.options[optIdx]}
                      onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                      placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                      className="flex-1 px-3 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-xs text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                  </div>
                ))}
              </div>
              <p className="text-[11px] text-[#64748B]">
                Select the radio button next to the correct answer (Currently: Option{' '}
                {String.fromCharCode(65 + q.correctIndex)}).
              </p>
            </div>
          ))}
        </div>

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-sm font-bold hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer transition-colors"
          >
            <ClipboardCheck className="w-4 h-4" />
            {saving ? 'Publishing Test...' : 'Publish Online Test'}
          </button>
        </div>
      </form>

      {/* Created Tests List */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div className="px-6 py-4 border-b border-[#E5E1D8] flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            Published Online Tests ({tests.length})
          </h3>
        </div>
        <div className="divide-y divide-[#EFECE6]">
          {tests.map((t) => {
            const subCount = submissions.filter((s) => s.testId === t.id).length;
            return (
              <div
                key={t.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF8F5]/60 transition-colors"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1">
                    <span className={t.isActive ? 'text-[#059669] font-bold' : 'text-[#D97706] font-bold'}>
                      {t.isActive ? 'Live' : 'Paused'}
                    </span>
                    <span>·</span>
                    <span>Class {t.classLevel}</span>
                    <span>·</span>
                    <span>{t.subject}</span>
                    <span>·</span>
                    <span>{t.batch === 'ALL' ? 'All Batches' : t.batch}</span>
                  </div>
                  <h4 className="font-display text-base font-bold text-[#0F172A]">{t.title}</h4>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {t.questions.length} Questions · {t.totalMarks} Marks · {t.durationMinutes} mins ·{' '}
                    {subCount} Student Attempts
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedTestIdForResults((prev) => (prev === t.id ? null : t.id))
                    }
                    className="px-3 py-1.5 rounded-lg border border-[#D8D2C5] text-xs font-semibold text-[#334155] hover:bg-[#FAF8F5] cursor-pointer"
                  >
                    {selectedTestIdForResults === t.id ? 'Show All Results' : 'Filter Results'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      try {
                        await toggleOnlineTestActive(t, actor);
                        await onRefresh();
                      } catch (err) {
                        setErrorMsg(formatFriendlyError(err, 'Unable to update test status.'));
                      }
                    }}
                    className="px-3 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#E5E1D8] text-xs font-semibold text-[#0F172A] hover:bg-[#F3EFE6] cursor-pointer"
                  >
                    {t.isActive ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      try {
                        await deleteOnlineTest(t, actor);
                        await onRefresh();
                      } catch (err) {
                        setErrorMsg(formatFriendlyError(err, 'Unable to delete test.'));
                      }
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    title="Delete test"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
          {tests.length === 0 && (
            <p className="p-8 text-center text-sm text-[#64748B]">
              No online tests created yet. Use the form above to publish your first test.
            </p>
          )}
        </div>
      </div>

      {/* Student Scores Table */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div className="px-6 py-4 border-b border-[#E5E1D8] flex items-center justify-between">
          <h3 className="font-display text-base font-bold text-[#0F172A]">
            Student Test Scores ({viewedSubmissions.length})
          </h3>
          {selectedTestIdForResults && (
            <button
              type="button"
              onClick={() => setSelectedTestIdForResults(null)}
              className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
            >
              Clear Filter
            </button>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
              <tr>
                <th className="py-3 px-4">Student</th>
                <th className="py-3 px-4">Test</th>
                <th className="py-3 px-4">Score</th>
                <th className="py-3 px-4">Accuracy</th>
                {actor.role === 'admin' && <th className="py-3 px-4 text-right">Reset</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {viewedSubmissions.map((sub) => (
                <tr key={sub.id} className="hover:bg-[#FAF8F5]/60">
                  <td className="py-3 px-4">
                    <div className="font-semibold text-[#0F172A]">{sub.studentName}</div>
                    <div className="font-mono text-xs text-[#64748B]">{sub.studentDocId}</div>
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155]">
                    <div className="font-semibold text-[#0F172A]">{sub.testTitle}</div>
                    <div>
                      Class {sub.classLevel} · {sub.subject}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono font-bold text-[#1E3A8A] tabular-nums">
                    {sub.score} / {sub.totalMarks}
                  </td>
                  <td className="py-3 px-4 text-xs text-[#334155] tabular-nums">
                    {sub.correctCount} / {sub.totalQuestions} correct
                  </td>
                  {actor.role === 'admin' && (
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          setErrorMsg('');
                          try {
                            await deleteTestSubmission(sub.id);
                            await onRefresh();
                          } catch (err) {
                            setErrorMsg(
                              formatFriendlyError(err, 'Unable to reset test submission.')
                            );
                          }
                        }}
                        className="text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
                      >
                        Allow Retake
                      </button>
                    </td>
                  )}
                </tr>
              ))}
              {viewedSubmissions.length === 0 && (
                <tr>
                  <td
                    colSpan={actor.role === 'admin' ? 5 : 4}
                    className="py-8 text-center text-[#64748B]"
                  >
                    No student submissions recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ── Daily Practice Problems (DPP) Manager (Admin & Teacher) ───────────────────
export const DppManagerPanel: React.FC<{
  actor: UserAccount;
  dpps: DppItem[];
  allowedClasses: ClassLevel[];
  allowedSubjects: string[];
  allowedBatches: string[];
  catalogBatches?: CatalogBatchView[];
  onRefresh: () => Promise<void>;
}> = ({
  actor,
  dpps,
  allowedClasses,
  allowedSubjects,
  allowedBatches,
  catalogBatches,
  onRefresh,
}) => {
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>(allowedClasses[0] || '10');
  const [batch, setBatch] = useState('ALL');
  const [subject, setSubject] = useState(allowedSubjects[0] || 'Mathematics');
  const [date, setDate] = useState(() => getTodayLocalDate());
  const [questionCount, setQuestionCount] = useState(10);
  const [instructions, setInstructions] = useState('');
  const [practiceQuestions, setPracticeQuestions] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const classBatchOptions = useMemo(() => {
    const matches = getBatchNamesForClass(classLevel, catalogBatches).filter((b) =>
      allowedBatches.includes(b)
    );
    return matches.length > 0 ? matches : allowedBatches;
  }, [classLevel, allowedBatches, catalogBatches]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (allowedClasses.length === 0 || allowedSubjects.length === 0) {
      setErrorMsg('No classes or subjects are assigned to your account.');
      return;
    }
    if (!practiceQuestions.trim() && !file && !externalUrl.trim()) {
      setErrorMsg('Type practice questions below, upload a PDF/image, or paste an https:// link.');
      return;
    }
    setSaving(true);
    try {
      let attachmentUrl = externalUrl.trim();
      if (file) {
        const uploaded = await uploadNoteFileToStorage(file, classLevel, subject);
        attachmentUrl = uploaded.fileUrl;
      } else if (attachmentUrl && !attachmentUrl.startsWith('https://')) {
        throw new Error('Attachment link must start with https://');
      }

      await createDppItem({
        title,
        classLevel,
        batch,
        subject,
        date,
        questionCount,
        instructions,
        attachmentUrl: attachmentUrl || undefined,
        practiceQuestions: practiceQuestions || undefined,
        actor,
      });
      setTitle('');
      setInstructions('');
      setPracticeQuestions('');
      setExternalUrl('');
      setFile(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to publish DPP.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Publish Daily Practice Problem (DPP)
          </h2>
          <p className="text-xs text-[#64748B]">
            Type questions directly for students or attach a PDF / Google Drive worksheet link.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">DPP Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. DPP-06: Quadratic Equations"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
            <select
              value={classLevel}
              onChange={(e) => {
                setClassLevel(e.target.value as ClassLevel);
                setBatch('ALL');
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {allowedClasses.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Subject</label>
            <select
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {allowedSubjects.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Batch</label>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="ALL">All Class {classLevel} Batches</option>
              {classBatchOptions.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Total Questions
            </label>
            <input
              type="number"
              min={1}
              max={100}
              required
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value) || 10)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] tabular-nums focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Homework Instructions (optional)
            </label>
            <input
              type="text"
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              placeholder="e.g. Solve all questions in your fair notebook before tomorrow's class."
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Type / Paste DPP Questions (works without file upload)
          </label>
          <textarea
            rows={4}
            value={practiceQuestions}
            onChange={(e) => setPracticeQuestions(e.target.value)}
            placeholder={`Q1. Solve x² - 5x + 6 = 0\nQ2. Find the discriminant of 2x² + 3x - 5 = 0\nQ3. ...`}
            className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] font-sans focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Optional PDF / Image Attachment
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#D8D2C5] bg-[#FAF8F5] text-xs font-medium text-[#334155] cursor-pointer hover:bg-[#F3EFE6]">
              <Upload className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span className="truncate">{file ? file.name : 'Choose PDF or PNG/JPG'}</span>
              <input
                type="file"
                accept="application/pdf,image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Or Paste HTTPS Worksheet Link
            </label>
            <input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="https://drive.google.com/..."
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer transition-colors"
          >
            <Layers className="w-4 h-4" />
            {saving ? 'Publishing DPP...' : 'Publish DPP'}
          </button>
        </div>
      </form>

      {/* Published DPPs */}
      <div className="space-y-3">
        {dpps.map((d) => (
          <div
            key={d.id}
            className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col gap-3 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#64748B]">
                  Class {d.classLevel} · {d.subject} ·{' '}
                  {d.batch === 'ALL' ? 'All Batches' : d.batch} · {d.date} ·{' '}
                  <span className="font-semibold text-[#1E3A8A]">{d.questionCount} Qs</span>
                </p>
                <h3 className="font-display text-base font-bold text-[#0F172A] mt-1">{d.title}</h3>
                {d.instructions && <p className="text-xs text-[#475569] mt-1">{d.instructions}</p>}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {d.attachmentUrl && (
                  <a
                    href={d.attachmentUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#EFF4FF] text-[#1E3A8A] text-xs font-semibold hover:bg-[#DCE7FE]"
                  >
                    Open File
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    setErrorMsg('');
                    try {
                      await deleteDppItem(d, actor);
                      await onRefresh();
                    } catch (err) {
                      setErrorMsg(formatFriendlyError(err, 'Unable to delete DPP.'));
                    }
                  }}
                  className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  title="Delete DPP"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
            {d.practiceQuestions && (
              <pre className="whitespace-pre-wrap font-sans text-xs text-[#334155] bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-3.5">
                {d.practiceQuestions}
              </pre>
            )}
          </div>
        ))}
        {dpps.length === 0 && (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center text-sm text-[#64748B]">
            No DPPs published yet.
          </div>
        )}
      </div>
    </div>
  );
};

// ── Question & Problem Solving (Admin & Teacher) ──────────────────────────────
export const DoubtSolverPanel: React.FC<{
  actor: UserAccount;
  doubts: DoubtQuestion[];
  onRefresh: () => Promise<void>;
}> = ({ actor, doubts, onRefresh }) => {
  const [filter, setFilter] = useState<'all' | 'open' | 'solved'>('all');
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  const filtered = useMemo(() => {
    if (filter === 'all') return doubts;
    return doubts.filter((d) => d.status === filter);
  }, [doubts, filter]);

  const handleSolve = async (doubt: DoubtQuestion) => {
    const text = (drafts[doubt.id] ?? doubt.solutionText ?? '').trim();
    if (!text) return;
    setErrorMsg('');
    setSavingId(doubt.id);
    try {
      await solveDoubtQuestion(doubt, text, actor);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to save solution.'));
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Question & Problem Solving Desk
          </h2>
          <p className="text-xs text-[#64748B]">
            Answer student questions with clear step-by-step solutions.
          </p>
        </div>
        <div className="inline-flex p-1 bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl">
          {(['all', 'open', 'solved'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                filter === tab
                  ? 'bg-[#0D1B2A] text-white shadow-xs'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {tab} (
              {tab === 'all'
                ? doubts.length
                : doubts.filter((d) => d.status === tab).length}
              )
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
          {errorMsg}
        </div>
      )}

      <div className="space-y-4">
        {filtered.map((d) => {
          const currentDraft = drafts[d.id] ?? d.solutionText ?? '';
          return (
            <div
              key={d.id}
              className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1">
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
                      {d.status === 'solved' ? 'Solved' : 'Needs Answer'}
                    </span>
                    <span>·</span>
                    <span>Class {d.classLevel}</span>
                    <span>·</span>
                    <span>{d.subject}</span>
                    <span>·</span>
                    <span>
                      {d.studentName} ({d.studentDocId})
                    </span>
                  </div>
                  <h3 className="font-display text-base font-bold text-[#0F172A]">{d.title}</h3>
                </div>
                <div className="flex items-center gap-2">
                  {d.attachmentUrl && (
                    <a
                      href={d.attachmentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline"
                    >
                      View Question Photo
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  {actor.role === 'admin' && (
                    <button
                      type="button"
                      title="Delete question"
                      onClick={async () => {
                        setErrorMsg('');
                        try {
                          await deleteDoubtQuestion(d.id);
                          await onRefresh();
                        } catch (err) {
                          setErrorMsg(formatFriendlyError(err, 'Unable to delete student question.'));
                        }
                      }}
                      className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              <p className="text-sm text-[#334155] whitespace-pre-wrap bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-4">
                {d.questionText}
              </p>

              <div className="space-y-2">
                <label className="block text-xs font-semibold text-[#334155]">
                  {d.status === 'solved'
                    ? `Solution (answered by ${d.solvedByName || 'Faculty'})`
                    : 'Write Solution / Explanation'}
                </label>
                <textarea
                  rows={3}
                  value={currentDraft}
                  onChange={(e) =>
                    setDrafts((prev) => ({ ...prev, [d.id]: e.target.value }))
                  }
                  placeholder="Write step-by-step solution here..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingId === d.id || !currentDraft.trim()}
                    onClick={() => void handleSolve(d)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    <Send className="w-3.5 h-3.5" />
                    {savingId === d.id
                      ? 'Saving...'
                      : d.status === 'solved'
                        ? 'Update Solution'
                        : 'Post Solution'}
                  </button>
                </div>
              </div>
            </div>
          );
        })}

        {filtered.length === 0 && (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            <HelpCircle className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            No student questions in this filter yet.
          </div>
        )}
      </div>
    </div>
  );
};

// ── Topper Celebration Pics Manager (Admin Only) ──────────────────────────────
export const TopperCelebrationManagerPanel: React.FC<{
  actor: UserAccount;
  toppers: TopperCelebration[];
  onRefresh: () => Promise<void>;
}> = ({ actor, toppers, onRefresh }) => {
  const [studentName, setStudentName] = useState('');
  const [classLabel, setClassLabel] = useState('Class 10 Board Batch');
  const [achievement, setAchievement] = useState('');
  const [caption, setCaption] = useState('');
  const [photoUrl, setPhotoUrl] = useState(BUILTIN_TOPPER_PHOTOS[0].url);
  const [file, setFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      let finalPhotoUrl = photoUrl.trim();
      if (file) {
        finalPhotoUrl = await uploadTopperPhotoToStorage(file);
      } else if (
        !finalPhotoUrl.startsWith('https://') &&
        !finalPhotoUrl.startsWith('/src/assets/images/')
      ) {
        throw new Error('Please upload an image file, pick a template, or paste an https:// link.');
      }

      await createTopperCelebration({
        studentName,
        classLabel,
        achievement,
        caption,
        photoUrl: finalPhotoUrl,
        featured: true,
        actor,
      });
      setStudentName('');
      setAchievement('');
      setCaption('');
      setFile(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        formatFriendlyError(
          err,
          'Upload failed. Ensure Firebase Storage is enabled or paste an https:// photo URL.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleAdd}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
      >
        <div>
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            Add Topper Celebration Pic
          </h2>
          <p className="text-xs text-[#64748B]">
            Photos added here immediately appear in the Topper Celebration Gallery on the main website.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Topper Name / Group
            </label>
            <input
              type="text"
              required
              value={studentName}
              onChange={(e) => setStudentName(e.target.value)}
              placeholder="e.g. Aarohi Verma"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Class / Test Title
            </label>
            <input
              type="text"
              required
              value={classLabel}
              onChange={(e) => setClassLabel(e.target.value)}
              placeholder="e.g. Class 10 Weekly Test #5"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Score / Rank Achievement
            </label>
            <input
              type="text"
              required
              value={achievement}
              onChange={(e) => setAchievement(e.target.value)}
              placeholder="e.g. 98.8% · Rank 1"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Celebration Caption (optional)
            </label>
            <input
              type="text"
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g. 100/100 in Maths & Science"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Upload Celebration Pic
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#D8D2C5] bg-[#FAF8F5] text-xs font-medium text-[#334155] cursor-pointer hover:bg-[#F3EFE6]">
              <ImageIcon className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span className="truncate">{file ? file.name : 'Choose JPG / PNG photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Or Choose Built-in Celebration Photo
            </label>
            <select
              value={BUILTIN_TOPPER_PHOTOS.some((p) => p.url === photoUrl) ? photoUrl : ''}
              onChange={(e) => {
                if (e.target.value) {
                  setPhotoUrl(e.target.value);
                  setFile(null);
                }
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="">Custom HTTPS URL</option>
              {BUILTIN_TOPPER_PHOTOS.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Or Paste HTTPS Image URL
            </label>
            <input
              type="text"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        {(file ||
          photoUrl.trim().startsWith('https://') ||
          photoUrl.trim().startsWith('/src/assets/images/')) && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
            {!file && (
              <img
                src={photoUrl.trim()}
                alt="Topper preview"
                referrerPolicy="no-referrer"
                className="w-16 h-12 rounded-lg object-cover border border-[#E5E1D8] shrink-0"
              />
            )}
            <div className="text-xs text-[#475569]">
              <p className="font-semibold text-[#0F172A]">
                {file ? `Selected file: ${file.name}` : 'Selected photo preview'}
              </p>
              <p className="text-[#64748B]">
                {file
                  ? 'Image will be uploaded to Firebase Storage when you publish.'
                  : 'Ready to publish to the homepage Topper Gallery.'}
              </p>
            </div>
          </div>
        )}

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer transition-colors"
          >
            <Award className="w-4 h-4" />
            {saving ? 'Publishing...' : 'Publish Topper Celebration Pic'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {toppers.map((t) => (
          <div
            key={t.id}
            className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
          >
            <div>
              <div className="aspect-[4/3] bg-[#F3EFE6] border-b border-[#E5E1D8] overflow-hidden">
                <img
                  src={t.photoUrl}
                  alt={t.studentName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="p-5">
                <p className="text-xs font-bold text-[#EA580C]">{t.achievement}</p>
                <h3 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">
                  {t.studentName}
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">{t.classLabel}</p>
                {t.caption && <p className="text-xs text-[#475569] mt-2">{t.caption}</p>}
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#EFECE6] flex justify-end">
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg('');
                  try {
                    await deleteTopperCelebration(t, actor);
                    await onRefresh();
                  } catch (err) {
                    setErrorMsg(formatFriendlyError(err, 'Unable to delete topper card.'));
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          </div>
        ))}
        {toppers.length === 0 && (
          <div className="sm:col-span-2 lg:col-span-3 bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            <FileQuestion className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            No custom topper celebration pics published yet. Default celebration cards are shown on
            the homepage until you add your own.
          </div>
        )}
      </div>
    </div>
  );
};

// ── Teacher Pic & Qualification Showcase Manager (Admin Only) ─────────────────
export const TeacherShowcaseManagerPanel: React.FC<{
  actor: UserAccount;
  profiles: TeacherShowcase[];
  teachers: TeacherProfile[];
  onRefresh: () => Promise<void>;
}> = ({ actor, profiles, teachers, onRefresh }) => {
  const [teacherName, setTeacherName] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [qualification, setQualification] = useState('');
  const [experienceYears, setExperienceYears] = useState('');
  const [assignedClasses, setAssignedClasses] = useState<ClassLevel[]>(['10']);
  const [bio, setBio] = useState('');
  const [photoUrl, setPhotoUrl] = useState(BUILTIN_TEACHER_PHOTOS[0].url);
  const [file, setFile] = useState<File | null>(null);
  const [editing, setEditing] = useState<TeacherShowcase | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const resetForm = () => {
    setTeacherName('');
    setSubject('Mathematics');
    setQualification('');
    setExperienceYears('');
    setAssignedClasses(['10']);
    setBio('');
    setPhotoUrl(BUILTIN_TEACHER_PHOTOS[0].url);
    setFile(null);
    setEditing(null);
    setErrorMsg('');
  };

  const toggleClass = (cls: ClassLevel) => {
    setAssignedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const handleQuickFillTeacher = (teacherId: string) => {
    const found = teachers.find((t) => t.id === teacherId);
    if (!found) return;
    setTeacherName(found.name);
    setSubject(found.assignedSubjects.join(' & ') || found.subject);
    if (found.assignedClasses.length > 0) {
      setAssignedClasses(found.assignedClasses);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (assignedClasses.length === 0) {
      setErrorMsg('Please select at least one Class so students of that class can view this teacher.');
      return;
    }
    setSaving(true);
    try {
      let finalPhotoUrl = photoUrl.trim();
      if (file) {
        finalPhotoUrl = await uploadTeacherPhotoToStorage(file);
      } else if (
        !finalPhotoUrl.startsWith('https://') &&
        !finalPhotoUrl.startsWith('/src/assets/images/')
      ) {
        throw new Error('Please upload an image file, pick a built-in photo, or paste an https:// image link.');
      }

      if (editing) {
        await updateTeacherShowcase(
          editing,
          {
            teacherName,
            subject,
            qualification,
            experienceYears,
            assignedClasses,
            bio,
            photoUrl: finalPhotoUrl,
          },
          actor
        );
      } else {
        await createTeacherShowcase({
          teacherName,
          subject,
          qualification,
          experienceYears,
          assignedClasses,
          bio,
          photoUrl: finalPhotoUrl,
          actor,
        });
      }
      resetForm();
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        formatFriendlyError(
          err,
          'Could not save teacher photo profile. Ensure Firebase Storage is enabled or paste an https:// photo URL.'
        )
      );
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (item: TeacherShowcase) => {
    setErrorMsg('');
    setEditing(item);
    setTeacherName(item.teacherName);
    setSubject(item.subject);
    setQualification(item.qualification);
    setExperienceYears(item.experienceYears);
    setAssignedClasses(item.assignedClasses);
    setBio(item.bio || '');
    setPhotoUrl(item.photoUrl);
    setFile(null);
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSubmit}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">
              {editing ? `Edit Teacher Profile: ${editing.teacherName}` : 'Upload Teacher Pic & Qualification'}
            </h2>
            <p className="text-xs text-[#64748B]">
              Students only see teachers assigned to their Class (photo, education qualification, and working years).
            </p>
          </div>
          {editing && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer self-start"
            >
              Cancel Edit
            </button>
          )}
        </div>

        {!editing && teachers.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] flex flex-col sm:flex-row sm:items-center gap-3">
            <label className="text-xs font-semibold text-[#0F172A] shrink-0">
              Quick-Fill from Created Teachers:
            </label>
            <select
              defaultValue=""
              onChange={(e) => handleQuickFillTeacher(e.target.value)}
              className="w-full sm:w-auto px-3 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-xs font-medium text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="">-- Select an existing teacher (optional) --</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name} ({t.teacherId}) — Classes {t.assignedClasses.join(', ')}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Teacher Name *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={teacherName}
              onChange={(e) => setTeacherName(e.target.value)}
              placeholder="e.g. Nikhil Sharma"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Subject Taught *
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="e.g. Mathematics & Physics"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Education Qualification *
            </label>
            <input
              type="text"
              required
              maxLength={120}
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              placeholder="e.g. M.Sc. Physics, B.Ed."
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Working Experience (Years) *
            </label>
            <input
              type="text"
              required
              maxLength={60}
              value={experienceYears}
              onChange={(e) => setExperienceYears(e.target.value)}
              placeholder="e.g. 8 Years Teaching"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        <div>
          <p className="text-xs font-semibold text-[#334155] mb-2">
            Visible to Students in Classes *
          </p>
          <div className="flex flex-wrap gap-2">
            {CLASS_LEVELS.map((cls) => {
              const active = assignedClasses.includes(cls);
              return (
                <button
                  key={cls}
                  type="button"
                  onClick={() => toggleClass(cls)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0D1B2A] text-white border-[#0D1B2A]'
                      : 'bg-[#FAF8F5] text-[#334155] border-[#D8D2C5] hover:bg-[#F3EFE6]'
                  }`}
                >
                  Class {cls}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">
            Short Note / Specialization (optional)
          </label>
          <input
            type="text"
            maxLength={300}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="e.g. Board exam & Olympiad problem-solving specialist"
            className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Upload Teacher Photo
            </label>
            <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#D8D2C5] bg-[#FAF8F5] text-xs font-medium text-[#334155] cursor-pointer hover:bg-[#F3EFE6]">
              <ImageIcon className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span className="truncate">{file ? file.name : 'Choose JPG / PNG photo'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setFile(e.target.files?.[0] || null)}
                className="hidden"
              />
            </label>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Or Choose Built-in Faculty Photo
            </label>
            <select
              value={BUILTIN_TEACHER_PHOTOS.some((p) => p.url === photoUrl) ? photoUrl : ''}
              onChange={(e) => {
                if (e.target.value) {
                  setPhotoUrl(e.target.value);
                  setFile(null);
                }
              }}
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="">Custom HTTPS URL</option>
              {BUILTIN_TEACHER_PHOTOS.map((p) => (
                <option key={p.url} value={p.url}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Or Paste HTTPS Photo URL
            </label>
            <input
              type="text"
              value={photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://..."
              className="w-full px-3 py-2.5 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-xs text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        {(file ||
          photoUrl.trim().startsWith('https://') ||
          photoUrl.trim().startsWith('/src/assets/images/')) && (
          <div className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
            {!file && (
              <img
                src={photoUrl.trim()}
                alt="Teacher preview"
                referrerPolicy="no-referrer"
                className="w-16 h-14 rounded-lg object-cover object-top border border-[#E5E1D8] shrink-0"
              />
            )}
            <div className="text-xs text-[#475569]">
              <p className="font-semibold text-[#0F172A]">
                {file ? `Selected file: ${file.name}` : 'Selected photo preview'}
              </p>
              <p className="text-[#64748B]">
                {file
                  ? 'Photo will upload to Firebase Storage when you publish.'
                  : 'Ready to display to students in selected classes.'}
              </p>
            </div>
          </div>
        )}

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer transition-colors"
          >
            <UserCheck className="w-4 h-4" />
            {saving ? 'Saving...' : editing ? 'Update Teacher Profile' : 'Publish Teacher Pic'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {profiles.map((p) => (
          <div
            key={p.id}
            className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col justify-between shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
          >
            <div>
              <div className="aspect-[4/3] bg-[#F3EFE6] border-b border-[#E5E1D8] overflow-hidden">
                <img
                  src={p.photoUrl}
                  alt={p.teacherName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="p-5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <p className="font-bold text-[#1E3A8A]">{p.subject}</p>
                  <span className="font-semibold text-[#64748B]">
                    Class {p.assignedClasses.join(', ')}
                  </span>
                </div>
                <h3 className="font-display text-lg font-bold text-[#0F172A]">{p.teacherName}</h3>
                <div className="space-y-1 text-xs text-[#334155] pt-1">
                  <div className="flex items-center gap-1.5">
                    <GraduationCap className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
                    <span>{p.qualification}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Briefcase className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                    <span>{p.experienceYears}</span>
                  </div>
                </div>
                {p.bio && <p className="text-xs text-[#64748B] pt-1">{p.bio}</p>}
              </div>
            </div>
            <div className="px-5 py-3 border-t border-[#EFECE6] flex items-center justify-between">
              <button
                type="button"
                onClick={() => startEdit(p)}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
              >
                <Edit3 className="w-3.5 h-3.5" />
                Edit
              </button>
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg('');
                  try {
                    await deleteTeacherShowcase(p, actor);
                    await onRefresh();
                  } catch (err) {
                    setErrorMsg(formatFriendlyError(err, 'Unable to delete teacher profile.'));
                  }
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            </div>
          </div>
        ))}
        {profiles.length === 0 && (
          <div className="sm:col-span-2 lg:col-span-3 bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            <FileQuestion className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
            No teacher photo profiles published yet. Add a teacher above so students can view their
            photo, qualification, and experience by class.
          </div>
        )}
      </div>
    </div>
  );
};
