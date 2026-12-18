import type { BatchMode, ClassLevel, ManagedBatch } from '../types/portal';

/**
 * ============================================================================
 * NS FUTURE PILLAR — EASY-TO-EDIT INSTITUTE CONFIGURATION
 * Replace phone numbers, fees, faculty details, toppers, or batch names below.
 * ============================================================================
 */
export const INSTITUTE_CONFIG = {
  name: 'Future Classes',
  tagline: 'Strong Foundation for a Bright Future',
  adminEmail: 'sandeepofficialvlog01@gmail.com',
  phone: '+91 74886 08024',
  phoneHref: 'tel:+917488608024',
  secondaryPhone: '+91 72960 00928',
  secondaryPhoneHref: 'tel:+917296000928',
  whatsappNumber: '917488608024', // Country code + number without '+'
  whatsappChannelUrl: 'https://whatsapp.com/channel/0029Vb9RBfF8aKvCebsxoj1w',
  supportEmail: 'admissions@futureclasses.in',
  address: 'Bazaar Samiti, Takiya, Sasaram – 821115',
  mapEmbedUrl:
    'https://www.google.com/maps?q=Bazaar+Samiti+Takiya+Sasaram+821115&output=embed',
  heroImage: '/src/assets/images/hero_online_coaching_1796977943401.jpg',
  logoUrl: '/assets/aistudio/IMG-20261216-WA0003_eb033d2b.jpg',
};

export const CLASS_LEVELS: ClassLevel[] = ['6', '7', '8', '9', '10'];

export const SUBJECTS_LIST = [
  'Mathematics',
  'Science',
  'English',
  'Social Studies',
  'Hindi',
] as const;

export interface CourseBatch {
  id: string;
  classLevel: ClassLevel;
  title: string;
  subtitle: string;
  subjects: string[];
  timing: string;
  mode: 'Live Online' | 'Live Online + Doubt Lab';
  annualFee: string;
  monthlyFee: string;
  highlight?: string;
}

