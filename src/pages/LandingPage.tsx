import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  GraduationCap,
  HelpCircle,
  Layers,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  CLASS_LEVELS,
  getBatchesForClass,
  getBatchNamesForClass,
  INSTITUTE_CONFIG,
  mergeCatalogBatches,
} from '../config/instituteConfig';
import { useAuth } from '../context/AuthContext';
import { formatFriendlyError } from '../lib/firestoreError';
import {
  fetchBatchesPublic,
  fetchSiteHeroSettings,
  fetchTopperCelebrations,
  submitDemoRequest,
} from '../services/portalService';
import type {
  ClassLevel,
  ManagedBatch,
  SiteHeroSettings,
  TopperCelebration,
} from '../types/portal';
import { getPortalHomePath } from '../components/ProtectedRoute';

const DEFAULT_TOPPER_GALLERY: TopperCelebration[] = [
  {
    id: 'default-1',
    studentName: 'Annual Rankers Celebration',
    classLabel: 'Class 9 & 10 Toppers',
    achievement: '98%+ Test Series Achievers',
    caption: 'Trophy and merit certificate celebration for top weekly test scorers.',
    photoUrl: '/src/assets/images/topper_celebration_trophy_1797359444940.jpg',
  },
  {
    id: 'default-2',
    studentName: 'Anjali Sharma',
    classLabel: 'Class 10 Batch',
    achievement: '98.8% · Class Topper',
    caption: 'Medal and academic excellence award ceremony in class.',
    photoUrl: '/src/assets/images/topper_celebration_award_1797359445742.jpg',
  },
  {
    id: 'default-3',
    studentName: 'Aarohi Verma',
    classLabel: 'Class 10 Board Batch',
    achievement: '100/100 in Maths & Science',
    caption: 'Consistent 95%+ scorer across Sunday online tests and DPPs.',
    photoUrl: '/src/assets/images/topper_student_girl_1796977944273.jpg',
  },
  {
    id: 'default-4',
    studentName: 'Devansh Mehta',
    classLabel: 'Class 9–10 Foundation',
    achievement: '98.2% · Rank 1 in Batch',
    caption: 'Completed every DPP and daily doubt challenge on time.',
    photoUrl: '/src/assets/images/topper_student_boy_1796977946319.jpg',
  },
];

const CORE_PORTAL_FEATURES = [
  {
    index: '01',
    title: 'Online MCQ Tests & Instant Results',
    description:
      'Timed class-wise online assessments with automatic marking, score accuracy breakdown, and full answer-key review right after submission.',
    icon: ClipboardCheck,
    span: 'lg:col-span-7',
  },
  {
    index: '02',
    title: 'Daily Practice Problems (DPP)',
    description:
      'Subject-wise practice sheets and structured question sets posted daily for Classes 6 to 10 with worksheet downloads.',
    icon: Layers,
    span: 'lg:col-span-5',
  },
  {
    index: '03',
    title: 'Direct Question & Problem Solving',
    description:
      'Students post tricky questions from Maths or Science and batch teachers reply with clear step-by-step written solutions.',
    icon: HelpCircle,
    span: 'lg:col-span-5',
  },
  {
    index: '04',
    title: 'Daily Batch Attendance & Monthly Calendar',
    description:
      'Teachers mark cohort attendance in seconds, export Excel sheets, and students track their monthly presence calendar anytime.',
    icon: CalendarCheck,
    span: 'lg:col-span-7',
  },
];

