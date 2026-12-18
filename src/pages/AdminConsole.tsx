import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  CalendarCheck,
  ClipboardCheck,
  FileText,
  GraduationCap,
  HelpCircle,
  Image as ImageIcon,
  IndianRupee,
  Layers,
  LayoutDashboard,
  Link2,
  Megaphone,
  PhoneCall,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  CLASS_LEVELS,
  getAllBatchNames,
  mergeCatalogBatches,
  SUBJECTS_LIST,
} from '../config/instituteConfig';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../lib/firestoreError';
import { getTodayLocalDate } from '../utils/idAndExcel';
import {
  fetchActivityLogs,
  fetchAllStudentsWithContacts,
  fetchAllTeachers,
  fetchAnnouncementsForAdmin,
  fetchAttendanceForAdmin,
  fetchBatchesForAdmin,
  fetchClassLinksForAdmin,
  fetchDemoRequests,
  fetchDoubtsForAdmin,
  fetchDppsForAdmin,
  fetchNotesForAdmin,
  fetchOnlineTestsForAdmin,
  fetchSiteHeroSettings,
  fetchSubmissionsForAdmin,
  fetchTeacherShowcaseForAdmin,
  fetchTopperCelebrations,
} from '../services/portalService';
import type {
  ActivityLog,
  Announcement,
  AttendanceRecord,
  DemoRequest,
  DoubtQuestion,
  DppItem,
  ManagedBatch,
  OnlineClassLink,
  OnlineTest,
  SiteHeroSettings,
  StudentWithContact,
  StudyNote,
  TeacherProfile,
  TeacherShowcase,
  TestSubmission,
  TopperCelebration,
} from '../types/portal';
import { PortalShell, type NavTabItem } from '../components/portal/PortalShell';
import { AdminBatchesTab } from '../components/admin/AdminBatchesTab';
import { AdminHeroPicTab } from '../components/admin/AdminHeroPicTab';
import { AdminStudentsTab } from '../components/admin/AdminStudentsTab';
import { AdminTeachersTab } from '../components/admin/AdminTeachersTab';
import {
  ActivityLogPanel,
  AnnouncementsManagerPanel,
  AttendanceManagerPanel,
  ClassLinksManagerPanel,
  DemoRequestsPanel,
  NotesManagerPanel,
} from '../components/admin/AdminOperationsTabs';
import {
  DoubtSolverPanel,
  DppManagerPanel,
  OnlineTestsManagerPanel,
  TeacherShowcaseManagerPanel,
  TopperCelebrationManagerPanel,
} from '../components/portal/CoreAcademicTabs';

const NAV_ITEMS: NavTabItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
  { id: 'tests', label: 'Online Tests', icon: <ClipboardCheck className="w-4 h-4" /> },
  { id: 'dpps', label: 'DPPs', icon: <Layers className="w-4 h-4" /> },
  { id: 'doubts', label: 'Problem Solving', icon: <HelpCircle className="w-4 h-4" /> },
  { id: 'attendance', label: 'Attendance', icon: <CalendarCheck className="w-4 h-4" /> },
  { id: 'toppers', label: 'Topper Pics', icon: <Award className="w-4 h-4" /> },
  { id: 'teacherPics', label: 'Teacher Pics', icon: <UserCheck className="w-4 h-4" /> },
  { id: 'heroPic', label: 'Website Hero Pic', icon: <ImageIcon className="w-4 h-4" /> },
  { id: 'batches', label: 'Batches & Pricing', icon: <IndianRupee className="w-4 h-4" /> },
  { id: 'students', label: 'Students', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'teachers', label: 'Teachers', icon: <Users className="w-4 h-4" /> },
  { id: 'notes', label: 'Notes Upload', icon: <FileText className="w-4 h-4" /> },
  { id: 'links', label: 'Class Links', icon: <Link2 className="w-4 h-4" /> },
  { id: 'announcements', label: 'Announcements', icon: <Megaphone className="w-4 h-4" /> },
  { id: 'activity', label: 'Activity Log', icon: <Activity className="w-4 h-4" /> },
  { id: 'demos', label: 'Demo Requests', icon: <PhoneCall className="w-4 h-4" /> },
];