export const COURSE_BATCHES: CourseBatch[] = [
  {
    id: 'c6-alpha',
    classLevel: '6',
    title: 'Class 6 Sankalp Batch',
    subtitle: 'NCERT Concept Building & School Excellence',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'],
    timing: '04:00 PM – 05:30 PM (Mon–Sat)',
    mode: 'Live Online',
    annualFee: '₹7,999 / year',
    monthlyFee: '₹799 / mo',
  },
  {
    id: 'c6-olympiad',
    classLevel: '6',
    title: 'Class 6 Junior Olympiad Track',
    subtitle: 'Logical Reasoning + IMO / NSO Starter',
    subjects: ['Mathematics', 'Science', 'English'],
    timing: '05:45 PM – 07:00 PM (Mon–Fri)',
    mode: 'Live Online + Doubt Lab',
    annualFee: '₹9,499 / year',
    monthlyFee: '₹950 / mo',
  },
  {
    id: 'c7-alpha',
    classLevel: '7',
    title: 'Class 7 Udaan Batch',
    subtitle: 'Strong Fundamentals & Weekly Tests',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'],
    timing: '04:00 PM – 05:45 PM (Mon–Sat)',
    mode: 'Live Online',
    annualFee: '₹8,499 / year',
    monthlyFee: '₹849 / mo',
  },
  {
    id: 'c7-olympiad',
    classLevel: '7',
    title: 'Class 7 Scholars Foundation',
    subtitle: 'School Syllabus + Olympiad Problem Solving',
    subjects: ['Mathematics', 'Science', 'English'],
    timing: '06:00 PM – 07:30 PM (Mon–Fri)',
    mode: 'Live Online + Doubt Lab',
    annualFee: '₹9,999 / year',
    monthlyFee: '₹999 / mo',
  },
  {
    id: 'c8-alpha',
    classLevel: '8',
    title: 'Class 8 Lakshya Batch',
    subtitle: 'Pre-High School Mastery for All Boards',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'],
    timing: '04:15 PM – 06:00 PM (Mon–Sat)',
    mode: 'Live Online',
    annualFee: '₹9,499 / year',
    monthlyFee: '₹949 / mo',
  },
  {
    id: 'c8-foundation',
    classLevel: '8',
    title: 'Class 8 NEEV Foundation Batch',
    subtitle: 'Early Bridge for Class 9–10 & Olympiads',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies'],
    timing: '06:15 PM – 07:45 PM (Mon–Sat)',
    mode: 'Live Online + Doubt Lab',
    annualFee: '₹11,499 / year',
    monthlyFee: '₹1,150 / mo',
  },
  {
    id: 'c9-regular',
    classLevel: '9',
    title: 'Class 9 Arjuna Regular Batch',
    subtitle: 'Complete NCERT + Reference Book Coverage',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'],
    timing: '05:00 PM – 06:45 PM (Mon–Sat)',
    mode: 'Live Online',
    annualFee: '₹11,999 / year',
    monthlyFee: '₹1,199 / mo',
  },
  {
    id: 'c9-10-foundation',
    classLevel: '9',
    title: 'Class 9-10 Foundation (Olympiad/NTSE)',
    subtitle: 'Integrated NTSE, IJSO & Science Olympiad Prep',
    subjects: ['Mathematics', 'Science', 'Social Studies', 'English'],
    timing: '07:00 PM – 08:30 PM (Mon–Sat)',
    mode: 'Live Online + Doubt Lab',
    annualFee: '₹14,999 / year',
    monthlyFee: '₹1,450 / mo',
    highlight: 'Most Popular Foundation',
  },
  {
    id: 'c10-board',
    classLevel: '10',
    title: 'Class 10 Board Exam Batch',
    subtitle: '100% Board Pattern Mastery, PYQs & Mock Series',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies', 'Hindi'],
    timing: '05:00 PM – 07:00 PM (Mon–Sat)',
    mode: 'Live Online + Doubt Lab',
    annualFee: '₹12,999 / year',
    monthlyFee: '₹1,299 / mo',
    highlight: 'Flagship Board Batch',
  },
  {
    id: 'c10-foundation',
    classLevel: '10',
    title: 'Class 9-10 Foundation (Olympiad/NTSE)',
    subtitle: 'Advanced Board + NTSE / Olympiad Ranker Track',
    subjects: ['Mathematics', 'Science', 'English', 'Social Studies'],
    timing: '07:15 PM – 08:45 PM (Mon–Sat)',
    mode: 'Live Online + Doubt Lab',
    annualFee: '₹15,499 / year',
    monthlyFee: '₹1,499 / mo',
  },
];

export const ALL_BATCH_NAMES: string[] = Array.from(
  new Set(COURSE_BATCHES.map((b) => b.title))
);

export function getBatchesForClass(classLevel: ClassLevel): string[] {
  return COURSE_BATCHES.filter((b) => b.classLevel === classLevel).map((b) => b.title);
}

export interface CatalogBatchView extends CourseBatch {
  monthlyFeeAmount: number;
  annualFeeAmount: number;
  isActive: boolean;
  isCustomOverride: boolean;
  managedBatch?: ManagedBatch;
}

