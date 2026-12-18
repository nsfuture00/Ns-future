import React, { useState } from 'react';
import { Ban, CheckCircle, Edit3, Eye, EyeOff, Plus, Sparkles, Trash2 } from 'lucide-react';
import { ALL_BATCH_NAMES, CLASS_LEVELS, SUBJECTS_LIST } from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  createTeacherAccount,
  deleteTeacherRecord,
  previewNextAutoTeacherId,
  toggleTeacherBlocked,
  updateTeacherAssignments,
} from '../../services/portalService';
import type { ClassLevel, TeacherProfile } from '../../types/portal';
import {
  generateReadablePassword,
  isValidFixedId,
  normalizeFixedId,
} from '../../utils/idAndExcel';
import { CredentialPopup } from '../portal/CredentialPopup';
import { ErrorAlertBox } from '../portal/ErrorAlertBox';

interface AdminTeachersTabProps {
  teachers: TeacherProfile[];
  allBatchNames?: string[];
  onRefresh: () => Promise<void>;
}

export const AdminTeachersTab: React.FC<AdminTeachersTabProps> = ({
  teachers,
  allBatchNames,
  onRefresh,
}) => {
  const availableBatches = Array.from(
    new Set([...(allBatchNames && allBatchNames.length > 0 ? allBatchNames : ALL_BATCH_NAMES)])
  );
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [customTeacherId, setCustomTeacherId] = useState('');
  const [customPassword, setCustomPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [phone, setPhone] = useState('');
  const [selectedSubjects, setSelectedSubjects] = useState<string[]>(['Mathematics']);
  const [selectedClasses, setSelectedClasses] = useState<ClassLevel[]>(['10']);
  const [selectedBatches, setSelectedBatches] = useState<string[]>(['Class 10 Board Exam Batch']);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [createdCreds, setCreatedCreds] = useState<{
    name: string;
    teacherId: string;
    password: string;
    phone?: string;
    extra: string;
    mustChangePassword: boolean;
  } | null>(null);

  const [editing, setEditing] = useState<TeacherProfile | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const resetFormFields = () => {
    setName('');
    setCustomTeacherId('');
    setCustomPassword('');
    setShowPassword(false);
    setMustChangePassword(false);
    setPhone('');
    setSelectedSubjects(['Mathematics']);
    setSelectedClasses(['10']);
    setSelectedBatches([availableBatches[0] || 'Class 10 Board Exam Batch']);
    setErrorMsg('');
  };

  const toggleItem = <T extends string>(arr: T[], item: T): T[] =>
    arr.includes(item) ? arr.filter((x) => x !== item) : [...arr, item];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalizedId = customTeacherId.trim() ? normalizeFixedId(customTeacherId) : '';
    if (normalizedId && !isValidFixedId(normalizedId)) {
      setErrorMsg(
        'Fixed Teacher ID must be 3–30 characters using only letters, numbers, hyphens (-), or underscores (_).'
      );
      return;
    }

    const trimmedPass = customPassword.trim();
    if (trimmedPass && trimmedPass.length < 6) {
      setErrorMsg('Teacher password must be at least 6 characters long.');
      return;
    }

    if (selectedSubjects.length === 0 || selectedClasses.length === 0 || selectedBatches.length === 0) {
      setErrorMsg('Please assign at least one subject, one class, and one batch.');
      return;
    }
    setSaving(true);
    try {
      const res = await createTeacherAccount({
        name,
        subject: selectedSubjects[0],
        assignedSubjects: selectedSubjects,
        assignedClasses: selectedClasses,
        assignedBatches: selectedBatches,
        phone,
        customTeacherId: normalizedId || undefined,
        customPassword: trimmedPass || undefined,
        mustChangePassword,
      });
      setCreatedCreds({
        name,
        teacherId: res.teacherId,
        password: res.password,
        phone,
        extra: `Classes: ${selectedClasses.join(', ')} · Subjects: ${selectedSubjects.join(', ')}`,
        mustChangePassword,
      });
      resetFormFields();
      setShowAdd(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to create teacher account.'));
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (t: TeacherProfile) => {
    setErrorMsg('');
    setConfirmDeleteId(null);
    setShowAdd(false);
    setEditing(t);
    setName(t.name);
    setPhone(t.phone || '');
    setSelectedSubjects(t.assignedSubjects);
    setSelectedClasses(t.assignedClasses);
    setSelectedBatches(t.assignedBatches);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setErrorMsg('');
    if (selectedSubjects.length === 0 || selectedClasses.length === 0 || selectedBatches.length === 0) {
      setErrorMsg('Teacher must keep at least one subject, class, and batch.');
      return;
    }
    setSaving(true);
    try {
      await updateTeacherAssignments(editing, {
        name,
        subject: selectedSubjects[0],
        assignedSubjects: selectedSubjects,
        assignedClasses: selectedClasses,
        assignedBatches: selectedBatches,
        phone,
        blocked: editing.blocked,
      });
      setEditing(null);
      resetFormFields();
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to update teacher assignments.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">Teacher Management</h2>
          <p className="text-sm text-[#475569]">
            Assign your own Fixed Teacher ID & Password (or auto-generate). Teachers log in directly with ID & Password — no Gmail or phone required.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setConfirmDeleteId(null);
            if (!showAdd) {
              resetFormFields();
              setShowAdd(true);
            } else {
              setShowAdd(false);
              setErrorMsg('');
            }
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          Add Teacher
        </button>
      </div>

      {errorMsg && <ErrorAlertBox message={errorMsg} />}

      {(showAdd || editing) && (
        <form
          onSubmit={editing ? handleSaveEdit : handleCreate}
          className="bg-white border border-[#D8D2C5] rounded-2xl p-6 space-y-5"
        >
          <div className="flex items-center justify-between pb-2 border-b border-[#EFECE6]">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                {editing ? `Edit Teacher ${editing.teacherId}` : 'Create Fixed Teacher ID & Password'}
              </h3>
              {!editing && (
                <p className="text-xs text-[#64748B]">
                  Type a custom ID and password for your teacher, or leave blank to auto-generate.
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAdd(false);
                setEditing(null);
                resetFormFields();
              }}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Teacher Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Nikhil Sharma"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>

            {!editing && (
              <>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-[#334155]">
                      Fixed Teacher ID
                    </label>
                    <button
                      type="button"
                      onClick={async () => {
                        const nextId = await previewNextAutoTeacherId();
                        setCustomTeacherId(nextId);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Auto ID
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={30}
                    value={customTeacherId}
                    onChange={(e) => setCustomTeacherId(e.target.value.toUpperCase())}
                    placeholder="e.g. NIKHIL01 or leave blank"
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm font-mono uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-[#334155]">
                      Teacher Password
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setCustomPassword(generateReadablePassword(8));
                        setShowPassword(true);
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1E3A8A] hover:underline cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      Generate
                    </button>
                  </div>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      minLength={6}
                      maxLength={40}
                      value={customPassword}
                      onChange={(e) => setCustomPassword(e.target.value)}
                      placeholder="Min 6 chars (or leave blank)"
                      className="w-full pl-3 pr-9 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Phone (optional)</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +91 9876543210"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>
          </div>

          {!editing && (
            <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={mustChangePassword}
                onChange={(e) => setMustChangePassword(e.target.checked)}
              />
              Ask teacher to change password on first login
            </label>
          )}

          <div>
            <p className="text-xs font-semibold text-[#334155] mb-2">Assigned Subjects</p>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS_LIST.map((subj) => {
                const active = selectedSubjects.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => setSelectedSubjects((prev) => toggleItem(prev, subj))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#0D1B2A] text-white border-[#0D1B2A]'
                        : 'bg-[#FAF8F5] text-[#334155] border-[#D8D2C5]'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#334155] mb-2">Assigned Classes</p>
            <div className="flex flex-wrap gap-2">
              {CLASS_LEVELS.map((cls) => {
                const active = selectedClasses.includes(cls);
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedClasses((prev) => toggleItem(prev, cls))}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer ${
                      active
                        ? 'bg-[#0D1B2A] text-white border-[#0D1B2A]'
                        : 'bg-[#FAF8F5] text-[#334155] border-[#D8D2C5]'
                    }`}
                  >
                    Class {cls}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#334155] mb-2">Assigned Batches</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {Array.from(new Set([...availableBatches, ...selectedBatches])).map((b) => {
                const active = selectedBatches.includes(b);
                return (
                  <label
                    key={b}
                    className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium cursor-pointer ${
                      active
                        ? 'bg-[#0D1B2A]/5 border-[#0D1B2A] text-[#0D1B2A]'
                        : 'bg-[#FAF8F5] border-[#E5E1D8] text-[#334155]'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={active}
                      onChange={() => setSelectedBatches((prev) => toggleItem(prev, b))}
                    />
                    <span>{b}</span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? 'Saving...'
                : editing
                ? 'Update Teacher Assignments'
                : 'Create Teacher Account'}
            </button>
          </div>
        </form>
      )}

      <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
              <tr>
                <th className="py-3 px-4">Teacher ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Subjects & Classes</th>
                <th className="py-3 px-4">Assigned Batches</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {teachers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    No teachers added yet. Click “Add Teacher” to issue credentials.
                  </td>
                </tr>
              ) : (
                teachers.map((t) => (
                  <tr key={t.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="py-3 px-4 font-mono font-bold text-[#1E3A8A] whitespace-nowrap">
                      {t.teacherId}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{t.name}</td>
                    <td className="py-3 px-4 text-xs text-[#334155]">
                      <div className="font-semibold">{t.assignedSubjects.join(', ')}</div>
                      <div className="text-[#64748B]">
                        Classes {t.assignedClasses.join(', ')}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569] max-w-xs">
                      {t.assignedBatches.join(' · ')}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {t.blocked ? (
                        <span className="text-rose-700">Blocked</span>
                      ) : (
                        <span className="text-[#059669]">Active</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          title="Edit teacher"
                          className="p-1.5 rounded-lg text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title={t.blocked ? 'Unblock teacher' : 'Block teacher'}
                          disabled={busyId === t.id}
                          onClick={async () => {
                            setErrorMsg('');
                            setBusyId(t.id);
                            try {
                              await toggleTeacherBlocked(t);
                              await onRefresh();
                            } catch (err) {
                              setErrorMsg(
                                formatFriendlyError(err, 'Unable to update teacher status.')
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className={`p-1.5 rounded-lg disabled:opacity-50 cursor-pointer ${
                            t.blocked
                              ? 'text-[#059669] hover:bg-emerald-50'
                              : 'text-[#EA580C] hover:bg-orange-50'
                          }`}
                        >
                          {t.blocked ? (
                            <CheckCircle className="w-4 h-4" />
                          ) : (
                            <Ban className="w-4 h-4" />
                          )}
                        </button>
                        {confirmDeleteId === t.id ? (
                          <div className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              disabled={busyId === t.id}
                              onClick={async () => {
                                setErrorMsg('');
                                setBusyId(t.id);
                                try {
                                  await deleteTeacherRecord(t);
                                  setConfirmDeleteId(null);
                                  await onRefresh();
                                } catch (err) {
                                  setErrorMsg(
                                    formatFriendlyError(err, 'Unable to delete teacher.')
                                  );
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg border border-[#D8D2C5] text-[11px] font-semibold text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            title="Delete teacher"
                            onClick={() => setConfirmDeleteId(t.id)}
                            className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {createdCreds && (
        <CredentialPopup
          title="Teacher Account Created"
          roleLabel="Teacher"
          name={createdCreds.name}
          loginId={createdCreds.teacherId}
          password={createdCreds.password}
          phone={createdCreds.phone}
          extraDetail={createdCreds.extra}
          mustChangePassword={createdCreds.mustChangePassword}
          onClose={() => setCreatedCreds(null)}
        />
      )}
    </div>
  );
};
