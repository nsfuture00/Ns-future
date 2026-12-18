import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  ClipboardCheck,
  ExternalLink,
  FileText,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  Link2,
  Megaphone,
} from 'lucide-react';
import { mergeCatalogBatches } from '../config/instituteConfig';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../lib/firestoreError';
import {
  fetchAnnouncementsForBatches,
  fetchAttendanceForBatches,
  fetchBatchesPublic,
  fetchClassLinksForBatches,
  fetchDoubtsForTeacher,
  fetchDppsForTeacher,
  fetchNotesForTeacher,
  fetchOnlineTestsForTeacher,
  fetchStudentsForBatches,
  fetchSubmissionsForTeacher,
} from '../services/portalService';
import type {
  Announcement,
  AttendanceRecord,
  ClassLevel,
  DoubtQuestion,
  DppItem,
  ManagedBatch,
  OnlineClassLink,
  OnlineTest,
  StudentRoster,
  StudyNote,
  TestSubmission,
} from '../types/portal';
import { PortalShell, type NavTabItem } from '../components/portal/PortalShell';
import {
  AnnouncementsManagerPanel,
  AttendanceManagerPanel,
  ClassLinksManagerPanel,
  NotesManagerPanel,
} from '../components/admin/AdminOperationsTabs';
import {
  DoubtSolverPanel,
  DppManagerPanel,
  OnlineTestsManagerPanel,
} from '../components/portal/CoreAcademicTabs';