export function parseFeeToNumber(feeLabel: string): number {
  const digits = String(feeLabel || '').replace(/[^0-9]/g, '');
  const parsed = Number.parseInt(digits, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatInr(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  if (safe === 0) return 'Free';
  return `₹${safe.toLocaleString('en-IN')}`;
}

export function formatMonthlyFeeLabel(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  if (safe === 0) return 'Free / Scholarship';
  return `${formatInr(safe)} / mo`;
}

export function formatAnnualFeeLabel(amount: number): string {
  const safe = Math.max(0, Math.round(Number(amount) || 0));
  if (safe === 0) return 'Free Annual Plan';
  return `${formatInr(safe)} / year`;
}

export function mergeCatalogBatches(
  firestoreBatches: ManagedBatch[],
  options?: { includeInactive?: boolean }
): CatalogBatchView[] {
  const includeInactive = options?.includeInactive ?? false;
  const byId = new Map<string, ManagedBatch>();
  const byClassTitle = new Map<string, ManagedBatch>();

  for (const fb of firestoreBatches) {
    byId.set(fb.id, fb);
    byClassTitle.set(`${fb.classLevel}::${fb.title.trim().toLowerCase()}`, fb);
  }

  const matchedIds = new Set<string>();

  const mergedDefaults: CatalogBatchView[] = COURSE_BATCHES.map((def) => {
    const override =
      byId.get(def.id) ||
      byClassTitle.get(`${def.classLevel}::${def.title.trim().toLowerCase()}`);

    if (override) {
      matchedIds.add(override.id);
      return {
        id: override.id,
        classLevel: override.classLevel,
        title: override.title,
        subtitle: override.subtitle,
        subjects: override.subjects,
        timing: override.timing,
        mode: override.mode as BatchMode,
        monthlyFee: formatMonthlyFeeLabel(override.monthlyFee),
        annualFee: formatAnnualFeeLabel(override.annualFee),
        highlight: override.highlight || undefined,
        monthlyFeeAmount: override.monthlyFee,
        annualFeeAmount: override.annualFee,
        isActive: override.isActive,
        isCustomOverride: true,
        managedBatch: override,
      };
    }

    const monthlyNum = parseFeeToNumber(def.monthlyFee);
    const annualNum = parseFeeToNumber(def.annualFee);
    return {
      ...def,
      monthlyFeeAmount: monthlyNum,
      annualFeeAmount: annualNum,
      isActive: true,
      isCustomOverride: false,
    };
  });

  const extraCustom: CatalogBatchView[] = firestoreBatches
    .filter((fb) => !matchedIds.has(fb.id))
    .map((fb) => ({
      id: fb.id,
      classLevel: fb.classLevel,
      title: fb.title,
      subtitle: fb.subtitle,
      subjects: fb.subjects,
      timing: fb.timing,
      mode: fb.mode,
      monthlyFee: formatMonthlyFeeLabel(fb.monthlyFee),
      annualFee: formatAnnualFeeLabel(fb.annualFee),
      highlight: fb.highlight || undefined,
      monthlyFeeAmount: fb.monthlyFee,
      annualFeeAmount: fb.annualFee,
      isActive: fb.isActive,
      isCustomOverride: true,
      managedBatch: fb,
    }));

  const combined = [...extraCustom, ...mergedDefaults];
  const filtered = includeInactive ? combined : combined.filter((b) => b.isActive);

  return filtered.sort((a, b) => {
    const classDiff = Number(a.classLevel) - Number(b.classLevel);
    if (classDiff !== 0) return classDiff;
    if (a.isCustomOverride !== b.isCustomOverride) return a.isCustomOverride ? -1 : 1;
    return a.title.localeCompare(b.title);
  });
}

export function getBatchNamesForClass(
  classLevel: ClassLevel,
  catalogBatches?: CatalogBatchView[]
): string[] {
  if (!catalogBatches || catalogBatches.length === 0) {
    return getBatchesForClass(classLevel);
  }
  const activeMatches = catalogBatches
    .filter((b) => b.isActive && b.classLevel === classLevel)
    .map((b) => b.title);
  if (activeMatches.length > 0) return Array.from(new Set(activeMatches));
  return getBatchesForClass(classLevel);
}

export function getAllBatchNames(catalogBatches?: CatalogBatchView[]): string[] {
  if (!catalogBatches || catalogBatches.length === 0) {
    return ALL_BATCH_NAMES;
  }
  const active = Array.from(
    new Set(catalogBatches.filter((b) => b.isActive).map((b) => b.title))
  );
  return active.length > 0 ? active : ALL_BATCH_NAMES;
}

export const STATS_ITEMS = [
  { label: 'Students Mentored', value: 12400, suffix: '+', detail: 'Across Classes 6 to 10' },
  { label: 'Years of Excellence', value: 9, suffix: '+', detail: 'Consistent Board Pedagogy' },
  { label: 'Expert Mentors', value: 45, suffix: '+', detail: 'Full-Time Subject Faculty' },
  { label: '90%+ Board Scorers', value: 98, suffix: '%', detail: '2025 Class 10 Batch' },
];

export const WHY_CHOOSE_US = [
  {
    index: '01',
    title: 'Concept-First Live Teaching',
    description:
      'Every chapter begins from intuitive real-world fundamentals before moving to NCERT and exam-level problem solving.',
  },
  {
    index: '02',
    title: 'Small Interactive Batches',
    description:
      'Capped online cohorts ensure every student gets personal attention, camera check-ins, and live mic participation.',
  },
  {
    index: '03',
    title: 'Daily Live Doubt Solving',
    description:
      'Dedicated 30-minute post-class doubt clinics so no numerical or grammar question is carried into the next week.',
  },
  {
    index: '04',
    title: 'Weekly Proctored Tests',
    description:
      'Sunday objective + subjective assessments with step-by-step marking feedback to eliminate silly exam mistakes.',
  },
  {
    index: '05',
    title: 'Bi-Weekly Parent-Teacher Meetings',
    description:
      'Transparent progress cards, attendance alerts, and 1-on-1 parent reviews so families stay informed every step.',
  },
  {
    index: '06',
    title: 'Structured Notes & Question Banks',
    description:
      'Downloadable handwritten lecture PDFs, formula cheat sheets, and chapter-wise previous year board papers.',
  },
];

export interface FacultyMember {
  id: string;
  name: string;
  subject: string;
  experience: string;
  qualification: string;
  image?: string;
  initials: string;
}

export const FACULTY_MEMBERS: FacultyMember[] = [
  {
    id: 'fac-1',
    name: 'Nikhil Sharma',
    subject: 'Science & Physics (Class 8–10)',
    experience: '10+ Years Teaching',
    qualification: 'M.Sc. Physics, Former Olympiad Mentor',
    image: '/src/assets/images/faculty_physics_science_1796977944193.jpg',
    initials: 'NS',
  },
  {
    id: 'fac-2',
    name: 'Priya Deshmukh',
    subject: 'Mathematics (Class 6–10)',
    experience: '9+ Years Teaching',
    qualification: 'B.Tech NIT, NTSE & IMO Coach',
    image: '/src/assets/images/faculty_mathematics_1796977945222.jpg',
    initials: 'PD',
  },
  {
    id: 'fac-3',
    name: 'Raghavendra Nair',
    subject: 'English & Social Studies',
    experience: '11+ Years Teaching',
    qualification: 'M.A. English Literature, CBSE Evaluator',
    image: '/src/assets/images/faculty_english_humanities_1796977943848.jpg',
    initials: 'RN',
  },
  {
    id: 'fac-4',
    name: 'Ananya Kulkarni',
    subject: 'Chemistry, Biology & Hindi',
    experience: '8+ Years Teaching',
    qualification: 'M.Sc. Life Sciences, Foundation Lead',
    initials: 'AK',
  },
];

export interface TopperCard {
  id: string;
  name: string;
  classLabel: string;
  score: string;
  highlight: string;
  city: string;
  image?: string;
  initials: string;
}

export const TOPPERS_LIST: TopperCard[] = [
  {
    id: 'top-1',
    name: 'Aarohi Verma',
    classLabel: 'Class 10 Board Batch',
    score: '98.8%',
    highlight: '100/100 in Mathematics & Science',
    city: 'Lucknow',
    image: '/src/assets/images/topper_student_girl_1796977944273.jpg',
    initials: 'AV',
  },
  {
    id: 'top-2',
    name: 'Devansh Mehta',
    classLabel: 'Class 10 Foundation Batch',
    score: '98.2%',
    highlight: '99 in Maths · NTSE Stage-1 Qualifier',
    city: 'Jaipur',
    image: '/src/assets/images/topper_student_boy_1796977946319.jpg',
    initials: 'DM',
  },
  {
    id: 'top-3',
    name: 'Ishita Banerjee',
    classLabel: 'Class 9–10 Foundation',
    score: '97.6%',
    highlight: 'School Topper & NSO Gold Medalist',
    city: 'Pune',
    initials: 'IB',
  },
  {
    id: 'top-4',
    name: 'Kabir Malhotra',
    classLabel: 'Class 10 Board Batch',
    score: '97.4%',
    highlight: 'Improved from 74% to 97.4% in 1 Year',
    city: 'Chandigarh',
    initials: 'KM',
  },
];

export interface TestimonialItem {
  id: string;
  author: string;
  role: string;
  city: string;
  quote: string;
  outcome: string;
}

export const TESTIMONIALS: TestimonialItem[] = [
  {
    id: 'test-1',
    author: 'Sunita Verma',
    role: 'Mother of Aarohi Verma (Class 10)',
    city: 'Lucknow',
    quote:
      'Before joining Future Classes, Aarohi hesitated to ask questions in big tuition halls. Here, teachers called on her by name in every live class and reviewed every Sunday test paper with us.',
    outcome: 'Scored 98.8% in Class 10 Boards with 100 in Science',
  },
  {
    id: 'test-2',
    author: 'Devansh Mehta',
    role: 'Class 10 Foundation Student',
    city: 'Jaipur',
    quote:
      'The daily doubt session right after Maths class changed how I approach geometry and trigonometry. Having handwritten notes organized inside the student portal made revision effortless.',
    outcome: 'Qualified Olympiad Stage-1 & scored 98.2% overall',
  },
  {
    id: 'test-3',
    author: 'Rajesh Kulkarni',
    role: 'Father of Tanvi Kulkarni (Class 8)',
    city: 'Nagpur',
    quote:
      'I check Tanvi’s attendance calendar and weekly test progress right after work. The discipline of live online classes without wasting two hours in traffic has given her time for self-study.',
    outcome: 'Attendance at 97% and consistent top-3 rank in school',
  },
];

export const STUDY_MATERIAL_PREVIEW = [
  {
    id: 'sm-1',
    title: 'Class 10 Quadratic Equations – Concept Map & 40 Solved PYQs',
    subject: 'Mathematics',
    classLabel: 'Class 10',
    format: 'PDF · 24 Pages',
    summary: 'Visual discriminant rules, word problem templates, and CBSE 2019–2025 board questions with step marking.',
  },
  {
    id: 'sm-2',
    title: 'Class 9 Motion & Force – Illustrated Formula Handbook',
    subject: 'Science',
    classLabel: 'Class 9',
    format: 'PDF · 18 Pages',
    summary: 'Graphical velocity-time derivations, NCERT exemplar solutions, and free-body diagram drills.',
  },
  {
    id: 'sm-3',
    title: 'Class 6–8 Mensuration & Ratio Builder Workbook',
    subject: 'Mathematics',
    classLabel: 'Class 6–8',
    format: 'PDF · 30 Pages',
    summary: 'Step-by-step practice sets graded from Level 1 school basics to Level 3 Olympiad problems.',
  },
];

export const TEST_SERIES_PREVIEW = [
  {
    id: 'ts-1',
    title: 'Sunday Weekly Concept Check (45 Mins)',
    pattern: '20 MCQs + 5 Short Subjective',
    frequency: 'Every Sunday · 10:00 AM',
    outcome: 'Instant MCQ score + teacher-evaluated step feedback within 48 hours.',
  },
  {
    id: 'ts-2',
    title: 'Monthly Cumulative Unit Test (90 Mins)',
    pattern: 'Full NCERT + Exemplar Pattern',
    frequency: 'Last Sunday of Every Month',
    outcome: 'Detailed parent report card shared during PTM review.',
  },
  {
    id: 'ts-3',
    title: 'Class 10 Pre-Board Mock Marathon (3 Hours)',
    pattern: 'Strict 80-Mark Board Blueprint',
    frequency: 'Dec – Feb (6 Full Mocks)',
    outcome: 'Time-management analysis and answer-presentation coaching.',
  },
];

export const FAQS_LIST = [
  {
    q: 'Are all classes at Future Classes live and interactive?',
    a: 'Yes. All Class 6 to 10 batches are conducted live in small cohorts, allowing students to ask doubts in real time and solve problems together with faculty.',
  },
  {
    q: 'How do students and parents access notes, live class links, and attendance?',
    a: 'Once enrolled at Future Classes, the Admin creates a unique Student ID and temporary password. Students log into the Student Portal to view today’s class link, download class-specific PDFs, and track their attendance calendar.',
  },
  {
    q: 'Can students join mid-session or miss a class due to school exams?',
    a: 'Yes. New students receive recorded bridge lectures and chapter PDFs for topics covered earlier, and every live session has backup summary notes uploaded the same day.',
  },
  {
    q: 'What happens if a student forgets their portal password?',
    a: 'Because accounts are institute-managed with no public signup, simply message or call the Admin desk on WhatsApp. The Admin can issue a fresh password reset immediately.',
  },
  {
    q: 'Do you cover both CBSE/ICSE school syllabus and Olympiads?',
    a: 'Our regular batches master 100% of the NCERT/CBSE & ICSE school syllabus, while the Class 9–10 Foundation batch adds structured NTSE, IMO, and NSO problem-solving.',
  },
];
