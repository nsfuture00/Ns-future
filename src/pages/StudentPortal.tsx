import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Briefcase,
  CalendarCheck,
  ClipboardCheck,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Megaphone,
  Search,
  User,
  Users,
  Video,
} from 'lucide-react';
import { SUBJECTS_LIST } from '../config/instituteConfig';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../lib/firestoreError';
import { getTodayLocalDate } from '../utils/idAndExcel';
import {
  fetchAnnouncementsForStudent,
  fetchClassLinksForStudent,
  fetchDoubtsForStudent,
  fetchDppsForStudent,
  fetchMyAttendance,
  fetchMyStudentRecord,
  fetchMySubmissions,
  fetchNotesForStudent,
  fetchOnlineTestsForStudent,
  fetchTeacherShowcaseForStudent,
} from '../services/portalService';
import type {
  Announcement,
  AttendanceRecord,
  DoubtQuestion,
  DppItem,
  OnlineClassLink,
  OnlineTest,
  StudentWithContact,
  StudyNote,
  TeacherShowcase,
  TestSubmission,
} from '../types/portal';
import { PortalShell, type NavTabItem } from '../components/portal/PortalShell';
import { AttendanceCalendar } from '../components/portal/AttendanceCalendar';
import {
  StudentDoubtsTab,
  StudentDppTab,
  StudentOnlineTestsTab,
} from '../components/student/StudentLearningTabs';

const STUDENT_NAV: NavTabItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'tests', label: 'Online Tests', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 'dpps', label: 'Daily DPPs', icon: <Layers className="w-4 h-4" /> },
  { id: 'doubts', label: 'Ask Question', icon: <HelpCircle className="w-4 h-4" /> },
  { id: 'teachers', label: 'My Teachers', icon: <Users className="w-4 h-4" /> },
  { id: 'attendance', label: 'My Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { id: 'notes', label: 'Study Notes', icon: <FileText className="w-4 h-4" /> },
  { id: 'profile', label: 'My Profile', icon: <User className="w-4 h-4" /> },
];

