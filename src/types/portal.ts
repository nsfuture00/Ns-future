import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'admin' | 'teacher' | 'student';
export type ClassLevel = '6' | '7' | '8' | '9' | '10';

export interface UserAccount {
  uid: string;
  role: UserRole;
  loginId: string;
  email: string;
  name: string;
  blocked: boolean;
  mustChangePassword: boolean;
  assignedClasses?: ClassLevel[];
  assignedBatches?: string[];
  assignedSubjects?: string[];
  studentClass?: ClassLevel;
  batch?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudentRoster {
  id: string; // e.g. NSFP-10-025
  uid: string;
  studentId: string;
  rollNumber: number;
  name: string;
  classLevel: ClassLevel;
  batch: string;
  blocked: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudentPrivateContact {
  parentName: string;
  phone: string;
  email: string;
  updatedAt?: Timestamp;
}

export interface StudentWithContact extends StudentRoster {
  parentName?: string;
  phone?: string;
  email?: string;
}

export interface TeacherProfile {
  id: string; // e.g. NSFP-T-001
  uid: string;
  teacherId: string;
  name: string;
  subject: string;
  assignedSubjects: string[];
  assignedClasses: ClassLevel[];
  assignedBatches: string[];
  phone?: string;
  blocked: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface StudyNote {
  id: string;
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  date: string;
  fileUrl: string;
  fileName: string;
  fileType: 'pdf' | 'image' | 'link';
  storagePath?: string;
  description?: string;
  uploadedByUid: string;
  uploadedByName: string;
  uploadedByRole: 'admin' | 'teacher';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface AttendanceRecord {
  id: string;
  studentDocId: string;
  studentUid: string;
  studentName: string;
  classLevel: ClassLevel;
  batch: string;
  date: string;
  status: 'present' | 'absent';
  markedByUid: string;
  markedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface OnlineClassLink {
  id: string;
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  platform: 'Zoom' | 'Google Meet' | 'YouTube Live';
  meetingUrl: string;
  scheduleDate: string;
  scheduleTime: string;
  postedByUid: string;
  postedByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Announcement {
  id: string;
  title: string;
  message: string;
  targetClass: 'ALL' | ClassLevel;
  targetBatch: string;
  priority: 'normal' | 'important';
  postedByUid: string;
  postedByName: string;
  postedByRole: 'admin' | 'teacher';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ActivityLog {
  id: string;
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'teacher';
  action: string;
  targetSummary: string;
  classLevel?: string;
  batch?: string;
  createdAt?: Timestamp;
}

export interface DemoRequest {
  id: string;
  studentName: string;
  parentName: string;
  phone: string;
  classLevel: ClassLevel;
  preferredBatch?: string;
  city: string;
  status: 'new' | 'contacted' | 'enrolled';
  createdAt?: Timestamp;
}

export interface TestQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: number;
  marks: number;
}

export interface OnlineTest {
  id: string;
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  durationMinutes: number;
  totalMarks: number;
  scheduledDate: string;
  isActive: boolean;
  questions: TestQuestion[];
  createdByUid: string;
  createdByName: string;
  createdByRole: 'admin' | 'teacher';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TestSubmission {
  id: string;
  testId: string;
  testTitle: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  studentUid: string;
  studentDocId: string;
  studentName: string;
  answers: number[];
  score: number;
  totalMarks: number;
  correctCount: number;
  totalQuestions: number;
  submittedAt?: Timestamp;
}

export interface DppItem {
  id: string;
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  date: string;
  questionCount: number;
  instructions?: string;
  attachmentUrl?: string;
  practiceQuestions?: string;
  postedByUid: string;
  postedByName: string;
  postedByRole: 'admin' | 'teacher';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DoubtQuestion {
  id: string;
  title: string;
  questionText: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  studentUid: string;
  studentDocId: string;
  studentName: string;
  attachmentUrl?: string;
  status: 'open' | 'solved';
  solutionText?: string;
  solvedByUid?: string;
  solvedByName?: string;
  solvedByRole?: 'admin' | 'teacher';
  solvedAt?: Timestamp;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TopperCelebration {
  id: string;
  studentName: string;
  classLabel: string;
  achievement: string;
  caption?: string;
  photoUrl: string;
  featured?: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface TeacherShowcase {
  id: string;
  teacherName: string;
  subject: string;
  qualification: string;
  experienceYears: string;
  assignedClasses: ClassLevel[];
  bio?: string;
  photoUrl: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export type BatchMode = 'Live Online' | 'Live Online + Doubt Lab';

export interface ManagedBatch {
  id: string;
  classLevel: ClassLevel;
  title: string;
  subtitle: string;
  subjects: string[];
  timing: string;
  mode: BatchMode;
  monthlyFee: number;
  annualFee: number;
  highlight?: string;
  isActive: boolean;
  createdByUid: string;
  createdByName: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface SiteHeroSettings {
  id: string;
  photoUrl: string;
  caption: string;
  badgeText: string;
  updatedByUid: string;
  updatedByName: string;
  updatedAt?: Timestamp;
}
