import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle,
  Download,
  Edit3,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CLASS_LEVELS,
  getBatchNamesForClass,
  type CatalogBatchView,
} from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  createStudentAccount,
  deleteStudentRecord,
  forcePasswordChangeForUser,
  previewNextAutoStudentId,
  toggleStudentBlocked,
  updateStudentDetails,
} from '../../services/portalService';
import type { ClassLevel, StudentWithContact } from '../../types/portal';
import {
  downloadBulkTemplateExcel,
  exportBulkCredentialsExcel,
  exportStudentsExcel,
  generateReadablePassword,
  isValidFixedId,
  normalizeFixedId,
  parseBulkStudentFile,
} from '../../utils/idAndExcel';
import { CredentialPopup } from '../portal/CredentialPopup';
import { ErrorAlertBox } from '../portal/ErrorAlertBox';

interface AdminStudentsTabProps {
  students: StudentWithContact[];
  catalogBatches?: CatalogBatchView[];
  onRefresh: () => Promise<void>;
}

export const AdminStudentsTab: React.FC<AdminStudentsTabProps> = ({
  students,
  catalogBatches,
  onRefresh,
}) => {
  const [search, setSearch] = useState('');
  const [filterClass, setFilterClass] = useState<'ALL' | ClassLevel>('ALL');

  // Create form
  const [showAddForm, setShowAddForm] = useState(false);
  const [name, setName] = useState('');
  const [customStudentId, setCustomStudentId] = useState('');
  const [autoIdFilled, setAutoIdFilled] = useState(false);
  const [customPassword, setCustomPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [mustChangePassword, setMustChangePassword] = useState(false);
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [classLevel, setClassLevel] = useState<ClassLevel>('10');
  const [batch, setBatch] = useState(() => getBatchNamesForClass('10', catalogBatches)[0] || '');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // One-time credential popup
  const [createdCreds, setCreatedCreds] = useState<{
    name: string;
    studentId: string;
    password: string;
    phone: string;
    extra: string;
    mustChangePassword: boolean;
  } | null>(null);

  // Edit modal
  const [editing, setEditing] = useState<StudentWithContact | null>(null);
  const [editName, setEditName] = useState('');
  const [editParent, setEditParent] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editClass, setEditClass] = useState<ClassLevel>('10');
  const [editBatch, setEditBatch] = useState('');
  const [editBlocked, setEditBlocked] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  // Bulk import & delete confirmation
  const [bulkStatus, setBulkStatus] = useState('');
  const [bulkImporting, setBulkImporting] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return students.filter((s) => {
      const matchesClass = filterClass === 'ALL' || s.classLevel === filterClass;
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.studentId.toLowerCase().includes(q) ||
        s.batch.toLowerCase().includes(q) ||
        (s.parentName || '').toLowerCase().includes(q);
      return matchesClass && matchesSearch;
    });
  }, [students, filterClass, search]);

  const createClassBatches = useMemo(
    () => getBatchNamesForClass(classLevel, catalogBatches),
    [classLevel, catalogBatches]
  );

  const resolvedCreateBatch = createClassBatches.includes(batch)
    ? batch
    : createClassBatches[0] || '';

  const selectedCreateBatchInfo = useMemo(
    () =>
      catalogBatches?.find(
        (b) => b.classLevel === classLevel && b.title === resolvedCreateBatch
      ),
    [catalogBatches, classLevel, resolvedCreateBatch]
  );

  const editClassBatches = useMemo(() => {
    const list = getBatchNamesForClass(editClass, catalogBatches);
    if (editBatch && !list.includes(editBatch)) return [editBatch, ...list];
    return list;
  }, [editClass, editBatch, catalogBatches]);

  const handleClassChange = (cls: ClassLevel) => {
    setClassLevel(cls);
    setBatch(getBatchNamesForClass(cls, catalogBatches)[0] || '');
    if (autoIdFilled) {
      void previewNextAutoStudentId(cls).then((nextId) => setCustomStudentId(nextId));
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const normalizedId = customStudentId.trim() ? normalizeFixedId(customStudentId) : '';
    if (normalizedId && !isValidFixedId(normalizedId)) {
      setErrorMsg(
        'Fixed Student ID must be 3–30 characters using only letters, numbers, hyphens (-), or underscores (_).'
      );
      return;
    }

    const trimmedPass = customPassword.trim();
    if (trimmedPass && trimmedPass.length < 6) {
      setErrorMsg('Student password must be at least 6 characters long.');
      return;
    }

    const trimmedPhone = phone.trim();
    if (trimmedPhone.length > 0 && (trimmedPhone.length < 7 || trimmedPhone.length > 20)) {
      setErrorMsg('Parent phone number must be 7–20 characters or left blank.');
      return;
    }

    setCreating(true);
    try {
      const res = await createStudentAccount({
        name,
        parentName,
        phone: trimmedPhone,
        classLevel,
        batch: resolvedCreateBatch,
        customStudentId: normalizedId || undefined,
        customPassword: trimmedPass || undefined,
        mustChangePassword,
      });
      setCreatedCreds({
        name,
        studentId: res.studentId,
        password: res.password,
        phone: trimmedPhone,
        extra: `Class ${classLevel} · ${resolvedCreateBatch}`,
        mustChangePassword,
      });
      setName('');
      setCustomStudentId('');
      setAutoIdFilled(false);
      setCustomPassword('');
      setMustChangePassword(false);
      setParentName('');
      setPhone('');
      setShowAddForm(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to create student account.'));
    } finally {
      setCreating(false);
    }
  };

  const openEdit = (s: StudentWithContact) => {
    setErrorMsg('');
    setBulkStatus('');
    setConfirmDeleteId(null);
    setEditing(s);
    setEditName(s.name);
    setEditParent(s.parentName || '');
    setEditPhone(s.phone || '');
    setEditClass(s.classLevel);
    setEditBatch(s.batch);
    setEditBlocked(s.blocked);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setErrorMsg('');
    const trimmedPhone = (editPhone || '').trim();
    if (trimmedPhone.length > 0 && (trimmedPhone.length < 7 || trimmedPhone.length > 20)) {
      setErrorMsg('Parent phone number must be 7–20 characters or left blank.');
      return;
    }
    setSavingEdit(true);
    try {
      await updateStudentDetails(editing, {
        name: editName,
        classLevel: editClass,
        batch: editBatch,
        parentName: editParent.trim(),
        phone: trimmedPhone,
        blocked: editBlocked,
      });
      setEditing(null);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to update student details.'));
    } finally {
      setSavingEdit(false);
    }
  };

  const handleBulkFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBulkStatus('');
    setErrorMsg('');
    setBulkImporting(true);
    try {
      const rows = await parseBulkStudentFile(file, catalogBatches);
      const createdList: {
        studentId: string;
        name: string;
        classLevel: string;
        batch: string;
        password: string;
      }[] = [];
      for (const row of rows) {
        const res = await createStudentAccount(row);
        createdList.push({
          studentId: res.studentId,
          name: row.name,
          classLevel: row.classLevel,
          batch: row.batch,
          password: res.password,
        });
      }
      await exportBulkCredentialsExcel(createdList);
      setBulkStatus(
        `Created ${createdList.length} student accounts and downloaded their credentials Excel sheet.`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Bulk import failed.'));
    } finally {
      setBulkImporting(false);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">Student Management</h2>
          <p className="text-sm text-[#475569]">
            Assign your own Fixed Student ID & Password (or auto-generate). Students log in directly with ID & Password — no Gmail or phone required.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={async () => {
              setErrorMsg('');
              try {
                await downloadBulkTemplateExcel();
              } catch (err) {
                setErrorMsg(formatFriendlyError(err, 'Unable to download Excel template.'));
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D2C5] bg-white text-xs font-semibold text-[#334155] hover:bg-[#FAF8F5] cursor-pointer"
          >
            <FileSpreadsheet className="w-4 h-4 text-[#059669]" />
            Template (.xlsx)
          </button>

          <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D2C5] bg-white text-xs font-semibold text-[#334155] hover:bg-[#FAF8F5] cursor-pointer">
            <Upload className="w-4 h-4 text-[#1E3A8A]" />
            {bulkImporting ? 'Importing...' : 'Bulk Upload (.xlsx/.csv)'}
            <input
              type="file"
              accept=".xlsx,.xls,.csv"
              disabled={bulkImporting}
              onChange={(e) => void handleBulkFileUpload(e)}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={async () => {
              setErrorMsg('');
              try {
                await exportStudentsExcel(filtered);
              } catch (err) {
                setErrorMsg(formatFriendlyError(err, 'Unable to export student list.'));
              }
            }}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D8D2C5] bg-white text-xs font-semibold text-[#334155] hover:bg-[#FAF8F5] disabled:opacity-50 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#1E3A8A]" />
            Export ID List (.xlsx)
          </button>

          <button
            type="button"
            onClick={() => {
              setErrorMsg('');
              setBulkStatus('');
              setConfirmDeleteId(null);
              setShowAddForm((v) => !v);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        </div>
      </div>

      {bulkStatus && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 font-medium">
          {bulkStatus}
        </div>
      )}

      {errorMsg && <ErrorAlertBox message={errorMsg} />}

      {/* Add Student Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreate}
          className="bg-white border border-[#D8D2C5] rounded-2xl p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
        >
          <div className="sm:col-span-2 lg:col-span-3 flex items-center justify-between pb-2 border-b border-[#EFECE6]">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                Create Fixed Student ID & Password
              </h3>
              <p className="text-xs text-[#64748B]">
                Type a custom ID and password for your student, or leave blank to auto-generate.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Cancel
            </button>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Student Name *
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Aarav Verma"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#334155]">
                Fixed Student ID
              </label>
              <button
                type="button"
                onClick={async () => {
                  const nextId = await previewNextAutoStudentId(classLevel);
                  setCustomStudentId(nextId);
                  setAutoIdFilled(true);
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
              value={customStudentId}
              onChange={(e) => {
                setAutoIdFilled(false);
                setCustomStudentId(e.target.value.toUpperCase());
              }}
              placeholder={`e.g. AARAV10 or leave blank`}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm font-mono uppercase focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block text-xs font-semibold text-[#334155]">
                Student Password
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
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">Class *</label>
            <select
              value={classLevel}
              onChange={(e) => handleClassChange(e.target.value as ClassLevel)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {CLASS_LEVELS.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#334155] mb-1">Assigned Batch *</label>
            <select
              value={resolvedCreateBatch}
              onChange={(e) => setBatch(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            >
              {createClassBatches.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
            {selectedCreateBatchInfo && (
              <p className="text-[11px] text-[#64748B] mt-1 tabular-nums">
                Allotted Fee: <strong className="text-[#0F172A]">{selectedCreateBatchInfo.monthlyFee}</strong> · {selectedCreateBatchInfo.annualFee}
              </p>
            )}
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Parent Name (Optional)
            </label>
            <input
              type="text"
              maxLength={100}
              value={parentName}
              onChange={(e) => setParentName(e.target.value)}
              placeholder="Optional"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#334155] mb-1">
              Parent Phone (Optional)
            </label>
            <input
              type="tel"
              maxLength={20}
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="Optional (for WhatsApp share)"
              className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
            />
          </div>
          <div className="flex items-end pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={mustChangePassword}
                onChange={(e) => setMustChangePassword(e.target.checked)}
              />
              Ask student to change password on first login
            </label>
          </div>
          <div className="sm:col-span-2 lg:col-span-3 flex justify-end pt-2">
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer"
            >
              {creating ? 'Creating Student Account...' : 'Create Student Account'}
            </button>
          </div>
        </form>
      )}

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by Student ID, name, batch, or parent..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E1D8] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>
        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value as 'ALL' | ClassLevel)}
          className="px-4 py-2.5 rounded-xl bg-white border border-[#E5E1D8] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
        >
          <option value="ALL">All Classes (6–10)</option>
          {CLASS_LEVELS.map((c) => (
            <option key={c} value={c}>
              Class {c}
            </option>
          ))}
        </select>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-[#FAF8F5] border-b border-[#E5E1D8] text-xs font-semibold text-[#475569]">
              <tr>
                <th className="py-3 px-4">Student ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Class & Batch</th>
                <th className="py-3 px-4">Parent & Phone</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFECE6]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 text-center text-[#64748B]">
                    No students match your filter. Click “Add Student” or upload an Excel file.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-[#FAF8F5]/70">
                    <td className="py-3 px-4 font-mono font-bold text-[#1E3A8A] whitespace-nowrap">
                      {s.studentId}
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#0F172A]">{s.name}</td>
                    <td className="py-3 px-4 text-[#334155]">
                      <span className="font-medium">Class {s.classLevel}</span>
                      <span className="text-[#94A3B8] mx-1.5">·</span>
                      <span className="text-xs text-[#475569]">{s.batch}</span>
                    </td>
                    <td className="py-3 px-4 text-xs text-[#475569]">
                      <div>{s.parentName || '-'}</div>
                      <div className="font-mono text-[#64748B]">{s.phone || '-'}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold">
                      {s.blocked ? (
                        <span className="text-rose-700">Blocked</span>
                      ) : (
                        <span className="text-[#059669]">Active</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          title="Edit student"
                          onClick={() => openEdit(s)}
                          className="p-1.5 rounded-lg text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="Force password change on next login"
                          disabled={busyId === s.id}
                          onClick={async () => {
                            setErrorMsg('');
                            setBusyId(s.id);
                            try {
                              await forcePasswordChangeForUser(s.uid);
                              setBulkStatus(
                                `Forced password change enabled for ${s.studentId} on next login.`
                              );
                            } catch (err) {
                              setErrorMsg(
                                formatFriendlyError(err, 'Unable to update password reset flag.')
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="p-1.5 rounded-lg text-amber-600 hover:bg-amber-50 disabled:opacity-50 cursor-pointer"
                        >
                          <KeyRound className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title={s.blocked ? 'Unblock student' : 'Block student'}
                          disabled={busyId === s.id}
                          onClick={async () => {
                            setErrorMsg('');
                            setBusyId(s.id);
                            try {
                              await toggleStudentBlocked(s);
                              await onRefresh();
                            } catch (err) {
                              setErrorMsg(
                                formatFriendlyError(err, 'Unable to update student status.')
                              );
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className={`p-1.5 rounded-lg disabled:opacity-50 cursor-pointer ${
                            s.blocked
                              ? 'text-[#059669] hover:bg-emerald-50'
                              : 'text-[#EA580C] hover:bg-orange-50'
                          }`}
                        >
                          {s.blocked ? (
                            <CheckCircle className="w-4 h-4" />
                          ) : (
                            <Ban className="w-4 h-4" />
                          )}
                        </button>
                        {confirmDeleteId === s.id ? (
                          <div className="inline-flex items-center gap-1 ml-1">
                            <button
                              type="button"
                              disabled={busyId === s.id}
                              onClick={async () => {
                                setErrorMsg('');
                                setBusyId(s.id);
                                try {
                                  await deleteStudentRecord(s);
                                  setConfirmDeleteId(null);
                                  await onRefresh();
                                } catch (err) {
                                  setErrorMsg(
                                    formatFriendlyError(err, 'Unable to delete student.')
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
                            title="Delete student"
                            onClick={() => setConfirmDeleteId(s.id)}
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

      {/* Edit Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0D1B2A]/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveEdit}
            className="max-w-md w-full bg-white rounded-2xl border border-[#E5E1D8] p-6 space-y-4 shadow-xl"
          >
            <h3 className="font-display text-lg font-bold text-[#0F172A]">
              Edit {editing.studentId}
            </h3>
            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Student Name</label>
              <input
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
                <select
                  value={editClass}
                  onChange={(e) => {
                    const cls = e.target.value as ClassLevel;
                    setEditClass(cls);
                    setEditBatch(getBatchNamesForClass(cls, catalogBatches)[0] || '');
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                >
                  {CLASS_LEVELS.map((c) => (
                    <option key={c} value={c}>
                      Class {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Batch</label>
                <select
                  value={editBatch}
                  onChange={(e) => setEditBatch(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                >
                  {editClassBatches.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Parent Name (Optional)
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editParent}
                  onChange={(e) => setEditParent(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Phone (Optional)
                </label>
                <input
                  type="tel"
                  maxLength={20}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-sm text-[#334155]">
              <input
                type="checkbox"
                checked={editBlocked}
                onChange={(e) => setEditBlocked(e.target.checked)}
              />
              Block portal access for this student
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl border border-[#D8D2C5] text-sm font-medium cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="px-4 py-2 rounded-xl bg-[#0D1B2A] text-white text-sm font-semibold hover:bg-[#1E3A8A] cursor-pointer"
              >
                {savingEdit ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {createdCreds && (
        <CredentialPopup
          title="Student Account Created"
          roleLabel="Student"
          name={createdCreds.name}
          loginId={createdCreds.studentId}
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