export const StudentPortal: React.FC = () => {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [studentRecord, setStudentRecord] = useState<StudentWithContact | null>(null);
  const [tests, setTests] = useState<OnlineTest[]>([]);
  const [submissions, setSubmissions] = useState<TestSubmission[]>([]);
  const [dpps, setDpps] = useState<DppItem[]>([]);
  const [doubts, setDoubts] = useState<DoubtQuestion[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [links, setLinks] = useState<OnlineClassLink[]>([]);
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [classTeachers, setClassTeachers] = useState<TeacherShowcase[]>([]);
  const [failedTeacherPics, setFailedTeacherPics] = useState<Record<string, boolean>>({});

  const [subjectFilter, setSubjectFilter] = useState('ALL');
  const [searchNotes, setSearchNotes] = useState('');

  const loadStudentData = useCallback(async () => {
    if (!userProfile) return;
    if (!userProfile.studentClass || !userProfile.batch) {
      setLoadError('Your student class or batch assignment is incomplete. Please contact the Admin.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError('');
    try {
      const results = await Promise.allSettled([
        fetchMyStudentRecord(userProfile.uid),
        fetchOnlineTestsForStudent(userProfile.studentClass, userProfile.batch),
        fetchMySubmissions(userProfile.uid),
        fetchDppsForStudent(userProfile.studentClass, userProfile.batch),
        fetchDoubtsForStudent(userProfile.studentClass),
        fetchNotesForStudent(userProfile.studentClass),
        fetchMyAttendance(userProfile.uid),
        fetchClassLinksForStudent(userProfile.batch),
        fetchAnnouncementsForStudent(userProfile.batch),
        fetchTeacherShowcaseForStudent(userProfile.studentClass),
      ]);

      const firstErr = results.find((r) => r.status === 'rejected') as PromiseRejectedResult | undefined;
      if (firstErr) {
        setLoadError(formatFriendlyError(firstErr.reason, 'Some classroom data could not be loaded.'));
      }

      if (results[0].status === 'fulfilled') setStudentRecord(results[0].value);
      if (results[1].status === 'fulfilled') setTests(results[1].value);
      if (results[2].status === 'fulfilled') setSubmissions(results[2].value);
      if (results[3].status === 'fulfilled') setDpps(results[3].value);
      if (results[4].status === 'fulfilled') setDoubts(results[4].value);
      if (results[5].status === 'fulfilled') setNotes(results[5].value);
      if (results[6].status === 'fulfilled') setAttendance(results[6].value);
      if (results[7].status === 'fulfilled') setLinks(results[7].value);
      if (results[8].status === 'fulfilled') setNotices(results[8].value);
      if (results[9].status === 'fulfilled') setClassTeachers(results[9].value);
    } finally {
      setLoading(false);
    }
  }, [userProfile]);

  useEffect(() => {
    void loadStudentData();
  }, [loadStudentData]);

  const filteredNotes = useMemo(() => {
    return notes.filter((n) => {
      const matchesSubj = subjectFilter === 'ALL' || n.subject === subjectFilter;
      const q = searchNotes.trim().toLowerCase();
      const matchesQ =
        !q ||
        n.title.toLowerCase().includes(q) ||
        n.subject.toLowerCase().includes(q) ||
        (n.description || '').toLowerCase().includes(q);
      return matchesSubj && matchesQ;
    });
  }, [notes, subjectFilter, searchNotes]);

  const presentCount = attendance.filter((a) => a.status === 'present').length;
  const attendancePct =
    attendance.length > 0 ? Math.round((presentCount / attendance.length) * 100) : 100;

  if (!userProfile) return null;

  const todayStr = getTodayLocalDate();
  const todaysLinks = links.filter((l) => l.scheduleDate === todayStr);
  const upcomingLinks = links.filter((l) => l.scheduleDate >= todayStr);
  const attemptedTestIds = new Set(submissions.map((s) => s.testId));
  const pendingTests = tests.filter((t) => !attemptedTestIds.has(t.id));

  return (
    <PortalShell
      portalTitle="Student Portal"
      roleLabel={`Class ${userProfile.studentClass || ''} Student`}
      navItems={STUDENT_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {loadError && (
        <div className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadStudentData()}
            className="px-3.5 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading && tests.length === 0 && dpps.length === 0 && notes.length === 0 ? (
        <div className="py-16 text-center text-sm text-[#64748B]">
          Loading your classroom portal...
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              {/* Welcome Card */}
              <div className="hero-atelier-grid text-white rounded-2xl p-6 sm:p-8 border border-[#1E293B] flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div>
                  <p className="font-mono text-xs font-semibold text-[#FBBF24] tracking-wide mb-1.5">
                    {userProfile.loginId} · Class {userProfile.studentClass}
                  </p>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight">
                    Welcome back, {userProfile.name}
                  </h1>
                  <p className="text-sm text-[#CBD5E1] mt-1">{userProfile.batch}</p>
                </div>
                <div className="bg-white/10 border border-white/15 rounded-xl px-5 py-3.5 text-left md:text-right shrink-0">
                  <p className="text-xs text-[#CBD5E1]">Overall Attendance</p>
                  <p className="font-display text-2xl font-extrabold text-[#FBBF24] tabular-nums mt-0.5">
                    {attendance.length > 0 ? `${attendancePct}%` : 'No classes marked'}
                  </p>
                </div>
              </div>

              {/* Quick Action Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setActiveTab('tests')}
                  className="bg-white border border-[#E5E1D8] rounded-2xl p-5 text-left hover:border-[#0D1B2A] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#64748B]">Pending Online Tests</p>
                  <p className="font-display text-3xl font-extrabold text-[#EA580C] mt-1 tabular-nums">
                    {pendingTests.length}
                  </p>
                  <p className="text-xs font-semibold text-[#1E3A8A] mt-2">
                    Open Online Tests →
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('dpps')}
                  className="bg-white border border-[#E5E1D8] rounded-2xl p-5 text-left hover:border-[#0D1B2A] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#64748B]">Available DPPs</p>
                  <p className="font-display text-3xl font-extrabold text-[#0D1B2A] mt-1 tabular-nums">
                    {dpps.length}
                  </p>
                  <p className="text-xs font-semibold text-[#1E3A8A] mt-2">
                    Practice Daily Problems →
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('doubts')}
                  className="bg-white border border-[#E5E1D8] rounded-2xl p-5 text-left hover:border-[#0D1B2A] transition-colors cursor-pointer"
                >
                  <p className="text-xs font-semibold text-[#64748B]">Solved Class Doubts</p>
                  <p className="font-display text-3xl font-extrabold text-[#059669] mt-1 tabular-nums">
                    {doubts.filter((d) => d.status === 'solved').length}
                  </p>
                  <p className="text-xs font-semibold text-[#1E3A8A] mt-2">
                    Ask a Question →
                  </p>
                </button>
              </div>

              {/* Today's Live Class Links */}
              {upcomingLinks.length > 0 && (
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <Video className="w-5 h-5 text-[#EA580C]" />
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      Scheduled Class Links
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {(todaysLinks.length > 0 ? todaysLinks : upcomingLinks).map((l) => (
                      <div
                        key={l.id}
                        className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-xl p-4 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#1E3A8A]">
                            {l.platform} · {l.subject}
                          </p>
                          <h3 className="font-display text-base font-bold text-[#0F172A] mt-1">
                            {l.title}
                          </h3>
                          <p className="font-mono text-xs text-[#475569] mt-1.5">
                            {l.scheduleDate} · {l.scheduleTime}
                          </p>
                        </div>
                        <a
                          href={l.meetingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#EA580C] text-white text-xs font-bold hover:bg-[#C2410C] transition-colors"
                        >
                          Join Live Class
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Class Teachers Preview */}
              {classTeachers.length > 0 && (
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
                  <div className="flex items-center justify-between gap-3 mb-4">
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-[#1E3A8A]" />
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Class {userProfile.studentClass} Teachers
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab('teachers')}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      View all ({classTeachers.length}) →
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {classTeachers.slice(0, 3).map((t) => {
                      const imgFailed = !t.photoUrl || failedTeacherPics[t.id];
                      return (
                        <div
                          key={t.id}
                          className="border border-[#E5E1D8] rounded-xl p-4 flex items-center gap-3.5 bg-[#FAF8F5]/70"
                        >
                          {!imgFailed ? (
                            <img
                              src={t.photoUrl}
                              alt={t.teacherName}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedTeacherPics((prev) => ({ ...prev, [t.id]: true }))
                              }
                              className="w-14 h-14 rounded-xl object-cover object-top border border-[#E5E1D8] shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-[#0D1B2A] text-[#FBBF24] font-display font-bold flex items-center justify-center shrink-0">
                              {t.teacherName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1E3A8A] truncate">{t.subject}</p>
                            <h3 className="font-display text-sm font-bold text-[#0F172A] truncate">
                              {t.teacherName}
                            </h3>
                            <p className="text-[11px] text-[#475569] truncate">
                              {t.qualification}
                            </p>
                            <p className="text-[11px] font-semibold text-[#EA580C] truncate">
                              {t.experienceYears}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Latest Notices */}
              <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
                <div className="flex items-center gap-2 mb-4">
                  <Megaphone className="w-5 h-5 text-[#1E3A8A]" />
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Latest Announcements
                  </h2>
                </div>
                <div className="divide-y divide-[#EFECE6]">
                  {notices.map((n) => (
                    <div key={n.id} className="py-3.5">
                      <div className="flex items-center gap-2 text-xs text-[#64748B] mb-1">
                        <span
                          className={`font-bold ${
                            n.priority === 'important' ? 'text-[#EA580C]' : 'text-[#1E3A8A]'
                          }`}
                        >
                          {n.priority === 'important' ? 'Important' : 'Notice'}
                        </span>
                        <span>·</span>
                        <span>{n.postedByName}</span>
                      </div>
                      <h3 className="text-sm font-bold text-[#0F172A]">{n.title}</h3>
                      <p className="text-sm text-[#475569] mt-1">{n.message}</p>
                    </div>
                  ))}
                  {notices.length === 0 && (
                    <p className="py-4 text-sm text-[#64748B]">No notices posted yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tests' && (
            <StudentOnlineTestsTab
              student={userProfile}
              tests={tests}
              submissions={submissions}
              onRefresh={loadStudentData}
            />
          )}

          {activeTab === 'dpps' && <StudentDppTab student={userProfile} dpps={dpps} />}

          {activeTab === 'doubts' && (
            <StudentDoubtsTab
              student={userProfile}
              doubts={doubts}
              onRefresh={loadStudentData}
            />
          )}

          {activeTab === 'teachers' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    Class {userProfile.studentClass} Faculty & Mentors
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    View your class teachers, their education qualification, and teaching experience.
                  </p>
                </div>
                <span className="text-xs font-bold text-[#1E3A8A] tabular-nums">
                  {classTeachers.length} {classTeachers.length === 1 ? 'Teacher' : 'Teachers'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {classTeachers.map((t) => {
                  const imgFailed = !t.photoUrl || failedTeacherPics[t.id];
                  return (
                    <div
                      key={t.id}
                      className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col"
                    >
                      <div className="aspect-[4/3] bg-[#EFECE6] border-b border-[#E5E1D8] overflow-hidden">
                        {!imgFailed ? (
                          <img
                            src={t.photoUrl}
                            alt={t.teacherName}
                            referrerPolicy="no-referrer"
                            onError={() =>
                              setFailedTeacherPics((prev) => ({ ...prev, [t.id]: true }))
                            }
                            className="w-full h-full object-cover object-top"
                          />
                        ) : (
                          <div className="w-full h-full bg-gradient-to-br from-[#0D1B2A] to-[#1E3A8A] flex flex-col items-center justify-center text-white p-6">
                            <span className="font-display text-2xl font-extrabold text-[#FBBF24]">
                              {t.teacherName.slice(0, 2).toUpperCase()}
                            </span>
                          </div>
                        )}
                      </div>
                      <div className="p-5 space-y-2.5 flex-1">
                        <div>
                          <p className="text-xs font-bold text-[#1E3A8A]">{t.subject}</p>
                          <h3 className="font-display text-lg font-bold text-[#0F172A] mt-0.5">
                            {t.teacherName}
                          </h3>
                        </div>
                        <div className="space-y-1.5 pt-1 text-xs text-[#334155]">
                          <div className="flex items-start gap-2">
                            <GraduationCap className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-[#64748B]">Education: </span>
                              <span className="font-semibold text-[#0F172A]">
                                {t.qualification}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-start gap-2">
                            <Briefcase className="w-4 h-4 text-[#EA580C] shrink-0 mt-0.5" />
                            <div>
                              <span className="text-[#64748B]">Working Experience: </span>
                              <span className="font-semibold text-[#0F172A]">
                                {t.experienceYears}
                              </span>
                            </div>
                          </div>
                        </div>
                        {t.bio && (
                          <p className="text-xs text-[#475569] pt-1 leading-relaxed">{t.bio}</p>
                        )}
                      </div>
                    </div>
                  );
                })}
                {classTeachers.length === 0 && (
                  <div className="sm:col-span-2 lg:col-span-3 bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
                    No teacher profiles have been published for Class {userProfile.studentClass} yet.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'notes' && (
            <div className="space-y-6">
              <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display text-xl font-bold text-[#0F172A]">
                    Class {userProfile.studentClass} Study Notes
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    View and download chapter PDFs and lecture sheets for your class.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchNotes}
                      onChange={(e) => setSearchNotes(e.target.value)}
                      placeholder="Search notes..."
                      className="pl-9 pr-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#D8D2C5] text-xs focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                  </div>
                  <select
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl bg-[#FAF8F5] border border-[#D8D2C5] text-xs font-semibold focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  >
                    <option value="ALL">All Subjects</option>
                    {SUBJECTS_LIST.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredNotes.map((n) => (
                  <div
                    key={n.id}
                    className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#1E3A8A]">
                        {n.subject} · {n.date}
                      </p>
                      <h3 className="font-display text-base font-bold text-[#0F172A] mt-1">
                        {n.title}
                      </h3>
                      {n.description && (
                        <p className="text-xs text-[#475569] mt-2">{n.description}</p>
                      )}
                      <p className="text-xs text-[#64748B] mt-2">Uploaded by {n.uploadedByName}</p>
                    </div>
                    <div className="mt-5 pt-4 border-t border-[#EFECE6]">
                      <a
                        href={n.fileUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] transition-colors"
                      >
                        <Download className="w-3.5 h-3.5" />
                        View / Download
                      </a>
                    </div>
                  </div>
                ))}
                {filteredNotes.length === 0 && (
                  <div className="md:col-span-2 lg:col-span-3 bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
                    No notes found for Class {userProfile.studentClass}.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'attendance' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Attendance Percentage</p>
                  <p className="font-display text-3xl font-extrabold text-[#0D1B2A] mt-1 tabular-nums">
                    {attendance.length > 0 ? `${attendancePct}%` : '—'}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Days Present</p>
                  <p className="font-display text-3xl font-extrabold text-[#059669] mt-1 tabular-nums">
                    {presentCount}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Days Absent</p>
                  <p className="font-display text-3xl font-extrabold text-rose-600 mt-1 tabular-nums">
                    {attendance.length - presentCount}
                  </p>
                </div>
              </div>

              <AttendanceCalendar records={attendance} />
            </div>
          )}

          {activeTab === 'profile' && (
            <div className="max-w-2xl bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-8">
              <h2 className="font-display text-xl font-bold text-[#0F172A] mb-1">
                Student Profile (Read-Only)
              </h2>
              <p className="text-xs text-[#64748B] mb-6">
                Contact the NS Future Pillar Admin if any detail needs correction.
              </p>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-5 text-sm">
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
                  <dt className="text-xs text-[#64748B]">Student ID</dt>
                  <dd className="font-mono font-bold text-[#1E3A8A] mt-1">{userProfile.loginId}</dd>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
                  <dt className="text-xs text-[#64748B]">Full Name</dt>
                  <dd className="font-semibold text-[#0F172A] mt-1">{userProfile.name}</dd>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
                  <dt className="text-xs text-[#64748B]">Class</dt>
                  <dd className="font-semibold text-[#0F172A] mt-1">
                    Class {userProfile.studentClass}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
                  <dt className="text-xs text-[#64748B]">Assigned Batch</dt>
                  <dd className="font-semibold text-[#0F172A] mt-1">{userProfile.batch}</dd>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
                  <dt className="text-xs text-[#64748B]">Parent / Guardian</dt>
                  <dd className="font-semibold text-[#0F172A] mt-1">
                    {studentRecord?.parentName || 'Not provided'}
                  </dd>
                </div>
                <div className="p-4 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
                  <dt className="text-xs text-[#64748B]">Registered Phone</dt>
                  <dd className="font-mono font-semibold text-[#0F172A] mt-1">
                    {studentRecord?.phone || 'Not provided'}
                  </dd>
                </div>
              </dl>
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
};