export const LandingPage: React.FC = () => {
  const { userProfile } = useAuth();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [topperPhotos, setTopperPhotos] = useState<TopperCelebration[]>([]);
  const [managedBatches, setManagedBatches] = useState<ManagedBatch[]>([]);
  const [heroSettings, setHeroSettings] = useState<SiteHeroSettings | null>(null);
  const [selectedCourseClass, setSelectedCourseClass] = useState<ClassLevel>('10');

  // Registration / inquiry form state
  const [studentName, setStudentName] = useState('');
  const [parentName, setParentName] = useState('');
  const [phone, setPhone] = useState('');
  const [demoClass, setDemoClass] = useState<ClassLevel>('10');
  const [preferredBatch, setPreferredBatch] = useState(getBatchesForClass('10')[0]);
  const [city, setCity] = useState('');
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoSuccess, setDemoSuccess] = useState(false);
  const [demoError, setDemoError] = useState('');

  useEffect(() => {
    fetchTopperCelebrations()
      .then((list) => {
        if (list.length > 0) setTopperPhotos(list);
      })
      .catch(() => undefined);

    fetchBatchesPublic()
      .then((list) => {
        if (list.length > 0) setManagedBatches(list);
      })
      .catch(() => undefined);

    fetchSiteHeroSettings()
      .then((setting) => {
        if (setting) setHeroSettings(setting);
      })
      .catch(() => undefined);
  }, []);

  const heroPhotoUrl = heroSettings?.photoUrl || INSTITUTE_CONFIG.heroImage;
  const heroCaption = heroSettings?.caption ?? INSTITUTE_CONFIG.tagline;
  const heroBadge = heroSettings?.badgeText ?? 'CLASS 6–10';

  useEffect(() => {
    setHeroImgFailed(false);
  }, [heroPhotoUrl]);

  const displayedToppers = topperPhotos.length > 0 ? topperPhotos : DEFAULT_TOPPER_GALLERY;

  const catalogBatches = useMemo(
    () => mergeCatalogBatches(managedBatches),
    [managedBatches]
  );

  const classBatches = useMemo(
    () => catalogBatches.filter((b) => b.classLevel === selectedCourseClass),
    [catalogBatches, selectedCourseClass]
  );

  const demoClassBatches = useMemo(
    () => getBatchNamesForClass(demoClass, catalogBatches),
    [demoClass, catalogBatches]
  );

  const resolvedPreferredBatch = demoClassBatches.includes(preferredBatch)
    ? preferredBatch
    : demoClassBatches[0] || '';

  const selectedDemoBatchInfo = useMemo(
    () =>
      catalogBatches.find(
        (b) => b.classLevel === demoClass && b.title === resolvedPreferredBatch
      ),
    [catalogBatches, demoClass, resolvedPreferredBatch]
  );

  const handleDemoClassChange = (cls: ClassLevel) => {
    setDemoClass(cls);
    const batches = getBatchNamesForClass(cls, catalogBatches);
    setPreferredBatch(batches[0] || '');
  };

  const handleSelectBatchForInquiry = (cls: ClassLevel, batchTitle: string) => {
    setDemoClass(cls);
    setPreferredBatch(batchTitle);
    const el = document.getElementById('demo');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleDemoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDemoError('');
    const digits = phone.replace(/\D/g, '');
    if (digits.length < 10) {
      setDemoError('Please enter a valid 10-digit mobile or WhatsApp number.');
      return;
    }
    setDemoSubmitting(true);
    try {
      await submitDemoRequest({
        studentName,
        parentName,
        phone,
        classLevel: demoClass,
        preferredBatch: resolvedPreferredBatch,
        city,
      });
      setDemoSuccess(true);
      setStudentName('');
      setParentName('');
      setPhone('');
      setCity('');
    } catch (err) {
      setDemoError(
        formatFriendlyError(
          err,
          'Unable to submit request right now. Please try WhatsApp.'
        )
      );
    } finally {
      setDemoSubmitting(false);
    }
  };

  const whatsappUrl = INSTITUTE_CONFIG.whatsappChannelUrl;

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0F172A]">
      {/* ── Top Bar (3-zone architectural header) ─────────────────────── */}
      <header className="sticky top-0 z-40 bg-[#FAF8F5]/95 backdrop-blur-md border-b border-[#E5E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 group"
          >
            <img
              src={INSTITUTE_CONFIG.logoUrl}
              alt={`${INSTITUTE_CONFIG.name} logo`}
              className="w-10 h-10 rounded-full object-cover border border-[#E5E1D8] bg-white shrink-0"
            />
            <span className="font-display text-lg font-extrabold tracking-tight text-[#0D1B2A]">
              {INSTITUTE_CONFIG.name}
            </span>
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569]">
            <a href="#features" className="hover:text-[#0D1B2A] transition-colors whitespace-nowrap shrink-0">
              Portal Workflow
            </a>
            <a href="#batches" className="hover:text-[#0D1B2A] transition-colors whitespace-nowrap shrink-0">
              Class 6–10 Batches
            </a>
            <a href="#toppers" className="hover:text-[#0D1B2A] transition-colors whitespace-nowrap shrink-0">
              Toppers
            </a>
            <a href="#demo" className="hover:text-[#0D1B2A] transition-colors whitespace-nowrap shrink-0">
              Join Batch
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              to={userProfile ? getPortalHomePath(userProfile.role) : '/login'}
              className="px-4 py-2 rounded-lg bg-[#0D1B2A] text-white text-sm font-semibold hover:bg-[#1E3A8A] transition-colors whitespace-nowrap shrink-0"
            >
              {userProfile ? 'Open Portal' : 'Portal Login'}
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="md:hidden p-2 rounded-lg text-[#0D1B2A] hover:bg-[#EFECE6] cursor-pointer"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#E5E1D8] bg-white px-4 py-3 space-y-1">
            {[
              { label: 'Portal Workflow', href: '#features' },
              { label: 'Class 6–10 Batches', href: '#batches' },
              { label: 'Topper Gallery', href: '#toppers' },
              { label: 'Join Batch / Inquiry', href: '#demo' },
              { label: 'Contact & Help Desk', href: '#contact' },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                className="block py-2.5 px-3 rounded-lg text-sm font-medium text-[#334155] hover:bg-[#FAF8F5]"
              >
                {item.label}
              </a>
            ))}
          </div>
        )}
      </header>

      {/* ── Deep Editorial Hero Section ───────────────────────────────── */}
      <section id="top" className="hero-atelier-grid text-white border-b border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-6">
              <p className="text-xs sm:text-sm font-semibold text-[#FBBF24] tracking-wide">
                Class 6 to 10 · Live Academic Portal
              </p>

              <h1
                className="font-display font-extrabold text-white tracking-tight text-balance leading-[1.1]"
                style={{ fontSize: 'clamp(2.2rem, 4vw, 3.45rem)' }}
              >
                Focused Online Coaching for Strong School Foundations
              </h1>

              <p className="text-base sm:text-lg text-[#CBD5E1] leading-relaxed max-w-xl">
                A dedicated study workspace for Class 6 to 10 students. Attempt timed online MCQ
                tests, solve daily practice problems (DPPs), get step-by-step teacher solutions, and
                track daily batch attendance with your Fixed Student ID.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <Link
                  to={userProfile ? getPortalHomePath(userProfile.role) : '/login'}
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#EA580C] text-white text-sm sm:text-base font-bold hover:bg-[#C2410C] transition-colors whitespace-nowrap shrink-0"
                >
                  {userProfile ? 'Open My Portal' : 'Student / Teacher Login'}
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#batches"
                  className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl border border-white/20 bg-white/5 text-white text-sm sm:text-base font-semibold hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  Explore Class 6–10 Batches
                </a>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#94A3B8]">
                <span className="text-[#E2E8F0] font-medium">Direct Fixed ID Login</span>
                <span aria-hidden="true">·</span>
                <span>No Gmail or Phone OTP Needed</span>
                <span aria-hidden="true">·</span>
                <span>Hindi & English Medium Support</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative aspect-[16/11] sm:aspect-[16/10] rounded-2xl overflow-hidden border border-white/15 bg-[#13294B]">
                {!heroImgFailed ? (
                  <>
                    <img
                      src={heroPhotoUrl}
                      alt={
                        heroCaption ||
                        'Future Classes student solving online tests and daily practice problems'
                      }
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#0D1B2A]/85 via-[#0D1B2A]/35 to-transparent pointer-events-none" />
                    {(heroCaption || heroBadge) && (
                      <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-4 text-xs text-[#E2E8F0]">
                        <span className="font-semibold">{heroCaption}</span>
                        {heroBadge && (
                          <span className="font-mono text-[#FBBF24] shrink-0">{heroBadge}</span>
                        )}
                      </div>
                    )}
                  </>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-[#0D1B2A] to-[#1E3A8A] text-white">
                    <GraduationCap className="w-12 h-12 mb-3 text-[#FBBF24]" />
                    <p className="font-display text-xl font-bold">{INSTITUTE_CONFIG.name}</p>
                    <p className="text-sm text-[#CBD5E1] mt-1">
                      Online Tests · DPPs · Problem Solving · Attendance
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Core Portal Features (Asymmetric Bento Grid) ──────────────── */}
      <section id="features" className="py-16 lg:py-22">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#1E3A8A] tracking-wide mb-2">
                Daily Academic Workflow
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F172A] tracking-tight text-balance">
                Everything Students & Teachers Use Every Day
              </h2>
            </div>
            <p className="text-sm text-[#475569] max-w-md">
              Built cleanly around real classroom discipline — practice sets, instant test scoring,
              step-by-step doubts, and verified attendance.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {CORE_PORTAL_FEATURES.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.index}
                  className={`${item.span} bg-white border border-[#E5E1D8] rounded-2xl p-6 sm:p-7 flex flex-col justify-between hover:border-[#C8C1B4] transition-colors`}
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <span className="font-mono text-xs font-semibold text-[#1E3A8A] tabular-nums">
                        {item.index}
                      </span>
                      <div className="w-9 h-9 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8] flex items-center justify-center text-[#EA580C]">
                        <Icon className="w-4 h-4" />
                      </div>
                    </div>
                    <h3 className="font-display text-lg sm:text-xl font-bold text-[#0F172A] mb-2">
                      {item.title}
                    </h3>
                    <p className="text-sm text-[#475569] leading-relaxed">{item.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Class 6 to 10 Batches Selector ───────────────────────────── */}
      <section id="batches" className="py-16 lg:py-20 bg-white border-y border-[#E5E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#EA580C] tracking-wide mb-2">
                Structured Cohorts
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F172A] tracking-tight text-balance">
                Class 6 to 10 Live Batches
              </h2>
            </div>

            <div className="inline-flex flex-wrap gap-1.5 p-1.5 rounded-xl bg-[#FAF8F5] border border-[#E5E1D8]">
              {CLASS_LEVELS.map((cls) => {
                const active = selectedCourseClass === cls;
                return (
                  <button
                    key={cls}
                    type="button"
                    onClick={() => setSelectedCourseClass(cls)}
                    className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#0D1B2A] text-white'
                        : 'text-[#475569] hover:text-[#0F172A] hover:bg-white'
                    }`}
                  >
                    Class {cls}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {classBatches.length === 0 ? (
              <div className="md:col-span-2 bg-[#FAF8F5] border border-[#E5E1D8] rounded-2xl p-8 text-center text-sm text-[#64748B]">
                No batches are currently open for Class {selectedCourseClass}. Please check back soon or submit an inquiry below.
              </div>
            ) : (
              classBatches.map((batch) => (
                <div
                  key={batch.id}
                  className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 text-xs mb-2">
                      <span className="font-semibold text-[#1E3A8A]">{batch.mode}</span>
                      {batch.highlight && (
                        <span className="font-semibold text-[#C2410C]">{batch.highlight}</span>
                      )}
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0F172A]">{batch.title}</h3>
                    <p className="text-sm text-[#475569] mt-1">{batch.subtitle}</p>

                    <div className="mt-4 pt-4 border-t border-[#E5E1D8] space-y-2 text-xs text-[#334155]">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-[#1E3A8A] shrink-0" />
                        <span>{batch.subjects.join(' · ')}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Clock className="w-4 h-4 text-[#EA580C] shrink-0" />
                        <span className="font-mono">{batch.timing}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-[#E5E1D8] flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-display text-lg font-extrabold text-[#0F172A] tabular-nums">
                        {batch.monthlyFee}
                      </span>
                      <span className="text-xs text-[#64748B] ml-2 tabular-nums">
                        or {batch.annualFee}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleSelectBatchForInquiry(batch.classLevel, batch.title)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0D1B2A] text-white text-xs font-semibold hover:bg-[#1E3A8A] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Request Seat
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </section>

      {/* ── Topper Celebration Gallery ───────────────────────────────── */}
      <section id="toppers" className="py-16 lg:py-22">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-xs font-semibold text-[#EA580C] tracking-wide mb-2">
                Celebrating Hard Work & Results
              </p>
              <h2 className="font-display text-2xl sm:text-4xl font-bold text-[#0F172A] tracking-tight text-balance">
                Topper Celebration Gallery
              </h2>
            </div>
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#64748B]">
              <Award className="w-4 h-4 text-[#EA580C]" />
              <span>Updated by Institute Admin</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {displayedToppers.map((topper) => {
              const showFallback = !topper.photoUrl || failedImages[topper.id];
              return (
                <div
                  key={topper.id}
                  className="bg-white border border-[#E5E1D8] rounded-2xl overflow-hidden flex flex-col hover:border-[#C8C1B4] transition-colors"
                >
                  <div className="aspect-[4/3] bg-[#EFECE6] border-b border-[#E5E1D8] overflow-hidden">
                    {!showFallback ? (
                      <img
                        src={topper.photoUrl}
                        alt={`${topper.studentName} – ${topper.achievement}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [topper.id]: true }))
                        }
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-[#0D1B2A] to-[#1E3A8A] flex flex-col items-center justify-center text-white p-6 text-center">
                        <Award className="w-10 h-10 text-[#FBBF24] mb-2" />
                        <span className="font-display text-base font-bold">
                          {topper.studentName}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between">
                    <div>
                      <p className="text-xs font-bold text-[#EA580C]">{topper.achievement}</p>
                      <h3 className="font-display text-lg font-bold text-[#0F172A] mt-1">
                        {topper.studentName}
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">{topper.classLabel}</p>
                      {topper.caption && (
                        <p className="text-xs text-[#475569] mt-2.5 leading-relaxed">
                          {topper.caption}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ── Join Batch / Student Registration Request ────────────────── */}
      <section id="demo" className="py-16 lg:py-20 bg-white border-t border-[#E5E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-5 space-y-5">
              <div>
                <p className="text-xs font-semibold text-[#1E3A8A] tracking-wide mb-2">
                  Class 6 to 10 Admissions
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#0F172A] tracking-tight text-balance">
                  Request Student ID & Batch Joining
                </h2>
              </div>
              <p className="text-[#475569] leading-relaxed text-sm sm:text-base">
                New students can submit their details here. Our Admin creates your official Fixed
                Student ID (such as <span className="font-mono font-semibold text-[#0F172A]">NSFP-10-025</span>)
                and shares your login password on WhatsApp for online tests, DPPs, and doubt solving.
              </p>
              <div className="space-y-3 pt-2 text-sm text-[#334155]">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>Direct access to Online MCQ Tests & Instant Results</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>Daily Practice Problems (DPPs) & Teacher Doubt Replies</span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#059669] shrink-0" />
                  <span>Class-scoped Teachers & Daily Attendance Calendar</span>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="bg-[#FAF8F5] border border-[#E5E1D8] rounded-2xl p-6 sm:p-8">
                {demoSuccess ? (
                  <div className="py-8 text-center">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto mb-4">
                      <CheckCircle2 className="w-6 h-6" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#0F172A]">
                      Request Received
                    </h3>
                    <p className="text-sm text-[#475569] mt-2 max-w-md mx-auto">
                      Thank you! The Admin will contact you shortly and share your Class {demoClass}{' '}
                      Student ID and login details.
                    </p>
                    <button
                      type="button"
                      onClick={() => setDemoSuccess(false)}
                      className="mt-6 px-5 py-2.5 rounded-xl bg-[#0D1B2A] text-white text-sm font-semibold hover:bg-[#1E3A8A] cursor-pointer"
                    >
                      Submit Another Request
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleDemoSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Student Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={studentName}
                        onChange={(e) => setStudentName(e.target.value)}
                        placeholder="e.g. Aarav Sharma"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Parent Name
                      </label>
                      <input
                        type="text"
                        required
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="e.g. Rajesh Sharma"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Mobile / WhatsApp Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="e.g. +91 98765 43210"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Class
                      </label>
                      <select
                        value={demoClass}
                        onChange={(e) => handleDemoClassChange(e.target.value as ClassLevel)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      >
                        {CLASS_LEVELS.map((cls) => (
                          <option key={cls} value={cls}>
                            Class {cls}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        Batch
                      </label>
                      <select
                        value={resolvedPreferredBatch}
                        onChange={(e) => setPreferredBatch(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      >
                        {demoClassBatches.map((b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ))}
                      </select>
                      {selectedDemoBatchInfo && (
                        <p className="text-[11px] text-[#475569] mt-1 tabular-nums">
                          Fee: <strong className="text-[#0F172A]">{selectedDemoBatchInfo.monthlyFee}</strong> · {selectedDemoBatchInfo.annualFee}
                        </p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#334155] mb-1.5">
                        City
                      </label>
                      <input
                        type="text"
                        required
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g. Jaipur"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D8D2C5] text-sm focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]"
                      />
                    </div>

                    {demoError && (
                      <p className="sm:col-span-2 text-xs font-medium text-rose-600">{demoError}</p>
                    )}

                    <div className="sm:col-span-2 pt-2">
                      <button
                        type="submit"
                        disabled={demoSubmitting}
                        className="w-full sm:w-auto px-7 py-3 rounded-xl bg-[#EA580C] text-white text-sm font-bold hover:bg-[#C2410C] transition-colors disabled:opacity-60 cursor-pointer"
                      >
                        {demoSubmitting ? 'Submitting...' : 'Submit Inquiry'}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Contact Section ──────────────────────────────────────────── */}
      <section id="contact" className="py-12 lg:py-16 bg-[#FAF8F5] border-t border-[#E5E1D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
          <div className="space-y-3">
            <h2 className="font-display text-2xl font-bold text-[#0F172A]">
              {INSTITUTE_CONFIG.name} Help Desk
            </h2>
            <div className="flex items-start gap-2.5 text-sm text-[#475569]">
              <MapPin className="w-4 h-4 text-[#1E3A8A] shrink-0 mt-0.5" />
              <span>Location: {INSTITUTE_CONFIG.address}</span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-[#475569]">
              <Phone className="w-4 h-4 text-[#EA580C] shrink-0" />
              <span className="tabular-nums">
                {INSTITUTE_CONFIG.phone}, {INSTITUTE_CONFIG.secondaryPhone}
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-sm text-[#475569]">
              <ShieldCheck className="w-4 h-4 text-[#1E3A8A] shrink-0" />
              <span>
                Already have an ID?{' '}
                <Link to="/login" className="font-semibold text-[#1E3A8A] underline">
                  Sign in to Portal
                </Link>
              </span>
            </div>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#059669] text-white text-sm font-semibold hover:bg-[#047857] transition-colors"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp Desk
            </a>
            <a
              href={INSTITUTE_CONFIG.phoneHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#D8D2C5] bg-white text-[#0F172A] text-sm font-semibold hover:bg-[#EFECE6] transition-colors tabular-nums"
            >
              <Phone className="w-4 h-4" />
              {INSTITUTE_CONFIG.phone}
            </a>
            <a
              href={INSTITUTE_CONFIG.secondaryPhoneHref}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-[#D8D2C5] bg-white text-[#0F172A] text-sm font-semibold hover:bg-[#EFECE6] transition-colors tabular-nums"
            >
              <Phone className="w-4 h-4" />
              {INSTITUTE_CONFIG.secondaryPhone}
            </a>
          </div>
        </div>
      </section>

      {/* ── Quiet Footer ─────────────────────────────────────────────── */}
      <footer className="bg-[#0D1B2A] text-[#CBD5E1] py-8 border-t border-[#1E293B]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <p className="text-[#94A3B8]">
            © {new Date().getFullYear()} {INSTITUTE_CONFIG.name} · Class 6 to 10 Online Tests, DPPs
            & Doubt Portal
          </p>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-white transition-colors">
              Workflow
            </a>
            <a href="#batches" className="hover:text-white transition-colors">
              Batches
            </a>
            <a href="#toppers" className="hover:text-white transition-colors">
              Toppers
            </a>
            <Link to="/login" className="hover:text-white font-semibold text-[#FBBF24] transition-colors">
              Portal Login
            </Link>
          </div>
        </div>
      </footer>

      {/* ── Compact Floating Quick WhatsApp & Call ────────────────────── */}
      <div className="fixed bottom-3 right-3 z-30 flex items-center gap-2">
        <a
          href={INSTITUTE_CONFIG.phoneHref}
          aria-label="Call Future Classes"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0D1B2A] border border-white/15 text-white text-xs font-bold shadow-sm hover:bg-[#1E3A8A] transition-colors"
        >
          <Phone className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">Call Now</span>
        </a>
        <a
          href={whatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="WhatsApp Future Classes"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#059669] text-white text-xs font-bold shadow-sm hover:bg-[#047857] transition-colors"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">WhatsApp</span>
        </a>
      </div>
    </div>
  );
};