export const AdminConsole: React.FC = () => {
  const { userProfile } = useAuth();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [managedBatches, setManagedBatches] = useState<ManagedBatch[]>([]);
  const [students, setStudents] = useState<StudentWithContact[]>([]);
  const [teachers, setTeachers] = useState<TeacherProfile[]>([]);
  const [tests, setTests] = useState<OnlineTest[]>([]);
  const [submissions, setSubmissions] = useState<TestSubmission[]>([]);
  const [dpps, setDpps] = useState<DppItem[]>([]);
  const [doubts, setDoubts] = useState<DoubtQuestion[]>([]);
  const [toppers, setToppers] = useState<TopperCelebration[]>([]);
  const [teacherShowcase, setTeacherShowcase] = useState<TeacherShowcase[]>([]);
  const [notes, setNotes] = useState<StudyNote[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [links, setLinks] = useState<OnlineClassLink[]>([]);
  const [notices, setNotices] = useState<Announcement[]>([]);
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [demos, setDemos] = useState<DemoRequest[]>([]);
  const [heroSettings, setHeroSettings] = useState<SiteHeroSettings | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const results = await Promise.allSettled([
        fetchAllStudentsWithContacts(),
        fetchAllTeachers(),
        fetchOnlineTestsForAdmin(),
        fetchSubmissionsForAdmin(),
        fetchDppsForAdmin(),
        fetchDoubtsForAdmin(),
        fetchTopperCelebrations(),
        fetchTeacherShowcaseForAdmin(),
        fetchNotesForAdmin(),
        fetchAttendanceForAdmin(),
        fetchClassLinksForAdmin(),
        fetchAnnouncementsForAdmin(),
        fetchActivityLogs(),
        fetchDemoRequests(),
        fetchBatchesForAdmin(),
        fetchSiteHeroSettings(),
      ]);

      const [s, t, tst, sub, dp, dbt, top, tsh, n, a, l, ann, lg, dm, btc, hr] = results;
      if (s.status === 'fulfilled') setStudents(s.value);
      if (t.status === 'fulfilled') setTeachers(t.value);
      if (tst.status === 'fulfilled') setTests(tst.value);
      if (sub.status === 'fulfilled') setSubmissions(sub.value);
      if (dp.status === 'fulfilled') setDpps(dp.value);
      if (dbt.status === 'fulfilled') setDoubts(dbt.value);
      if (top.status === 'fulfilled') setToppers(top.value);
      if (tsh.status === 'fulfilled') setTeacherShowcase(tsh.value);
      if (n.status === 'fulfilled') setNotes(n.value);
      if (a.status === 'fulfilled') setAttendance(a.value);
      if (l.status === 'fulfilled') setLinks(l.value);
      if (ann.status === 'fulfilled') setNotices(ann.value);
      if (lg.status === 'fulfilled') setLogs(lg.value);
      if (dm.status === 'fulfilled') setDemos(dm.value);
      if (btc.status === 'fulfilled') setManagedBatches(btc.value);
      if (hr.status === 'fulfilled') setHeroSettings(hr.value);

      const firstError = results.find((r) => r.status === 'rejected') as
        | PromiseRejectedResult
        | undefined;
      if (firstError) {
        setLoadError(
          formatFriendlyError(
            firstError.reason,
            'Some institute data could not be loaded. Please try again.'
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  if (!userProfile) return null;

  const catalogBatches = React.useMemo(
    () => mergeCatalogBatches(managedBatches),
    [managedBatches]
  );
  const activeBatchNames = React.useMemo(
    () => getAllBatchNames(catalogBatches),
    [catalogBatches]
  );

  const todayStr = getTodayLocalDate();
  const todayRecords = attendance.filter((a) => a.date === todayStr);
  const todayPresent = todayRecords.filter((a) => a.status === 'present').length;
  const todayRate =
    todayRecords.length > 0 ? `${Math.round((todayPresent / todayRecords.length) * 100)}%` : '—';
  const openDoubtsCount = doubts.filter((d) => d.status === 'open').length;

  return (
    <PortalShell
      portalTitle="Admin Console"
      roleLabel="Institute Administrator"
      navItems={NAV_ITEMS}
      activeTab={activeTab}
      onSelectTab={setActiveTab}
    >
      {loadError && (
        <div className="mb-4 p-4 rounded-xl bg-rose-50 border border-rose-200 flex flex-wrap items-center justify-between gap-3 text-sm text-rose-700">
          <span>{loadError}</span>
          <button
            type="button"
            onClick={() => void loadAll()}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {loading && students.length === 0 && tests.length === 0 && !loadError ? (
        <div className="py-16 flex items-center justify-center text-[#64748B] text-sm">
          Loading institute data...
        </div>
      ) : (
        <>
          {activeTab === 'dashboard' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Online Tests & Submissions</p>
                  <p className="font-display text-3xl font-extrabold text-[#0D1B2A] mt-1 tabular-nums">
                    {tests.length}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {submissions.length} student test attempts
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">DPPs Published</p>
                  <p className="font-display text-3xl font-extrabold text-[#EA580C] mt-1 tabular-nums">
                    {dpps.length}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1">Daily practice problem sets</p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Open Doubts / Questions</p>
                  <p className="font-display text-3xl font-extrabold text-[#1E3A8A] mt-1 tabular-nums">
                    {openDoubtsCount}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {doubts.length} total questions posted
                  </p>
                </div>
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5">
                  <p className="text-xs font-semibold text-[#64748B]">Today’s Attendance</p>
                  <p className="font-display text-3xl font-extrabold text-[#059669] mt-1 tabular-nums">
                    {todayRate}
                  </p>
                  <p className="text-xs text-[#64748B] mt-1 tabular-nums">
                    {todayPresent} / {todayRecords.length} marked · {students.length} students
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      Recent Question Solving Requests
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('doubts')}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      Answer questions
                    </button>
                  </div>
                  <div className="divide-y divide-[#EFECE6]">
                    {doubts.slice(0, 5).map((d) => (
                      <div key={d.id} className="py-3 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-semibold text-[#0F172A]">{d.title}</p>
                          <p className="text-xs text-[#64748B]">
                            Class {d.classLevel} · {d.subject} · {d.studentName}
                          </p>
                        </div>
                        <span
                          className={`text-xs font-bold ${
                            d.status === 'solved' ? 'text-[#059669]' : 'text-[#EA580C]'
                          }`}
                        >
                          {d.status === 'solved' ? 'Solved' : 'Open'}
                        </span>
                      </div>
                    ))}
                    {doubts.length === 0 && (
                      <p className="py-6 text-sm text-[#64748B] text-center">
                        No student doubts posted yet.
                      </p>
                    )}
                  </div>
                </div>

                <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      Recent Teacher & Admin Activity
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('activity')}
                      className="text-xs font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      View log
                    </button>
                  </div>
                  <div className="divide-y divide-[#EFECE6]">
                    {logs.slice(0, 5).map((lg) => (
                      <div key={lg.id} className="py-3">
                        <p className="text-sm font-medium text-[#0F172A]">{lg.targetSummary}</p>
                        <p className="text-xs text-[#64748B] mt-0.5">
                          {lg.actorName} ({lg.actorRole}) ·{' '}
                          {lg.createdAt ? lg.createdAt.toDate().toLocaleString('en-IN') : 'Just now'}
                        </p>
                      </div>
                    ))}
                    {logs.length === 0 && (
                      <p className="py-6 text-sm text-[#64748B] text-center">
                        No activity logged yet.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'tests' && (
            <OnlineTestsManagerPanel
              actor={userProfile}
              tests={tests}
              submissions={submissions}
              allowedClasses={CLASS_LEVELS}
              allowedSubjects={[...SUBJECTS_LIST]}
              allowedBatches={activeBatchNames}
              catalogBatches={catalogBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'dpps' && (
            <DppManagerPanel
              actor={userProfile}
              dpps={dpps}
              allowedClasses={CLASS_LEVELS}
              allowedSubjects={[...SUBJECTS_LIST]}
              allowedBatches={activeBatchNames}
              catalogBatches={catalogBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'doubts' && (
            <DoubtSolverPanel actor={userProfile} doubts={doubts} onRefresh={loadAll} />
          )}

          {activeTab === 'attendance' && (
            <AttendanceManagerPanel
              actor={userProfile}
              students={students}
              attendanceHistory={attendance}
              allowedClasses={CLASS_LEVELS}
              allowedBatches={activeBatchNames}
              catalogBatches={catalogBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'toppers' && (
            <TopperCelebrationManagerPanel
              actor={userProfile}
              toppers={toppers}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'teacherPics' && (
            <TeacherShowcaseManagerPanel
              actor={userProfile}
              profiles={teacherShowcase}
              teachers={teachers}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'heroPic' && (
            <AdminHeroPicTab
              actor={userProfile}
              currentSettings={heroSettings}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'batches' && (
            <AdminBatchesTab
              actor={userProfile}
              firestoreBatches={managedBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'students' && (
            <AdminStudentsTab
              students={students}
              catalogBatches={catalogBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'teachers' && (
            <AdminTeachersTab
              teachers={teachers}
              allBatchNames={activeBatchNames}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'notes' && (
            <NotesManagerPanel
              actor={userProfile}
              notes={notes}
              allowedClasses={CLASS_LEVELS}
              allowedSubjects={[...SUBJECTS_LIST]}
              allowedBatches={activeBatchNames}
              catalogBatches={catalogBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'links' && (
            <ClassLinksManagerPanel
              actor={userProfile}
              links={links}
              allowedClasses={CLASS_LEVELS}
              allowedBatches={activeBatchNames}
              allowedSubjects={[...SUBJECTS_LIST]}
              catalogBatches={catalogBatches}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'announcements' && (
            <AnnouncementsManagerPanel
              actor={userProfile}
              notices={notices}
              allowedBatches={activeBatchNames}
              allowGlobalBroadcast={true}
              onRefresh={loadAll}
            />
          )}

          {activeTab === 'activity' && <ActivityLogPanel logs={logs} />}

          {activeTab === 'demos' && (
            <DemoRequestsPanel requests={demos} onRefresh={loadAll} />
          )}
        </>
      )}
    </PortalShell>
  );
};
