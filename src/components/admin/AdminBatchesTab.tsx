import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Clock,
  Edit3,
  Eye,
  EyeOff,
  IndianRupee,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  CLASS_LEVELS,
  COURSE_BATCHES,
  formatAnnualFeeLabel,
  formatMonthlyFeeLabel,
  mergeCatalogBatches,
  SUBJECTS_LIST,
  type CatalogBatchView,
} from '../../config/instituteConfig';
import { formatFriendlyError } from '../../lib/firestoreError';
import {
  createCourseBatch,
  deleteCourseBatch,
  updateCourseBatch,
} from '../../services/portalService';
import type { BatchMode, ClassLevel, ManagedBatch, UserAccount } from '../../types/portal';
import { ErrorAlertBox } from '../portal/ErrorAlertBox';

interface AdminBatchesTabProps {
  actor: UserAccount;
  firestoreBatches: ManagedBatch[];
  onRefresh: () => Promise<void>;
}

const DEFAULT_BUILTIN_IDS = new Set(COURSE_BATCHES.map((b) => b.id));

export const AdminBatchesTab: React.FC<AdminBatchesTabProps> = ({
  actor,
  firestoreBatches,
  onRefresh,
}) => {
  const [filterClass, setFilterClass] = useState<'ALL' | ClassLevel>('ALL');
  const [search, setSearch] = useState('');

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<CatalogBatchView | null>(null);
  const [classLevel, setClassLevel] = useState<ClassLevel>('10');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [timing, setTiming] = useState('05:30 PM – 07:00 PM (Mon–Sat)');
  const [mode, setMode] = useState<BatchMode>('Live Online + Doubt Lab');
  const [subjects, setSubjects] = useState<string[]>([
    'Mathematics',
    'Science',
    'English',
    'Social Studies',
  ]);
  const [monthlyFee, setMonthlyFee] = useState<string>('1299');
  const [annualFee, setAnnualFee] = useState<string>('12999');
  const [highlight, setHighlight] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const allCatalogBatches = useMemo(
    () => mergeCatalogBatches(firestoreBatches, { includeInactive: true }),
    [firestoreBatches]
  );

  const filteredBatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCatalogBatches.filter((b) => {
      const matchesClass = filterClass === 'ALL' || b.classLevel === filterClass;
      const matchesSearch =
        !q ||
        b.title.toLowerCase().includes(q) ||
        b.subtitle.toLowerCase().includes(q) ||
        b.subjects.some((s) => s.toLowerCase().includes(q));
      return matchesClass && matchesSearch;
    });
  }, [allCatalogBatches, filterClass, search]);

  const activeCount = useMemo(
    () => allCatalogBatches.filter((b) => b.isActive).length,
    [allCatalogBatches]
  );

  const resetForm = () => {
    setEditingItem(null);
    setClassLevel('10');
    setTitle('');
    setSubtitle('');
    setTiming('05:30 PM – 07:00 PM (Mon–Sat)');
    setMode('Live Online + Doubt Lab');
    setSubjects(['Mathematics', 'Science', 'English', 'Social Studies']);
    setMonthlyFee('1299');
    setAnnualFee('12999');
    setHighlight('');
    setIsActive(true);
    setErrorMsg('');
  };

  const openCreateForm = () => {
    resetForm();
    setStatusMsg('');
    setConfirmDeleteId(null);
    setShowForm(true);
  };

  const openEditForm = (item: CatalogBatchView) => {
    setErrorMsg('');
    setStatusMsg('');
    setConfirmDeleteId(null);
    setEditingItem(item);
    setClassLevel(item.classLevel);
    setTitle(item.title);
    setSubtitle(item.subtitle);
    setTiming(item.timing);
    setMode(item.mode);
    setSubjects(item.subjects.length > 0 ? item.subjects : ['Mathematics']);
    setMonthlyFee(String(item.monthlyFeeAmount));
    setAnnualFee(String(item.annualFeeAmount));
    setHighlight(item.highlight || '');
    setIsActive(item.isActive);
    setShowForm(true);
  };

  const toggleSubject = (subj: string) => {
    setSubjects((prev) =>
      prev.includes(subj) ? prev.filter((s) => s !== subj) : [...prev, subj]
    );
  };

  const parsedMonthly = Math.max(0, Math.round(Number(monthlyFee) || 0));
  const parsedAnnual = Math.max(0, Math.round(Number(annualFee) || 0));
  const annualSavings =
    parsedMonthly > 0 && parsedAnnual > 0 && parsedMonthly * 12 > parsedAnnual
      ? parsedMonthly * 12 - parsedAnnual
      : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setErrorMsg('Please enter a batch title.');
      return;
    }
    if (!timing.trim()) {
      setErrorMsg('Please enter class timing.');
      return;
    }
    if (subjects.length === 0) {
      setErrorMsg('Please select at least one subject for this batch.');
      return;
    }

    const monthlyNum = Number(monthlyFee);
    const annualNum = Number(annualFee);
    if (!Number.isFinite(monthlyNum) || monthlyNum < 0 || monthlyNum > 500000) {
      setErrorMsg('Monthly fee must be between ₹0 and ₹5,00,000.');
      return;
    }
    if (!Number.isFinite(annualNum) || annualNum < 0 || annualNum > 1000000) {
      setErrorMsg('Annual fee must be between ₹0 and ₹10,00,000.');
      return;
    }

    const duplicate = allCatalogBatches.find(
      (b) =>
        b.classLevel === classLevel &&
        b.title.trim().toLowerCase() === cleanTitle.toLowerCase() &&
        b.id !== editingItem?.id
    );
    if (duplicate) {
      setErrorMsg(
        `A batch named "${duplicate.title}" already exists for Class ${classLevel}. Choose a distinct batch name.`
      );
      return;
    }

    setSaving(true);
    try {
      if (editingItem && editingItem.managedBatch) {
        await updateCourseBatch(
          editingItem.managedBatch,
          {
            classLevel,
            title: cleanTitle,
            subtitle,
            subjects,
            timing,
            mode,
            monthlyFee: monthlyNum,
            annualFee: annualNum,
            highlight,
            isActive,
          },
          actor
        );
        setStatusMsg(
          `Updated "${cleanTitle}" (${formatMonthlyFeeLabel(monthlyNum)} · ${formatAnnualFeeLabel(annualNum)}).`
        );
      } else {
        await createCourseBatch({
          id: editingItem ? editingItem.id : undefined,
          classLevel,
          title: cleanTitle,
          subtitle,
          subjects,
          timing,
          mode,
          monthlyFee: monthlyNum,
          annualFee: annualNum,
          highlight,
          isActive,
          actor,
        });
        setStatusMsg(
          editingItem
            ? `Saved custom pricing for "${cleanTitle}" (${formatMonthlyFeeLabel(monthlyNum)}).`
            : `Created new batch "${cleanTitle}" with price allotment (${formatMonthlyFeeLabel(monthlyNum)} · ${formatAnnualFeeLabel(annualNum)}).`
        );
      }

      resetForm();
      setShowForm(false);
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to save batch and price allotment.'));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (item: CatalogBatchView) => {
    setErrorMsg('');
    setStatusMsg('');
    setBusyId(item.id);
    try {
      if (item.managedBatch) {
        await updateCourseBatch(
          item.managedBatch,
          {
            classLevel: item.classLevel,
            title: item.title,
            subtitle: item.subtitle,
            subjects: item.subjects,
            timing: item.timing,
            mode: item.mode,
            monthlyFee: item.monthlyFeeAmount,
            annualFee: item.annualFeeAmount,
            highlight: item.highlight,
            isActive: !item.isActive,
          },
          actor
        );
      } else {
        await createCourseBatch({
          id: item.id,
          classLevel: item.classLevel,
          title: item.title,
          subtitle: item.subtitle,
          subjects: item.subjects,
          timing: item.timing,
          mode: item.mode,
          monthlyFee: item.monthlyFeeAmount,
          annualFee: item.annualFeeAmount,
          highlight: item.highlight,
          isActive: false,
          actor,
        });
      }
      setStatusMsg(
        `${item.title} is now ${item.isActive ? 'paused (hidden from new admissions)' : 'active and visible'}.`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to update batch visibility.'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (item: CatalogBatchView) => {
    if (!item.managedBatch) return;
    setErrorMsg('');
    setStatusMsg('');
    setBusyId(item.id);
    try {
      await deleteCourseBatch(item.managedBatch, actor);
      setConfirmDeleteId(null);
      setStatusMsg(
        DEFAULT_BUILTIN_IDS.has(item.id)
          ? `Reset "${item.title}" back to built-in default fees.`
          : `Deleted custom batch "${item.title}".`
      );
      await onRefresh();
    } catch (err) {
      setErrorMsg(formatFriendlyError(err, 'Unable to delete batch.'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-[#E5E1D8] rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-xl font-bold text-[#0F172A]">
            Batches & Price Allotment
          </h2>
          <p className="text-sm text-[#475569]">
            Create new Class 6–10 batches, allot monthly & annual fees, or customize prices of existing batches. Active batches appear on the homepage and in Student/Teacher assignment dropdowns.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right hidden sm:block">
            <p className="text-[11px] font-semibold text-[#64748B]">Active Batches</p>
            <p className="font-display text-lg font-extrabold text-[#0D1B2A] tabular-nums">
              {activeCount} / {allCatalogBatches.length}
            </p>
          </div>
          <button
            type="button"
            onClick={() => (showForm ? (resetForm(), setShowForm(false)) : openCreateForm())}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-xs font-bold hover:bg-[#1E3A8A] cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {showForm ? 'Close Form' : 'Create New Batch'}
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 font-medium">
          {statusMsg}
        </div>
      )}

      {errorMsg && <ErrorAlertBox message={errorMsg} />}

      {/* Create / Edit Batch & Price Allotment Form */}
      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white border border-[#D8D2C5] rounded-2xl p-6 space-y-5 shadow-[0_1px_2px_rgba(13,27,42,0.03)]"
        >
          <div className="flex items-center justify-between pb-3 border-b border-[#EFECE6]">
            <div>
              <h3 className="font-display text-base font-bold text-[#0F172A]">
                {editingItem
                  ? `Edit Batch & Price Allotment: ${editingItem.title}`
                  : 'Create New Batch with Price Allotment'}
              </h3>
              <p className="text-xs text-[#64748B]">
                Set the class level, schedule timing, subjects, and exact monthly/annual fee in ₹.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                resetForm();
                setShowForm(false);
              }}
              className="text-xs font-semibold text-[#64748B] hover:text-[#0F172A] cursor-pointer"
            >
              Cancel
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Batch Title *
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Class 10 Rankers Evening Batch"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">Class *</label>
              <select
                value={classLevel}
                onChange={(e) => setClassLevel(e.target.value as ClassLevel)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              >
                {CLASS_LEVELS.map((cls) => (
                  <option key={cls} value={cls}>
                    Class {cls}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Teaching Mode *
              </label>
              <select
                value={mode}
                onChange={(e) => setMode(e.target.value as BatchMode)}
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              >
                <option value="Live Online">Live Online</option>
                <option value="Live Online + Doubt Lab">Live Online + Doubt Lab</option>
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Tagline / Subtitle
              </label>
              <input
                type="text"
                maxLength={160}
                value={subtitle}
                onChange={(e) => setSubtitle(e.target.value)}
                placeholder="e.g. Complete NCERT + Weekly Mock Tests & PYQs"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-[#334155] mb-1">
                Schedule Timing *
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={timing}
                onChange={(e) => setTiming(e.target.value)}
                placeholder="e.g. 05:30 PM – 07:00 PM (Mon–Sat)"
                className="w-full px-3 py-2 rounded-xl bg-[#FAF8F5]/60 border border-[#D8D2C5] text-sm font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
              />
            </div>
          </div>

          {/* Price Allotment Block */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <IndianRupee className="w-4 h-4 text-[#EA580C]" />
                <span className="text-xs font-bold text-[#0F172A] uppercase tracking-wide">
                  Fee & Price Allotment
                </span>
              </div>
              <div className="text-xs text-[#475569] tabular-nums">
                Website Preview:{' '}
                <strong className="text-[#0F172A]">
                  {formatMonthlyFeeLabel(parsedMonthly)}
                </strong>{' '}
                · <span>{formatAnnualFeeLabel(parsedAnnual)}</span>
                {annualSavings > 0 && (
                  <span className="ml-2 font-semibold text-[#059669]">
                    (Saves ₹{annualSavings.toLocaleString('en-IN')}/yr)
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Monthly Fee (₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                    ₹
                  </span>
                  <input
                    type="number"
                    required
                    min={0}
                    max={500000}
                    step={1}
                    value={monthlyFee}
                    onChange={(e) => setMonthlyFee(e.target.value)}
                    placeholder="1299"
                    className="w-full pl-7 pr-3 py-2 rounded-xl bg-white border border-[#D8D2C5] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
                <p className="text-[11px] text-[#64748B] mt-1">
                  Enter 0 for a Free / Scholarship batch.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Annual Fee (₹) *
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                    ₹
                  </span>
                  <input
                    type="number"
                    required
                    min={0}
                    max={1000000}
                    step={1}
                    value={annualFee}
                    onChange={(e) => setAnnualFee(e.target.value)}
                    placeholder="12999"
                    className="w-full pl-7 pr-3 py-2 rounded-xl bg-white border border-[#D8D2C5] text-sm font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                  />
                </div>
                <p className="text-[11px] text-[#64748B] mt-1">
                  Full-year discounted package price.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  Highlight Tag (Optional)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={highlight}
                  onChange={(e) => setHighlight(e.target.value)}
                  placeholder="e.g. New Batch · Limited Seats"
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                />
              </div>
            </div>
          </div>

          {/* Subjects */}
          <div>
            <p className="text-xs font-semibold text-[#334155] mb-2">Included Subjects *</p>
            <div className="flex flex-wrap gap-2">
              {SUBJECTS_LIST.map((subj) => {
                const selected = subjects.includes(subj);
                return (
                  <button
                    key={subj}
                    type="button"
                    onClick={() => toggleSubject(subj)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                      selected
                        ? 'bg-[#0D1B2A] text-white border-[#0D1B2A]'
                        : 'bg-[#FAF8F5] text-[#334155] border-[#D8D2C5] hover:bg-white'
                    }`}
                  >
                    {subj}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-[#EFECE6]">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-[#334155] cursor-pointer">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
              />
              Active & visible on homepage admission catalog and portal dropdowns
            </label>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? 'Saving Batch...'
                : editingItem
                ? 'Save Batch & Price Changes'
                : 'Create Batch & Allot Price'}
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search batches by title, subject, or description..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E5E1D8] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
          />
        </div>
        <select
          value={filterClass}
          onChange={(e) => setFilterClass(e.target.value as 'ALL' | ClassLevel)}
          className="px-4 py-2.5 rounded-xl bg-white border border-[#E5E1D8] text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
        >
          <option value="ALL">All Classes (6–10)</option>
          {CLASS_LEVELS.map((cls) => (
            <option key={cls} value={cls}>
              Class {cls}
            </option>
          ))}
        </select>
      </div>

      {/* Batches Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filteredBatches.map((item) => {
          const isBuiltIn = DEFAULT_BUILTIN_IDS.has(item.id);
          const hasFirestoreDoc = Boolean(item.managedBatch);

          return (
            <div
              key={item.id}
              className={`bg-white border rounded-2xl p-6 flex flex-col justify-between gap-4 transition-colors ${
                item.isActive ? 'border-[#E5E1D8]' : 'border-[#D8D2C5] bg-[#FAF8F5]/70 opacity-85'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-3 text-xs mb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#1E3A8A]">Class {item.classLevel}</span>
                    <span className="text-[#94A3B8]">·</span>
                    <span className="font-medium text-[#475569]">{item.mode}</span>
                    {hasFirestoreDoc && (
                      <>
                        <span className="text-[#94A3B8]">·</span>
                        <span className="font-semibold text-[#059669]">
                          {isBuiltIn ? 'Customized Pricing' : 'Custom Batch'}
                        </span>
                      </>
                    )}
                  </div>
                  <span
                    className={`font-bold ${
                      item.isActive ? 'text-[#059669]' : 'text-[#D97706]'
                    }`}
                  >
                    {item.isActive ? 'Active' : 'Paused'}
                  </span>
                </div>

                <h3 className="font-display text-lg font-bold text-[#0F172A]">{item.title}</h3>
                {item.subtitle && (
                  <p className="text-xs sm:text-sm text-[#475569] mt-1">{item.subtitle}</p>
                )}
                {item.highlight && (
                  <p className="text-xs font-semibold text-[#C2410C] mt-1.5">{item.highlight}</p>
                )}

                <div className="mt-4 pt-3 border-t border-[#EFECE6] space-y-1.5 text-xs text-[#334155]">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-3.5 h-3.5 text-[#1E3A8A] shrink-0" />
                    <span>{item.subjects.join(' · ')}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#EA580C] shrink-0" />
                    <span className="font-mono">{item.timing}</span>
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[#EFECE6] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-display text-lg font-extrabold text-[#0F172A] tabular-nums">
                    {item.monthlyFee}
                  </p>
                  <p className="text-xs text-[#64748B] tabular-nums">
                    Annual: {item.annualFee}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditForm(item)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-xs font-semibold text-[#0F172A] hover:bg-[#FAF8F5] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Edit Price
                  </button>

                  <button
                    type="button"
                    disabled={busyId === item.id}
                    title={item.isActive ? 'Pause batch visibility' : 'Activate batch'}
                    onClick={() => void handleToggleActive(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#D8D2C5] bg-white text-xs font-semibold text-[#475569] hover:bg-[#FAF8F5] disabled:opacity-50 cursor-pointer"
                  >
                    {item.isActive ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 text-[#D97706]" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 text-[#059669]" />
                        Activate
                      </>
                    )}
                  </button>

                  {item.managedBatch &&
                    (confirmDeleteId === item.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={() => void handleDelete(item)}
                          className="px-2.5 py-1.5 rounded-lg bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 cursor-pointer"
                        >
                          {isBuiltIn ? 'Reset' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1.5 rounded-lg border border-[#D8D2C5] text-[11px] font-semibold text-[#475569] hover:bg-[#FAF8F5] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        title={
                          isBuiltIn ? 'Reset to built-in default fee' : 'Delete custom batch'
                        }
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ))}
                </div>
              </div>
            </div>
          );
        })}

        {filteredBatches.length === 0 && (
          <div className="md:col-span-2 bg-white border border-[#E5E1D8] rounded-2xl p-10 text-center text-sm text-[#64748B]">
            No batches match this filter. Click “Create New Batch” above to add one with custom pricing.
          </div>
        )}
      </div>
    </div>
  );
};
