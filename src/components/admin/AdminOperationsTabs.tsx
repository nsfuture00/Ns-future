import React, { useMemo, useState } from 'react';
import {
  Download,
  Edit3,
  ExternalLink,
  FileText,
  Link2,
  Megaphone,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  ALL_BATCH_NAMES,
  CLASS_LEVELS,
  getBatchNamesForClass,
  SUBJECTS_LIST,
  type CatalogBatchView,
} from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  createAnnouncement,
  createClassLink,
  createStudyNote,
  deleteAnnouncement,
  deleteClassLink,
  deleteDemoRequest,
  deleteStudyNote,
  saveBatchAttendance,
  updateDemoRequestStatus,
  updateStudyNote,
  uploadNoteFileToStorage,
} from '../../services/portalService';
import type {
  ActivityLog,
  Announcement,
  AttendanceRecord,
  ClassLevel,
  DemoRequest,
  OnlineClassLink,
  StudentRoster,
  StudyNote,
  UserAccount,
} from '../../types/portal';
import { exportAttendanceExcel, getTodayLocalDate } from '../../utils/idAndExcel';

// ── Shared Notes Panel (Admin = all, Teacher = scoped) ────────────────────────
export const NotesManagerPanel: React.FC<{
  actor: UserAccount;
  notes: StudyNote[];
  allowedClasses: ClassLevel[];
  allowedSubjects: string[];
  allowedBatches: string[];
  catalogBatches?: CatalogBatchView[];
  onRefresh: () => Promise<void>;
}> = ({ actor, notes, allowedClasses, allowedSubjects, allowedBatches, catalogBatches, onRefresh }) => {
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>(allowedClasses[0] || '10');
  const [batch, setBatch] = useState(
    allowedBatches.find((b) =>
      getBatchNamesForClass(allowedClasses[0] || '10', catalogBatches).includes(b)
    ) ||
      allowedBatches[0] ||
      getBatchNamesForClass('10', catalogBatches)[0]
  );
  const [subject, setSubject] = useState(allowedSubjects[0] || 'Mathematics');
  const [date, setDate] = useState(() => getTodayLocalDate());
  const [description, setDescription] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [externalUrl, setExternalUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [editingNote, setEditingNote] = useState<StudyNote | null>(null);

  const handleClassSelect = (cls: ClassLevel) => {
    setClassLevel(cls);
    const matching = getBatchNamesForClass(cls, catalogBatches).filter((b) =>
      allowedBatches.includes(b)
    );
    if (matching.length > 0) setBatch(matching[0]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      if (editingNote) {
        await updateStudyNote(
          editingNote,
          { title, classLevel, batch, subject, date, description },
          actor
        );
        setEditingNote(null);
      } else {
        let finalUrl = externalUrl.trim();
        let fileName = title.trim();
        let fileType: 'pdf' | 'image' | 'link' = 'link';
        let storagePath: string | undefined;

        if (file) {
          const uploaded = await uploadNoteFileToStorage(file, classLevel, subject);
          finalUrl = uploaded.fileUrl;
          storagePath = uploaded.storagePath;
          fileName = file.name;
          fileType = file.type.includes('pdf') ? 'pdf' : 'image';
        } else {
          if (!finalUrl.startsWith('https://')) {
            throw new Error(
              'Please attach a PDF/image file or provide a valid https:// document link.'
            );
          }
          fileType = finalUrl.toLowerCase().endsWith('.pdf') ? 'pdf' : 'link';
        }

        await createStudyNote({
          title,
          classLevel,
          batch,
          subject,
          date,
          fileUrl: finalUrl,
          fileName,
          fileType,
          storagePath,
          description,
          actor,
        });
      }
      setTitle('');
      setDescription('');
      setFile(null);
      setExternalUrl('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(
        formatFriendlyError(
          err,
          'Upload failed. Ensure Firebase Storage is enabled or paste an https:// PDF link.'
        )
      );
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
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-[#0F172A]">
            {editingNote ? `Edit Note: ${editingNote.title}` : 'Upload Study Material / Notes'}
          </h2>
          {editingNote && (
            <button
              type="button"
              onClick={() => {
                setEditingNote(null);
                setTitle('');
                setDescription('');
                setFile(null);
                setExternalUrl('');
                setErrorMsg('');
              }}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Note Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Ch. 4 Quadratic Equations Handwritten Notes"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
            <select
              value={classLevel}
              onChange={(e) => handleClassSelect(e.target.value as ClassLevel)}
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
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Batch</label>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {(getBatchNamesForClass(classLevel, catalogBatches).filter((b) =>
                allowedBatches.includes(b)
              ).length > 0
                ? getBatchNamesForClass(classLevel, catalogBatches).filter((b) =>
                    allowedBatches.includes(b)
                  )
                : allowedBatches
              ).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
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
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Short Note (optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Topic summary"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        {!editingNote && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Upload PDF or Image (Firebase Storage)
              </label>
              <label className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-dashed border-[#D8D2C5] bg-[#FAF8F5] text-xs font-medium text-[#334155] cursor-pointer hover:bg-[#F3EFE6]">
                <Upload className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                <span className="truncate">{file ? file.name : 'Choose PDF or PNG/JPG file'}</span>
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
                Or Paste HTTPS PDF / Drive Link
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
        )}

        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-sm font-bold hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            {saving ? 'Saving...' : editingNote ? 'Save Changes' : 'Publish Note'}
          </button>
        </div>
      </form>

      <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
              <tr>
                <th className="py-3 px-4">Title</th>
                <th className="py-3 px-4">Class & Subject</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Uploaded By</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {notes.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-10 text-center text-[#64748B]">
                    No notes uploaded yet for this scope.
                  </td>
                </tr>
              ) : (
                notes.map((n) => (
                  <tr key={n.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2 font-semibold text-[#0F172A]">
                        <FileText className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                        <span>{n.title}</span>
                      </div>
                      <div className="text-xs text-[#64748B]">{n.batch}</div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#334155]">
                      Class {n.classLevel} · {n.subject}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-[#475569]">{n.date}</td>
                    <td className="py-3 px-4 text-xs text-[#475569]">{n.uploadedByName}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <a
                          href={n.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-lg text-[#1E3A8A] hover:bg-[#EFF4FF]"
                          title="Open file"
                        >
                          <ExternalLink className="w-4 h-4" />
                        </a>
                        <button
                          type="button"
                          onClick={() => {
                            setErrorMsg('');
                            setEditingNote(n);
                            setTitle(n.title);
                            setClassLevel(n.classLevel);
                            setBatch(n.batch);
                            setSubject(n.subject);
                            setDate(n.date);
                            setDescription(n.description || '');
                          }}
                          className="p-1.5 rounded-lg text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
                          title="Edit note"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            setErrorMsg('');
                            try {
                              await deleteStudyNote(n, actor);
                              await onRefresh();
                            } catch (err) {
                              setErrorMsg(formatFriendlyError(err, 'Unable to delete note.'));
                            }
                          }}
                          className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          title="Delete note"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ── Shared Attendance Panel ───────────────────────────────────────────────────
export const AttendanceManagerPanel: React.FC<{
  actor: UserAccount;
  students: StudentRoster[];
  attendanceHistory: AttendanceRecord[];
  allowedClasses: ClassLevel[];
  allowedBatches: string[];
  catalogBatches?: CatalogBatchView[];
  onRefresh: () => Promise<void>;
}> = ({
  actor,
  students,
  attendanceHistory,
  allowedClasses,
  allowedBatches,
  catalogBatches,
  onRefresh,
}) => {
  const [selectedClass, setSelectedClass] = useState<ClassLevel>(allowedClasses[0] || '10');
  const [selectedBatch, setSelectedBatch] = useState(
    allowedBatches.find((b) =>
      getBatchNamesForClass(allowedClasses[0] || '10', catalogBatches).includes(b)
    ) ||
      allowedBatches[0] ||
      ALL_BATCH_NAMES[0]
  );
  const [date, setDate] = useState(() => getTodayLocalDate());
  const [statusMap, setStatusMap] = useState<Record<string, 'present' | 'absent'>>({});
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const batchStudents = useMemo(
    () =>
      students.filter(
        (s) => s.batch === selectedBatch && s.classLevel === selectedClass && !s.blocked
      ),
    [students, selectedBatch, selectedClass]
  );

  const existingForDate = useMemo(() => {
    const map: Record<string, 'present' | 'absent'> = {};
    attendanceHistory
      .filter((a) => a.date === date && a.batch === selectedBatch)
      .forEach((a) => {
        map[a.studentDocId] = a.status;
      });
    return map;
  }, [attendanceHistory, date, selectedBatch]);

  const getStatus = (studentId: string): 'present' | 'absent' =>
    statusMap[studentId] || existingForDate[studentId] || 'present';

  const handleSave = async () => {
    if (batchStudents.length === 0) return;
    setSaving(true);
    setSavedMsg('');
    setErrorMsg('');
    try {
      await saveBatchAttendance({
        date,
        classLevel: selectedClass,
        batch: selectedBatch,
        entries: batchStudents.map((s) => ({ student: s, status: getStatus(s.studentId) })),
        actor,
      });
      setSavedMsg(`Saved attendance for ${batchStudents.length} students on ${date}.`);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to save attendance.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[#0F172A]">Mark Daily Attendance</h2>
            <p className="text-xs text-[#64748B]">
              Select class, batch, and date to mark Present or Absent.
            </p>
          </div>
          <button
            type="button"
            disabled={attendanceHistory.length === 0}
            onClick={async () => {
              setErrorMsg('');
              try {
                await exportAttendanceExcel(attendanceHistory, 'attendance-report');
              } catch (err) {
                setErrorMsg(formatFriendlyError(err, 'Unable to export attendance report.'));
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D2C5] bg-white text-xs font-semibold text-[#334155] hover:bg-[#FAF8F5] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#1E3A8A]" />
            Export History (.xlsx)
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
            <select
              value={selectedClass}
              onChange={(e) => {
                const cls = e.target.value as ClassLevel;
                setSelectedClass(cls);
                setStatusMap({});
                setSavedMsg('');
                setErrorMsg('');
                const candidates = getBatchNamesForClass(cls, catalogBatches).filter((b) =>
                  allowedBatches.includes(b)
                );
                if (candidates[0]) setSelectedBatch(candidates[0]);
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
            <label className="block text-xs font-semibold text-[#334155] mb-1">Batch</label>
            <select
              value={selectedBatch}
              onChange={(e) => {
                setSelectedBatch(e.target.value);
                setStatusMap({});
                setSavedMsg('');
                setErrorMsg('');
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {(getBatchNamesForClass(selectedClass, catalogBatches).filter((b) =>
                allowedBatches.includes(b)
              ).length > 0
                ? getBatchNamesForClass(selectedClass, catalogBatches).filter((b) =>
                    allowedBatches.includes(b)
                  )
                : allowedBatches
              ).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Date</label>
            <input
              type="date"
              value={date}
              onChange={(e) => {
                setDate(e.target.value);
                setStatusMap({});
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>

        {batchStudents.length === 0 ? (
          <div className="p-6 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] text-center text-sm text-[#64748B]">
            No active students found in Class {selectedClass} · {selectedBatch}.
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <p className="text-xs font-semibold text-[#475569]">
                {batchStudents.length} students in roster
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, 'present' | 'absent'> = {};
                    batchStudents.forEach((s) => (next[s.studentId] = 'present'));
                    setStatusMap(next);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-emerald-50 text-[#059669] text-xs font-semibold hover:bg-emerald-100 cursor-pointer"
                >
                  Mark All Present
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next: Record<string, 'present' | 'absent'> = {};
                    batchStudents.forEach((s) => (next[s.studentId] = 'absent'));
                    setStatusMap(next);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 cursor-pointer"
                >
                  Mark All Absent
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#EFECE6] border border-[#E5E1D8] rounded-xl overflow-hidden">
              {batchStudents.map((s) => {
                const current = getStatus(s.studentId);
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-4 px-4 py-3 bg-white hover:bg-[#FAF8F5]/60"
                  >
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{s.name}</p>
                      <p className="font-mono text-xs text-[#64748B]">{s.studentId}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setStatusMap((prev) => ({ ...prev, [s.studentId]: 'present' }))
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          current === 'present'
                            ? 'bg-[#059669] text-white'
                            : 'bg-[#FAF8F5] border border-[#E5E1D8] text-[#475569] hover:bg-[#F3EFE6]'
                        }`}
                      >
                        Present
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setStatusMap((prev) => ({ ...prev, [s.studentId]: 'absent' }))
                        }
                        className={`px-3.5 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                          current === 'absent'
                            ? 'bg-rose-600 text-white'
                            : 'bg-[#FAF8F5] border border-[#E5E1D8] text-[#475569] hover:bg-[#F3EFE6]'
                        }`}
                      >
                        Absent
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {savedMsg && <p className="text-xs font-semibold text-[#059669]">{savedMsg}</p>}
            {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}

            <div className="flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSave()}
                className="px-6 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-sm font-bold hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer transition-colors"
              >
                {saving ? 'Saving Attendance...' : 'Save Attendance'}
              </button>
            </div>
          </>
        )}
        {batchStudents.length === 0 && errorMsg && (
          <p className="text-xs font-medium text-rose-600">{errorMsg}</p>
        )}
      </div>

      {/* Attendance History */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
        <div className="px-5 py-4 border-b border-[#E5E1D8]">
          <h3 className="font-display text-base font-bold text-[#0F172A]">Recent Attendance History</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
              <tr>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Student ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Batch</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Marked By</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {attendanceHistory.slice(0, 40).map((r) => (
                <tr key={r.id} className="hover:bg-[#FAF8F5]/60">
                  <td className="py-2.5 px-4 font-mono text-xs text-[#334155]">{r.date}</td>
                  <td className="py-2.5 px-4 font-mono text-xs font-bold text-[#1E3A8A]">
                    {r.studentDocId}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-[#0F172A]">{r.studentName}</td>
                  <td className="py-2.5 px-4 text-xs text-[#475569]">{r.batch}</td>
                  <td className="py-2.5 px-4 text-xs font-bold">
                    {r.status === 'present' ? (
                      <span className="text-[#059669]">Present</span>
                    ) : (
                      <span className="text-rose-700">Absent</span>
                    )}
                  </td>
                  <td className="py-2.5 px-4 text-xs text-[#475569]">{r.markedByName}</td>
                </tr>
              ))}
              {attendanceHistory.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#64748B]">
                    No attendance records saved yet.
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

// ── Shared Online Class Links Panel ───────────────────────────────────────────
export const ClassLinksManagerPanel: React.FC<{
  actor: UserAccount;
  links: OnlineClassLink[];
  allowedClasses: ClassLevel[];
  allowedBatches: string[];
  allowedSubjects: string[];
  catalogBatches?: CatalogBatchView[];
  onRefresh: () => Promise<void>;
}> = ({
  actor,
  links,
  allowedClasses,
  allowedBatches,
  allowedSubjects,
  catalogBatches,
  onRefresh,
}) => {
  const [title, setTitle] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>(allowedClasses[0] || '10');
  const [batch, setBatch] = useState(
    allowedBatches.find((b) =>
      getBatchNamesForClass(allowedClasses[0] || '10', catalogBatches).includes(b)
    ) ||
      allowedBatches[0] ||
      ALL_BATCH_NAMES[0]
  );
  const [subject, setSubject] = useState(allowedSubjects[0] || SUBJECTS_LIST[0]);
  const [platform, setPlatform] = useState<'Zoom' | 'Google Meet' | 'YouTube Live'>('Google Meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [scheduleDate, setScheduleDate] = useState(() => getTodayLocalDate());
  const [scheduleTime, setScheduleTime] = useState('05:00 PM – 06:15 PM');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!meetingUrl.trim().startsWith('https://')) {
      setErrorMsg('Please enter a valid https:// meeting or stream link.');
      return;
    }
    setSaving(true);
    try {
      await createClassLink({
        title,
        classLevel,
        batch,
        subject,
        platform,
        meetingUrl: meetingUrl.trim(),
        scheduleDate,
        scheduleTime,
        actor,
      });
      setTitle('');
      setMeetingUrl('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to publish class link.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
      >
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Post Online Class Link</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Topic / Session Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Trigonometry Live Problem Solving"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
            <select
              value={classLevel}
              onChange={(e) => {
                const cls = e.target.value as ClassLevel;
                setClassLevel(cls);
                const matching = getBatchNamesForClass(cls, catalogBatches).filter((b) =>
                  allowedBatches.includes(b)
                );
                if (matching[0]) setBatch(matching[0]);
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
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Batch</label>
            <select
              value={batch}
              onChange={(e) => setBatch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {(getBatchNamesForClass(classLevel, catalogBatches).filter((b) =>
                allowedBatches.includes(b)
              ).length > 0
                ? getBatchNamesForClass(classLevel, catalogBatches).filter((b) =>
                    allowedBatches.includes(b)
                  )
                : allowedBatches
              ).map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Platform</label>
            <select
              value={platform}
              onChange={(e) =>
                setPlatform(e.target.value as 'Zoom' | 'Google Meet' | 'YouTube Live')
              }
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="Google Meet">Google Meet</option>
              <option value="Zoom">Zoom</option>
              <option value="YouTube Live">YouTube Live</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Date</label>
            <input
              type="date"
              required
              value={scheduleDate}
              onChange={(e) => setScheduleDate(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Time Slot</label>
            <input
              type="text"
              required
              value={scheduleTime}
              onChange={(e) => setScheduleTime(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Meeting / Unlisted Stream URL (https://)
            </label>
            <input
              type="url"
              required
              value={meetingUrl}
              onChange={(e) => setMeetingUrl(e.target.value)}
              placeholder="https://meet.google.com/abc-defg-hij"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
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
            <Link2 className="w-4 h-4" />
            {saving ? 'Publishing...' : 'Publish Class Link'}
          </button>
        </div>
      </form>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {links.map((l) => (
          <div
            key={l.id}
            className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col justify-between shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
          >
            <div>
              <p className="text-xs font-semibold text-[#1E3A8A]">
                {l.platform} · Class {l.classLevel} · {l.subject}
              </p>
              <h3 className="font-display text-base font-bold text-[#0F172A] mt-1">{l.title}</h3>
              <p className="text-xs text-[#475569] mt-1">{l.batch}</p>
              <p className="font-mono text-xs text-[#64748B] mt-2">
                {l.scheduleDate} · {l.scheduleTime}
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-[#EFECE6] flex items-center justify-between gap-2">
              <a
                href={l.meetingUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#1E3A8A] hover:underline inline-flex items-center gap-1"
              >
                Open Link
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                type="button"
                onClick={async () => {
                  setErrorMsg('');
                  try {
                    await deleteClassLink(l, actor);
                    await onRefresh();
                  } catch (err) {
                    setErrorMsg(formatFriendlyError(err, 'Unable to delete class link.'));
                  }
                }}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
        {links.length === 0 && (
          <div className="md:col-span-2 bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center text-sm text-[#64748B]">
            No live class links scheduled yet.
          </div>
        )}
      </div>
    </div>
  );
};

// ── Shared Announcements Panel ────────────────────────────────────────────────
export const AnnouncementsManagerPanel: React.FC<{
  actor: UserAccount;
  notices: Announcement[];
  allowedBatches: string[];
  allowGlobalBroadcast: boolean;
  onRefresh: () => Promise<void>;
}> = ({ actor, notices, allowedBatches, allowGlobalBroadcast, onRefresh }) => {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetBatch, setTargetBatch] = useState(
    allowGlobalBroadcast ? 'ALL' : allowedBatches[0] || ''
  );
  const [targetClass, setTargetClass] = useState<'ALL' | ClassLevel>(
    allowGlobalBroadcast ? 'ALL' : actor.assignedClasses?.[0] || '10'
  );
  const [priority, setPriority] = useState<'normal' | 'important'>('normal');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSaving(true);
    try {
      await createAnnouncement({
        title,
        message,
        targetClass,
        targetBatch,
        priority,
        actor,
      });
      setTitle('');
      setMessage('');
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to post announcement.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleCreate}
        className="bg-white border border-[#E5E1D8] rounded-2xl p-6 space-y-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
      >
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Post Announcement</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Target Batch</label>
            <select
              value={targetBatch}
              onChange={(e) => {
                const val = e.target.value;
                setTargetBatch(val);
                if (val === 'ALL') {
                  setTargetClass('ALL');
                } else {
                  const match = val.match(/Class\s(10|6|7|8|9)/i);
                  if (match) setTargetClass(match[1] as ClassLevel);
                }
              }}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {allowGlobalBroadcast && <option value="ALL">All Students (Institute-Wide)</option>}
              {allowedBatches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Priority</label>
            <select
              value={priority}
              onChange={(e) => setPriority(e.target.value as 'normal' | 'important')}
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              <option value="normal">Normal Notice</option>
              <option value="important">Important Alert</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Notice Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Sunday Test Syllabus"
              className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-semibold text-[#334155] mb-1">Message</label>
          <textarea
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Write the notice clearly for students and parents..."
            className="w-full px-3 py-2 rounded-xl border border-[#D8D2C5] bg-[#FAF8F5] text-sm text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>
        {errorMsg && <p className="text-xs font-medium text-rose-600">{errorMsg}</p>}
        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-sm font-bold hover:bg-[#1E3A8A] disabled:opacity-60 cursor-pointer transition-colors"
          >
            <Megaphone className="w-4 h-4" />
            {saving ? 'Posting...' : 'Publish Notice'}
          </button>
        </div>
      </form>

      <div className="space-y-3">
        {notices.map((n) => (
          <div
            key={n.id}
            className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex items-start justify-between gap-4 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B] mb-1">
                <span
                  className={`font-bold ${
                    n.priority === 'important' ? 'text-[#EA580C]' : 'text-[#1E3A8A]'
                  }`}
                >
                  {n.priority === 'important' ? 'Important' : 'Notice'}
                </span>
                <span>·</span>
                <span>{n.targetBatch === 'ALL' ? 'All Batches' : n.targetBatch}</span>
                <span>·</span>
                <span>Posted by {n.postedByName}</span>
              </div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">{n.title}</h3>
              <p className="text-sm text-[#475569] mt-1 leading-relaxed">{n.message}</p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setErrorMsg('');
                try {
                  await deleteAnnouncement(n, actor);
                  await onRefresh();
                } catch (err) {
                  setErrorMsg(formatFriendlyError(err, 'Unable to delete announcement.'));
                }
              }}
              className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
        {notices.length === 0 && (
          <div className="bg-white border border-[#E5E1D8] rounded-2xl p-8 text-center text-sm text-[#64748B]">
            No announcements published yet.
          </div>
        )}
      </div>
    </div>
  );
};

// ── Admin Activity Log Tab ────────────────────────────────────────────────────
export const ActivityLogPanel: React.FC<{ logs: ActivityLog[] }> = ({ logs }) => (
  <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
    <div className="px-6 py-4 border-b border-[#E5E1D8]">
      <h2 className="font-display text-lg font-bold text-[#0F172A]">Teacher & Admin Activity Log</h2>
      <p className="text-xs text-[#64748B]">
        Immutable audit trail of notes uploaded, attendance saved, class links, and notices.
      </p>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
          <tr>
            <th className="py-3 px-4">When</th>
            <th className="py-3 px-4">Actor</th>
            <th className="py-3 px-4">Action</th>
            <th className="py-3 px-4">Details</th>
            <th className="py-3 px-4">Scope</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#EFECE6]">
          {logs.map((log) => (
            <tr key={log.id} className="hover:bg-[#FAF8F5]/60">
              <td className="py-2.5 px-4 font-mono text-xs text-[#64748B] whitespace-nowrap">
                {log.createdAt ? log.createdAt.toDate().toLocaleString('en-IN') : 'Just now'}
              </td>
              <td className="py-2.5 px-4 text-xs font-semibold text-[#0F172A]">
                {log.actorName}{' '}
                <span className="text-[#94A3B8] font-normal">({log.actorRole})</span>
              </td>
              <td className="py-2.5 px-4 font-mono text-xs text-[#1E3A8A]">{log.action}</td>
              <td className="py-2.5 px-4 text-xs text-[#334155]">{log.targetSummary}</td>
              <td className="py-2.5 px-4 text-xs text-[#64748B]">
                {log.classLevel ? `Class ${log.classLevel}` : '-'}
              </td>
            </tr>
          ))}
          {logs.length === 0 && (
            <tr>
              <td colSpan={5} className="py-8 text-center text-[#64748B]">
                No activity recorded yet.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </div>
);

// ── Admin Demo Requests Tab ───────────────────────────────────────────────────
export const DemoRequestsPanel: React.FC<{
  requests: DemoRequest[];
  onRefresh: () => Promise<void>;
}> = ({ requests, onRefresh }) => {
  const [errorMsg, setErrorMsg] = useState('');

  return (
    <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden shadow-[0_1px_2px_rgba(13,27,42,0.03)]">
      <div className="px-6 py-4 border-b border-[#E5E1D8]">
        <h2 className="font-display text-lg font-bold text-[#0F172A]">Free Demo Requests</h2>
        <p className="text-xs text-[#64748B]">
          Leads submitted from the public website Free Demo form.
        </p>
        {errorMsg && <p className="text-xs font-medium text-rose-600 mt-2">{errorMsg}</p>}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
            <tr>
              <th className="py-3 px-4">Student & Parent</th>
              <th className="py-3 px-4">Phone & City</th>
              <th className="py-3 px-4">Class & Batch</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Delete</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFECE6]">
            {requests.map((r) => (
              <tr key={r.id} className="hover:bg-[#FAF8F5]/60">
                <td className="py-3 px-4">
                  <div className="font-semibold text-[#0F172A]">{r.studentName}</div>
                  <div className="text-xs text-[#64748B]">Parent: {r.parentName}</div>
                </td>
                <td className="py-3 px-4 text-xs">
                  <div className="font-mono font-semibold text-[#0F172A]">{r.phone}</div>
                  <div className="text-[#64748B]">{r.city}</div>
                </td>
                <td className="py-3 px-4 text-xs text-[#334155]">
                  <div>Class {r.classLevel}</div>
                  <div className="text-[#64748B]">{r.preferredBatch || '-'}</div>
                </td>
                <td className="py-3 px-4">
                  <select
                    value={r.status}
                    onChange={async (e) => {
                      setErrorMsg('');
                      try {
                        await updateDemoRequestStatus(
                          r.id,
                          e.target.value as 'new' | 'contacted' | 'enrolled'
                        );
                        await onRefresh();
                      } catch (err) {
                        setErrorMsg(
                          formatFriendlyError(err, 'Unable to update demo request status.')
                        );
                      }
                    }}
                    className="px-2.5 py-1 rounded-lg border border-[#D8D2C5] bg-[#FAF8F5] text-xs font-semibold text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  >
                    <option value="new">New</option>
                    <option value="contacted">Contacted</option>
                    <option value="enrolled">Enrolled</option>
                  </select>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={async () => {
                      setErrorMsg('');
                      try {
                        await deleteDemoRequest(r.id);
                        await onRefresh();
                      } catch (err) {
                        setErrorMsg(formatFriendlyError(err, 'Unable to delete demo request.'));
                      }
                    }}
                    className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </td>
              </tr>
            ))}
            {requests.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-[#64748B]">
                  No demo requests yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