const TEACHER_NAV: NavTabItem[] = [
  { id: 'overview', label: 'Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'tests', label: 'Online Tests', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 'dpps', label: 'DPPs', icon: <Layers className="w-4 h-4" /> },
  { id: 'doubts', label: 'Problem Solving', icon: <HelpCircle className="w-4 h-4" /> },
  { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { id: 'notes', label: 'Notes Upload', icon: <FileText className="w-4 h-4" /> },
  { id: 'links', label: 'Class Links', icon: <Link2 className="w-4 h-4" /> },
  { id: 'announcements', label: 'Announcements', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'students', label: 'Batch Students', icon: <GraduationCap className="w-4 h-4" /> },
];

export const TeacherDashboard: React.FC = () => {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [managedBatches, setManagedBatches] = useState<ManagedBatch[]>([]);
  const [students, setStudents] = useState<StudentRoster[]>([]);
  const [tests, setTests] = useState<OnlineTest[]>([]);
  const [submissions, setSubmissions] = useState<TestSubmission[]>([]);
  const [dpps, setDpps] = useState<DppItem[]>([]);
  const [doubts, setDoubts] = useState<DoubtQuestion[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [links, setLinks] = useState<OnlineClassLink[]>([]);
  const [notices, setNotices] = useState<Announcement[]>([]);

  const assignedClasses = (userProfile?.assignedClasses || []) as ClassLevel[];
  const assignedSubjects = userProfile?.assignedSubjects || [];
  const assignedBatches = userProfile?.assignedBatches || [];

  const catalogBatches = useMemo(
    () => mergeCatalogBatches(managedBatches),
    [managedBatches]
  );

  const loadScopedData = useCallback(async () => {
    if (!userProfile) return;
    setLoading(true);
    setLoadError('');
    try {
      const results = await Promise.allSettled([
        assignedBatches.length > 0 ? fetchStudentsForBatches(assignedBatches) : Promise.resolve([]),
        assignedClasses.length > 0 && assignedSubjects.length > 0
          ? fetchOnlineTestsForTeacher(assignedClasses, assignedSubjects)
          : Promise.resolve([]),
        assignedClasses.length > 0 && assignedSubjects.length > 0
          ? fetchSubmissionsForTeacher(assignedClasses, assignedSubjects)
          : Promise.resolve([]),
        assignedClasses.length > 0 && assignedSubjects.length > 0
          ? fetchDppsForTeacher(assignedClasses, assignedSubjects)
          : Promise.resolve([]),
        assignedClasses.length > 0 && assignedSubjects.length > 0
          ? fetchDoubtsForTeacher(assignedClasses, assignedSubjects)
          : Promise.resolve([]),
        assignedClasses.length > 0 && assignedSubjects.length > 0
          ? fetchNotesForTeacher(assignedClasses, assignedSubjects)
          : Promise.resolve([]),
        assignedBatches.length > 0 ? fetchAttendanceForBatches(assignedBatches) : Promise.resolve([]),
        assignedBatches.length > 0 ? fetchClassLinksForBatches(assignedBatches) : Promise.resolve([]),
        assignedBatches.length > 0
          ? fetchAnnouncementsForBatches(assignedBatches)
          : Promise.resolve([]),
        fetchBatchesPublic(),
      ]);

      const [s, tst, sub, dp, dbt, n, a, l, ann, btc] = results;
      if (s.status === 'fulfilled') setStudents(s.value);
      if (tst.status === 'fulfilled') setTests(tst.value);
      if (sub.status === 'fulfilled') setSubmissions(sub.value);
      if (dp.status === 'fulfilled') setDpps(dp.value);
      if (dbt.status === 'fulfilled') setDoubts(dbt.value);
      if (n.status === 'fulfilled') setNotes(n.value);
      if (a.status === 'fulfilled') setAttendance(a.value);
      if (l.status === 'fulfilled') setLinks(l.value);
      if (ann.status === 'fulfilled') setNotices(ann.value);
      if (btc.status === 'fulfilled') setManagedBatches(btc.value);

      const firstError = results.find((r) => r.status === 'rejected') as
        | PromiseRejectedResult
        | undefined;
      if (firstError) {
        setLoadError(
          formatFriendlyError(
            firstError.reason,
            'Some batch data could not be loaded. Please try again.'
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, [userProfile, assignedBatches, assignedClasses, assignedSubjects]);

  useEffect(() => {
    void loadScopedData();
  }, [loadScopedData]);

  if (!userProfile) return null;

  const openDoubtsCount = doubts.filter((d) => d.status === 'open').length;

  return (
    <PortalShell
      portalTitle="Teacher Dashboard"
      roleLabel="Faculty Portal"
      navItems={TEACHER_NAV}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {loadError && (
        <div className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadScopedData()}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading && students.length === 0 && tests.length === 0 && dpps.length === 0 && !loadError ? (
        <div className="py-16 text-center text-sm text-[#64748B]">
          Loading your assigned batches...
        </div>
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="hero-atelier-grid text-white border border-[#1E293B] rounded-2xl p-6 sm:p-7">
                <p className="font-mono text-xs font-semibold text-[#FBBF24] tracking-wide mb-1">
                  {userProfile.loginId} · Faculty Desk
                </p>
                <h1 className="font-display text-2xl font-bold text-white">
                  Welcome, {userProfile.name}
                </h1>
                <p className="text-sm text-[#CBD5E1] mt-1.5">
                  Subjects: <strong className="text-white">{assignedSubjects.join(', ') || 'None'}</strong> ·
                  Classes: <strong className="text-white">{assignedClasses.map((c) => `Class ${c}`).join(', ') || 'None'}</strong>
                </p>
                <p className="text-xs text-[#94A3B8] mt-1">
                  Batches: {assignedBatches.join(' · ') || 'No batches assigned'}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Online Tests Created</p>
                  <p className="font-display text-3xl font-extrabold text-[#0D1B2A] mt-1 tabular-nums">
                    {tests.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">DPPs Published</p>
                  <p className="font-display text-3xl font-extrabold text-[#EA580C] mt-1 tabular-nums">
                    {dpps.length}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Open Student Questions</p>
                  <p className="font-display text-3xl font-extrabold text-[#1E3A8A] mt-1 tabular-nums">
                    {openDoubtsCount}
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Students in Your Batches</p>
                  <p className="font-display text-3xl font-extrabold text-[#059669] mt-1 tabular-nums">
                    {students.length}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
                <h2 className="font-display text-base font-bold text-[#0F172A] mb-3">
                  Upcoming Live Sessions
                </h2>
                <div className="divide-y divide-[#EFECE6]">
                  {links.slice(0, 4).map((l) => (
                    <div key={l.id} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#0F172A]">{l.title}</p>
                        <p className="text-xs text-[#64748B]">
                          {l.batch} · {l.scheduleDate} · {l.scheduleTime}
                        </p>
                      </div>
                      <a
                        href={l.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF8F5] border border-[#E5E1D8] text-[#1E3A8A] text-xs font-semibold hover:bg-[#EFECE6] transition-colors"
                      >
                        Launch
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  ))}
                  {links.length === 0 && (
                    <p className="py-4 text-sm text-[#64748B]">No upcoming links posted yet.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tests' && (
            <OnlineTestsManagerPanel
              actor={userProfile}
              tests={tests}
              submissions={submissions}
              allowedClasses={assignedClasses}
              allowedSubjects={assignedSubjects}
              allowedBatches={assignedBatches}
              catalogBatches={catalogBatches}
              onRefresh={loadScopedData}
            />
          )}

          {activeTab === 'dpps' && (
            <DppManagerPanel
              actor={userProfile}
              dpps={dpps}
              allowedClasses={assignedClasses}
              allowedSubjects={assignedSubjects}
              allowedBatches={assignedBatches}
              catalogBatches={catalogBatches}
              onRefresh={loadScopedData}
            />
          )}

          {activeTab === 'doubts' && (
            <DoubtSolverPanel actor={userProfile} doubts={doubts} onRefresh={loadScopedData} />
          )}

          {activeTab === 'attendance' && (
            <AttendanceManagerPanel
              actor={userProfile}
              students={students}
              attendanceHistory={attendance}
              allowedClasses={assignedClasses}
              allowedBatches={assignedBatches}
              catalogBatches={catalogBatches}
              onRefresh={loadScopedData}
            />
          )}

          {activeTab === 'notes' && (
            <NotesManagerPanel
              actor={userProfile}
              notes={notes}
              allowedClasses={assignedClasses}
              allowedSubjects={assignedSubjects}
              allowedBatches={assignedBatches}
              catalogBatches={catalogBatches}
              onRefresh={loadScopedData}
            />
          )}

          {activeTab === 'links' && (
            <ClassLinksManagerPanel
              actor={userProfile}
              links={links}
              allowedClasses={assignedClasses}
              allowedBatches={assignedBatches}
              allowedSubjects={assignedSubjects}
              catalogBatches={catalogBatches}
              onRefresh={loadScopedData}
            />
          )}

          {activeTab === 'announcements' && (
            <AnnouncementsManagerPanel
              actor={userProfile}
              notices={notices}
              allowedBatches={assignedBatches}
              allowGlobalBroadcast={false}
              onRefresh={loadScopedData}
            />
          )}

          {activeTab === 'students' && (
            <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-[#E5E1D8]">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  My Batch Students (Read-Only)
                </h2>
                <p className="text-xs text-[#64748B]">
                  Displays only Student Name, ID, Class, and Batch for your assigned cohorts.
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
                    <tr>
                      <th className="py-3 px-4">Student ID</th>
                      <th className="py-3 px-4">Student Name</th>
                      <th className="py-3 px-4">Class</th>
                      <th className="py-3 px-4">Batch</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFECE6]">
                    {students.map((s) => (
                      <tr key={s.id} className="hover:bg-[#FAF8F5]/70">
                        <td className="py-3 px-4 font-mono font-bold text-[#1E3A8A]">
                          {s.studentId}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#0F172A]">{s.name}</td>
                        <td className="py-3 px-4 text-[#334155]">Class {s.classLevel}</td>
                        <td className="py-3 px-4 text-xs text-[#475569]">{s.batch}</td>
                      </tr>
                    ))}
                    {students.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-[#64748B]">
                          No students assigned to your batches yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}
    </PortalShell>
  );
};
