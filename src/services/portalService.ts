import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { createAccountWithoutSwitchingSession, db, storage } from '../lib/firebase';
import { handleFirestoreError, OperationType } from '../lib/firestoreError';
import type {
  ActivityLog,
  Announcement,
  AttendanceRecord,
  BatchMode,
  ClassLevel,
  DemoRequest,
  DoubtQuestion,
  DppItem,
  ManagedBatch,
  OnlineClassLink,
  OnlineTest,
  SiteHeroSettings,
  StudentPrivateContact,
  StudentRoster,
  StudentWithContact,
  StudyNote,
  TeacherProfile,
  TeacherShowcase,
  TestQuestion,
  TestSubmission,
  TopperCelebration,
  UserAccount,
} from '../types/portal';
import {
  formatStudentId,
  formatTeacherId,
  generateReadablePassword,
  isValidFixedId,
  normalizeFixedId,
  studentIdToEmail,
  teacherIdToEmail,
} from '../utils/idAndExcel';

function makeSafeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

// ── Roll Number Counter (Monotonic, Never Reused) ─────────────────────────────
export async function allocateNextRollNumber(counterId: string): Promise<number> {
  const path = `counters/${counterId}`;
  try {
    return await runTransaction(db, async (tx) => {
      const counterRef = doc(db, 'counters', counterId);
      const snap = await tx.get(counterRef);
      const current = snap.exists() ? Number(snap.data().lastRoll || 0) : 0;
      const next = current + 1;
      tx.set(counterRef, {
        lastRoll: next,
        updatedAt: serverTimestamp(),
      });
      return next;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ── Activity Log (Audit Trail) ────────────────────────────────────────────────
export async function logActivity(params: {
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'teacher';
  action: string;
  targetSummary: string;
  classLevel?: string;
  batch?: string;
}): Promise<void> {
  const logId = makeSafeId('log');
  try {
    await setDoc(doc(db, 'activityLogs', logId), {
      actorUid: params.actorUid,
      actorName: params.actorName.slice(0, 100),
      actorRole: params.actorRole,
      action: params.action.slice(0, 60),
      targetSummary: params.targetSummary.slice(0, 240),
      ...(params.classLevel ? { classLevel: params.classLevel } : {}),
      ...(params.batch ? { batch: params.batch } : {}),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `activityLogs/${logId}`);
  }
}

export async function fetchActivityLogs(): Promise<ActivityLog[]> {
  try {
    const snap = await getDocs(query(collection(db, 'activityLogs'), limit(150)));
    const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ActivityLog, 'id'>) }));
    return list.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'activityLogs');
  }
}

export async function previewNextAutoStudentId(classLevel: ClassLevel): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'counters', `class_${classLevel}`));
    const lastRoll = snap.exists() ? Number(snap.data().lastRoll || 0) : 0;
    return formatStudentId(classLevel, lastRoll + 1);
  } catch {
    return formatStudentId(classLevel, 1);
  }
}

// ── Student Management (Admin) ────────────────────────────────────────────────
export async function createStudentAccount(input: {
  name: string;
  classLevel: ClassLevel;
  batch: string;
  parentName?: string;
  phone?: string;
  customStudentId?: string;
  customPassword?: string;
  mustChangePassword?: boolean;
}): Promise<{ studentId: string; password: string; uid: string; email: string }> {
  let studentId = '';
  let rollNumber = 0;

  if (input.customStudentId?.trim()) {
    const normalizedId = normalizeFixedId(input.customStudentId);
    if (!isValidFixedId(normalizedId)) {
      throw new Error(
        'Fixed Student ID must be 3–30 characters using only letters, numbers, hyphens (-), or underscores (_).'
      );
    }
    const [existingStudentSnap, existingTeacherSnap] = await Promise.all([
      getDoc(doc(db, 'students', normalizedId)),
      getDoc(doc(db, 'teachers', normalizedId)),
    ]);
    if (existingStudentSnap.exists() || existingTeacherSnap.exists()) {
      throw new Error(
        `Login ID "${normalizedId}" already exists. Please choose a different Fixed ID.`
      );
    }
    studentId = normalizedId;
  } else {
    rollNumber = await allocateNextRollNumber(`class_${input.classLevel}`);
    studentId = formatStudentId(input.classLevel, rollNumber);
  }

  let password = '';
  if (input.customPassword?.trim()) {
    const trimmedPass = input.customPassword.trim();
    if (trimmedPass.length < 6) {
      throw new Error('Student password must be at least 6 characters long.');
    }
    password = trimmedPass;
  } else {
    password = generateReadablePassword(8);
  }

  const email = studentIdToEmail(studentId);
  let uid = '';
  try {
    uid = await createAccountWithoutSwitchingSession(email, password);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('email-already-in-use')) {
      throw new Error(
        `Login ID "${studentId}" is already registered. Please choose a different Fixed Student ID.`
      );
    }
    throw err;
  }

  const cleanPhone = (input.phone || '').trim().slice(0, 20);
  if (cleanPhone.length > 0 && cleanPhone.length < 7) {
    throw new Error('Parent phone number must be at least 7 digits or left blank.');
  }
  const cleanParent = (input.parentName || '').trim().slice(0, 100);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid), {
      uid,
      role: 'student',
      loginId: studentId,
      email,
      name: input.name.trim().slice(0, 100),
      blocked: false,
      mustChangePassword: Boolean(input.mustChangePassword),
      studentClass: input.classLevel,
      batch: input.batch.trim().slice(0, 100),
      assignedClasses: [input.classLevel],
      assignedBatches: [input.batch.trim().slice(0, 100)],
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'students', studentId), {
      uid,
      studentId,
      rollNumber,
      name: input.name.trim().slice(0, 100),
      classLevel: input.classLevel,
      batch: input.batch.trim().slice(0, 100),
      blocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'students', studentId, 'private', 'contact'), {
      parentName: cleanParent,
      phone: cleanPhone,
      email,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { studentId, password, uid, email };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${studentId}`);
  }
}

export async function fetchAllStudentsWithContacts(): Promise<StudentWithContact[]> {
  try {
    const snap = await getDocs(query(collection(db, 'students'), limit(300)));
    const rosters = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<StudentRoster, 'id'>) }));
    const withContacts = await Promise.all(
      rosters.map(async (student) => {
        try {
          const contactSnap = await getDoc(doc(db, 'students', student.id, 'private', 'contact'));
          const contact = contactSnap.exists()
            ? (contactSnap.data() as StudentPrivateContact)
            : undefined;
          return {
            ...student,
            parentName: contact?.parentName,
            phone: contact?.phone,
            email: contact?.email,
          };
        } catch {
          return student;
        }
      })
    );
    return withContacts.sort((a, b) => a.studentId.localeCompare(b.studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students');
  }
}

export async function fetchStudentsForBatches(batches: string[]): Promise<StudentRoster[]> {
  if (batches.length === 0) return [];
  try {
    const results: StudentRoster[] = [];
    for (const batchName of batches) {
      const snap = await getDocs(
        query(collection(db, 'students'), where('batch', '==', batchName), limit(200))
      );
      snap.docs.forEach((d) => {
        results.push({ id: d.id, ...(d.data() as Omit<StudentRoster, 'id'>) });
      });
    }
    return results.sort((a, b) => a.studentId.localeCompare(b.studentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students');
  }
}

export async function fetchMyStudentRecord(uid: string): Promise<StudentWithContact | null> {
  try {
    const snap = await getDocs(query(collection(db, 'students'), where('uid', '==', uid), limit(1)));
    if (snap.empty) return null;
    const d = snap.docs[0];
    const roster = { id: d.id, ...(d.data() as Omit<StudentRoster, 'id'>) };
    let contact: StudentPrivateContact | undefined;
    try {
      const cSnap = await getDoc(doc(db, 'students', d.id, 'private', 'contact'));
      if (cSnap.exists()) contact = cSnap.data() as StudentPrivateContact;
    } catch {
      // Optional fallback
    }
    return {
      ...roster,
      parentName: contact?.parentName,
      phone: contact?.phone,
      email: contact?.email,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'students');
  }
}

export async function updateStudentDetails(
  student: StudentWithContact,
  updates: {
    name: string;
    classLevel: ClassLevel;
    batch: string;
    parentName: string;
    phone: string;
    blocked: boolean;
  }
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'students', student.id), {
      name: updates.name.trim().slice(0, 100),
      classLevel: updates.classLevel,
      batch: updates.batch.trim().slice(0, 100),
      blocked: updates.blocked,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', student.uid), {
      name: updates.name.trim().slice(0, 100),
      studentClass: updates.classLevel,
      batch: updates.batch.trim().slice(0, 100),
      assignedClasses: [updates.classLevel],
      assignedBatches: [updates.batch.trim().slice(0, 100)],
      blocked: updates.blocked,
      updatedAt: serverTimestamp(),
    });
    batch.set(
      doc(db, 'students', student.id, 'private', 'contact'),
      {
        parentName: updates.parentName.trim().slice(0, 100),
        phone: updates.phone.trim().slice(0, 20),
        email: student.email || studentIdToEmail(student.studentId),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }
}

export async function toggleStudentBlocked(student: StudentWithContact): Promise<void> {
  try {
    const nextBlocked = !student.blocked;
    const batch = writeBatch(db);
    batch.update(doc(db, 'students', student.id), {
      blocked: nextBlocked,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', student.uid), {
      blocked: nextBlocked,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `students/${student.id}`);
  }
}

export async function forcePasswordChangeForUser(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      mustChangePassword: true,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deleteStudentRecord(student: StudentWithContact): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'students', student.id, 'private', 'contact'));
    batch.delete(doc(db, 'students', student.id));
    batch.delete(doc(db, 'users', student.uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `students/${student.id}`);
  }
}

// ── Teacher Management (Admin) ────────────────────────────────────────────────
export async function previewNextAutoTeacherId(): Promise<string> {
  try {
    const snap = await getDoc(doc(db, 'counters', 'teachers'));
    const lastRoll = snap.exists() ? Number(snap.data().lastRoll || 0) : 0;
    return formatTeacherId(lastRoll + 1);
  } catch {
    return formatTeacherId(1);
  }
}

export async function createTeacherAccount(input: {
  name: string;
  subject: string;
  assignedSubjects: string[];
  assignedClasses: ClassLevel[];
  assignedBatches: string[];
  phone?: string;
  customTeacherId?: string;
  customPassword?: string;
  mustChangePassword?: boolean;
}): Promise<{ teacherId: string; password: string; uid: string; email: string }> {
  let teacherId = '';

  if (input.customTeacherId?.trim()) {
    const normalizedId = normalizeFixedId(input.customTeacherId);
    if (!isValidFixedId(normalizedId)) {
      throw new Error(
        'Fixed Teacher ID must be 3–30 characters using only letters, numbers, hyphens (-), or underscores (_).'
      );
    }
    const [existingTeacherSnap, existingStudentSnap] = await Promise.all([
      getDoc(doc(db, 'teachers', normalizedId)),
      getDoc(doc(db, 'students', normalizedId)),
    ]);
    if (existingTeacherSnap.exists() || existingStudentSnap.exists()) {
      throw new Error(
        `Login ID "${normalizedId}" already exists. Please choose a different Fixed Teacher ID.`
      );
    }
    teacherId = normalizedId;
  } else {
    const rollNumber = await allocateNextRollNumber('teachers');
    teacherId = formatTeacherId(rollNumber);
  }

  let password = '';
  if (input.customPassword?.trim()) {
    const trimmedPass = input.customPassword.trim();
    if (trimmedPass.length < 6) {
      throw new Error('Teacher password must be at least 6 characters long.');
    }
    password = trimmedPass;
  } else {
    password = generateReadablePassword(8);
  }

  const email = teacherIdToEmail(teacherId);
  let uid = '';
  try {
    uid = await createAccountWithoutSwitchingSession(email, password);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('email-already-in-use')) {
      throw new Error(
        `Login ID "${teacherId}" is already registered in Firebase Auth. Please choose a different Fixed Teacher ID (e.g. ${teacherId}-2).`
      );
    }
    throw err;
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', uid), {
      uid,
      role: 'teacher',
      loginId: teacherId,
      email,
      name: input.name.trim().slice(0, 100),
      blocked: false,
      mustChangePassword: Boolean(input.mustChangePassword),
      assignedClasses: input.assignedClasses,
      assignedBatches: input.assignedBatches,
      assignedSubjects: input.assignedSubjects,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'teachers', teacherId), {
      uid,
      teacherId,
      name: input.name.trim().slice(0, 100),
      subject: input.subject.trim().slice(0, 60),
      assignedSubjects: input.assignedSubjects,
      assignedClasses: input.assignedClasses,
      assignedBatches: input.assignedBatches,
      ...(input.phone?.trim() ? { phone: input.phone.trim().slice(0, 20) } : {}),
      blocked: false,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return { teacherId, password, uid, email };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teachers/${teacherId}`);
  }
}

export async function fetchAllTeachers(): Promise<TeacherProfile[]> {
  try {
    const snap = await getDocs(query(collection(db, 'teachers'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherProfile, 'id'>) }))
      .sort((a, b) => a.teacherId.localeCompare(b.teacherId));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teachers');
  }
}

export async function updateTeacherAssignments(
  teacher: TeacherProfile,
  updates: {
    name: string;
    subject: string;
    assignedSubjects: string[];
    assignedClasses: ClassLevel[];
    assignedBatches: string[];
    phone?: string;
    blocked: boolean;
  }
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'teachers', teacher.id), {
      name: updates.name.trim().slice(0, 100),
      subject: updates.subject.trim().slice(0, 60),
      assignedSubjects: updates.assignedSubjects,
      assignedClasses: updates.assignedClasses,
      assignedBatches: updates.assignedBatches,
      phone: (updates.phone || '').trim().slice(0, 20),
      blocked: updates.blocked,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', teacher.uid), {
      name: updates.name.trim().slice(0, 100),
      assignedSubjects: updates.assignedSubjects,
      assignedClasses: updates.assignedClasses,
      assignedBatches: updates.assignedBatches,
      blocked: updates.blocked,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teachers/${teacher.id}`);
  }
}

export async function toggleTeacherBlocked(teacher: TeacherProfile): Promise<void> {
  try {
    const nextBlocked = !teacher.blocked;
    const batch = writeBatch(db);
    batch.update(doc(db, 'teachers', teacher.id), {
      blocked: nextBlocked,
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'users', teacher.uid), {
      blocked: nextBlocked,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teachers/${teacher.id}`);
  }
}

export async function deleteTeacherRecord(teacher: TeacherProfile): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'teachers', teacher.id));
    batch.delete(doc(db, 'users', teacher.uid));
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teachers/${teacher.id}`);
  }
}

// ── Notes Upload & Retrieval ──────────────────────────────────────────────────
export async function uploadNoteFileToStorage(
  file: File,
  classLevel: ClassLevel,
  subject: string
): Promise<{ fileUrl: string; storagePath: string }> {
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storagePath = `notes/${classLevel}/${subject}/${safeName}`;
  const fileRef = ref(storage, storagePath);
  try {
    await uploadBytes(fileRef, file);
    const fileUrl = await getDownloadURL(fileRef);
    return { fileUrl, storagePath };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `storage/upload-failed: File upload failed (${msg}). Enable Firebase Storage or paste an https:// link instead.`
    );
  }
}

export async function createStudyNote(params: {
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
  actor: UserAccount;
}): Promise<string> {
  const noteId = makeSafeId('note');
  try {
    await setDoc(doc(db, 'notes', noteId), {
      title: params.title.trim().slice(0, 160),
      classLevel: params.classLevel,
      batch: params.batch.trim().slice(0, 100),
      subject: params.subject.trim().slice(0, 60),
      date: params.date,
      fileUrl: params.fileUrl.trim().slice(0, 1000),
      fileName: params.fileName.trim().slice(0, 200),
      fileType: params.fileType,
      ...(params.storagePath ? { storagePath: params.storagePath.slice(0, 300) } : {}),
      ...(params.description?.trim() ? { description: params.description.trim().slice(0, 500) } : {}),
      uploadedByUid: params.actor.uid,
      uploadedByName: params.actor.name.slice(0, 100),
      uploadedByRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'UPLOAD_NOTE',
      targetSummary: `Uploaded "${params.title.trim()}" (${params.subject})`,
      classLevel: params.classLevel,
      batch: params.batch,
    });
    return noteId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `notes/${noteId}`);
  }
}

export async function updateStudyNote(
  note: StudyNote,
  updates: {
    title: string;
    classLevel: ClassLevel;
    batch: string;
    subject: string;
    date: string;
    description?: string;
  },
  actor: UserAccount
): Promise<void> {
  try {
    await updateDoc(doc(db, 'notes', note.id), {
      title: updates.title.trim().slice(0, 160),
      classLevel: updates.classLevel,
      batch: updates.batch.trim().slice(0, 100),
      subject: updates.subject.trim().slice(0, 60),
      date: updates.date,
      description: (updates.description || '').trim().slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'UPDATE_NOTE',
      targetSummary: `Updated "${updates.title.trim()}" (${updates.subject})`,
      classLevel: updates.classLevel,
      batch: updates.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notes/${note.id}`);
  }
}

export async function deleteStudyNote(note: StudyNote, actor: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notes', note.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'DELETE_NOTE',
      targetSummary: `Deleted "${note.title}" (${note.subject})`,
      classLevel: note.classLevel,
      batch: note.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notes/${note.id}`);
  }
}

export async function fetchNotesForAdmin(): Promise<StudyNote[]> {
  try {
    const snap = await getDocs(query(collection(db, 'notes'), limit(200)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyNote, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notes');
  }
}

export async function fetchNotesForTeacher(
  assignedClasses: ClassLevel[],
  assignedSubjects: string[]
): Promise<StudyNote[]> {
  if (assignedClasses.length === 0 || assignedSubjects.length === 0) return [];
  try {
    const collected = new Map<string, StudyNote>();
    for (const cls of assignedClasses) {
      for (const subj of assignedSubjects) {
        const snap = await getDocs(
          query(
            collection(db, 'notes'),
            where('classLevel', '==', cls),
            where('subject', '==', subj),
            limit(100)
          )
        );
        snap.docs.forEach((d) => {
          collected.set(d.id, { id: d.id, ...(d.data() as Omit<StudyNote, 'id'>) });
        });
      }
    }
    return Array.from(collected.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notes');
  }
}

export async function fetchNotesForStudent(classLevel: ClassLevel): Promise<StudyNote[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'notes'), where('classLevel', '==', classLevel), limit(150))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<StudyNote, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notes');
  }
}

// ── Attendance ────────────────────────────────────────────────────────────────
export async function saveBatchAttendance(params: {
  date: string;
  classLevel: ClassLevel;
  batch: string;
  entries: { student: StudentRoster; status: 'present' | 'absent' }[];
  actor: UserAccount;
}): Promise<void> {
  try {
    const existingQuery =
      params.actor.role === 'admin'
        ? query(collection(db, 'attendance'), where('date', '==', params.date), limit(500))
        : query(
            collection(db, 'attendance'),
            where('batch', '==', params.batch),
            where('date', '==', params.date),
            limit(300)
          );
    const existingSnap = await getDocs(existingQuery);
    const existingIds = new Set(existingSnap.docs.map((d) => d.id));

    const wb = writeBatch(db);
    for (const entry of params.entries) {
      const recordId = `${params.date}_${entry.student.studentId}`;
      const refDoc = doc(db, 'attendance', recordId);
      if (existingIds.has(recordId)) {
        wb.update(refDoc, {
          status: entry.status,
          studentName: entry.student.name.slice(0, 100),
          classLevel: params.classLevel,
          batch: params.batch,
          markedByUid: params.actor.uid,
          markedByName: params.actor.name.slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      } else {
        wb.set(refDoc, {
          studentDocId: entry.student.studentId,
          studentUid: entry.student.uid,
          studentName: entry.student.name.slice(0, 100),
          classLevel: params.classLevel,
          batch: params.batch,
          date: params.date,
          status: entry.status,
          markedByUid: params.actor.uid,
          markedByName: params.actor.name.slice(0, 100),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await wb.commit();
    const presentCount = params.entries.filter((e) => e.status === 'present').length;
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'MARK_ATTENDANCE',
      targetSummary: `Marked attendance for ${params.date} (${presentCount}/${params.entries.length} present)`,
      classLevel: params.classLevel,
      batch: params.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'attendance');
  }
}

export async function fetchAttendanceForAdmin(batchFilter?: string): Promise<AttendanceRecord[]> {
  try {
    const q = batchFilter
      ? query(collection(db, 'attendance'), where('batch', '==', batchFilter), limit(300))
      : query(collection(db, 'attendance'), limit(300));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

export async function fetchAttendanceForBatches(batches: string[]): Promise<AttendanceRecord[]> {
  if (batches.length === 0) return [];
  try {
    const all: AttendanceRecord[] = [];
    for (const b of batches) {
      const snap = await getDocs(
        query(collection(db, 'attendance'), where('batch', '==', b), limit(250))
      );
      snap.docs.forEach((d) => {
        all.push({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) });
      });
    }
    return all.sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

export async function fetchMyAttendance(studentUid: string): Promise<AttendanceRecord[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'attendance'), where('studentUid', '==', studentUid), limit(250))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
      .sort((a, b) => b.date.localeCompare(a.date));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'attendance');
  }
}

// ── Online Class Links ────────────────────────────────────────────────────────
export async function createClassLink(params: {
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  platform: 'Zoom' | 'Google Meet' | 'YouTube Live';
  meetingUrl: string;
  scheduleDate: string;
  scheduleTime: string;
  actor: UserAccount;
}): Promise<string> {
  const linkId = makeSafeId('cls');
  try {
    await setDoc(doc(db, 'classLinks', linkId), {
      title: params.title.trim().slice(0, 160),
      classLevel: params.classLevel,
      batch: params.batch.trim().slice(0, 100),
      subject: params.subject.trim().slice(0, 60),
      platform: params.platform,
      meetingUrl: params.meetingUrl.trim().slice(0, 500),
      scheduleDate: params.scheduleDate,
      scheduleTime: params.scheduleTime.trim().slice(0, 60),
      postedByUid: params.actor.uid,
      postedByName: params.actor.name.slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'POST_CLASS_LINK',
      targetSummary: `Posted ${params.platform} link "${params.title.trim()}" for ${params.scheduleDate}`,
      classLevel: params.classLevel,
      batch: params.batch,
    });
    return linkId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `classLinks/${linkId}`);
  }
}

export async function deleteClassLink(link: OnlineClassLink, actor: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'classLinks', link.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'DELETE_CLASS_LINK',
      targetSummary: `Removed class link "${link.title}"`,
      classLevel: link.classLevel,
      batch: link.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `classLinks/${link.id}`);
  }
}

export async function fetchClassLinksForAdmin(): Promise<OnlineClassLink[]> {
  try {
    const snap = await getDocs(query(collection(db, 'classLinks'), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OnlineClassLink, 'id'>) }))
      .sort((a, b) => b.scheduleDate.localeCompare(a.scheduleDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classLinks');
  }
}

export async function fetchClassLinksForBatches(batches: string[]): Promise<OnlineClassLink[]> {
  if (batches.length === 0) return [];
  try {
    const all: OnlineClassLink[] = [];
    for (const b of batches) {
      const snap = await getDocs(
        query(collection(db, 'classLinks'), where('batch', '==', b), limit(100))
      );
      snap.docs.forEach((d) => {
        all.push({ id: d.id, ...(d.data() as Omit<OnlineClassLink, 'id'>) });
      });
    }
    return all.sort((a, b) => b.scheduleDate.localeCompare(a.scheduleDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classLinks');
  }
}

export async function fetchClassLinksForStudent(batchName: string): Promise<OnlineClassLink[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'classLinks'), where('batch', '==', batchName), limit(60))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OnlineClassLink, 'id'>) }))
      .sort((a, b) => a.scheduleDate.localeCompare(b.scheduleDate));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'classLinks');
  }
}

// ── Announcements ─────────────────────────────────────────────────────────────
export async function createAnnouncement(params: {
  title: string;
  message: string;
  targetClass: 'ALL' | ClassLevel;
  targetBatch: string;
  priority: 'normal' | 'important';
  actor: UserAccount;
}): Promise<string> {
  const noticeId = makeSafeId('notice');
  try {
    await setDoc(doc(db, 'announcements', noticeId), {
      title: params.title.trim().slice(0, 160),
      message: params.message.trim().slice(0, 1500),
      targetClass: params.targetClass,
      targetBatch: params.targetBatch.trim().slice(0, 100),
      priority: params.priority,
      postedByUid: params.actor.uid,
      postedByName: params.actor.name.slice(0, 100),
      postedByRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'POST_ANNOUNCEMENT',
      targetSummary: `Posted notice "${params.title.trim()}" to ${params.targetBatch}`,
      classLevel: params.targetClass,
      batch: params.targetBatch,
    });
    return noticeId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${noticeId}`);
  }
}

export async function deleteAnnouncement(notice: Announcement, actor: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', notice.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'DELETE_ANNOUNCEMENT',
      targetSummary: `Deleted notice "${notice.title}"`,
      classLevel: notice.targetClass,
      batch: notice.targetBatch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${notice.id}`);
  }
}

export async function fetchAnnouncementsForAdmin(): Promise<Announcement[]> {
  try {
    const snap = await getDocs(query(collection(db, 'announcements'), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

export async function fetchAnnouncementsForBatches(batches: string[]): Promise<Announcement[]> {
  if (batches.length === 0) return [];
  try {
    const all: Announcement[] = [];
    for (const b of batches) {
      const snap = await getDocs(
        query(collection(db, 'announcements'), where('targetBatch', '==', b), limit(100))
      );
      snap.docs.forEach((d) => {
        all.push({ id: d.id, ...(d.data() as Omit<Announcement, 'id'>) });
      });
    }
    return all.sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

export async function fetchAnnouncementsForStudent(batchName: string): Promise<Announcement[]> {
  try {
    const [globalSnap, batchSnap] = await Promise.all([
      getDocs(query(collection(db, 'announcements'), where('targetBatch', '==', 'ALL'), limit(40))),
      getDocs(
        query(collection(db, 'announcements'), where('targetBatch', '==', batchName), limit(40))
      ),
    ]);
    const combined = new Map<string, Announcement>();
    globalSnap.docs.forEach((d) =>
      combined.set(d.id, { id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })
    );
    batchSnap.docs.forEach((d) =>
      combined.set(d.id, { id: d.id, ...(d.data() as Omit<Announcement, 'id'>) })
    );
    return Array.from(combined.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'announcements');
  }
}

// ── Public Demo Requests ──────────────────────────────────────────────────────
export async function submitDemoRequest(input: {
  studentName: string;
  parentName: string;
  phone: string;
  classLevel: ClassLevel;
  preferredBatch?: string;
  city: string;
}): Promise<string> {
  const reqId = makeSafeId('demo');
  try {
    await setDoc(doc(db, 'demoRequests', reqId), {
      studentName: input.studentName.trim().slice(0, 100),
      parentName: input.parentName.trim().slice(0, 100),
      phone: input.phone.trim().slice(0, 20),
      classLevel: input.classLevel,
      ...(input.preferredBatch?.trim()
        ? { preferredBatch: input.preferredBatch.trim().slice(0, 100) }
        : {}),
      city: input.city.trim().slice(0, 80),
      status: 'new',
      createdAt: serverTimestamp(),
    });
    return reqId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `demoRequests/${reqId}`);
  }
}

export async function fetchDemoRequests(): Promise<DemoRequest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'demoRequests'), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DemoRequest, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'demoRequests');
  }
}

export async function updateDemoRequestStatus(
  id: string,
  status: 'new' | 'contacted' | 'enrolled'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'demoRequests', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `demoRequests/${id}`);
  }
}

export async function deleteDemoRequest(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'demoRequests', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `demoRequests/${id}`);
  }
}

// ── Online Tests & Submissions ────────────────────────────────────────────────
export async function createOnlineTest(params: {
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  durationMinutes: number;
  scheduledDate: string;
  isActive: boolean;
  questions: TestQuestion[];
  actor: UserAccount;
}): Promise<string> {
  if (params.questions.length === 0) {
    throw new Error('Please add at least 1 question before publishing the test.');
  }
  const testId = makeSafeId('test');
  const totalMarks = params.questions.reduce(
    (sum, q) => sum + Math.max(1, Math.min(20, Math.round(Number(q.marks) || 1))),
    0
  );
  if (totalMarks > 500) {
    throw new Error('Total marks across all questions cannot exceed 500.');
  }
  try {
    await setDoc(doc(db, 'onlineTests', testId), {
      title: params.title.trim().slice(0, 160),
      classLevel: params.classLevel,
      batch: params.batch.trim().slice(0, 100),
      subject: params.subject.trim().slice(0, 60),
      durationMinutes: Math.max(1, Math.min(180, Math.round(params.durationMinutes))),
      totalMarks,
      scheduledDate: params.scheduledDate,
      isActive: params.isActive,
      questions: params.questions.slice(0, 50),
      createdByUid: params.actor.uid,
      createdByName: params.actor.name.slice(0, 100),
      createdByRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'CREATE_TEST',
      targetSummary: `Created test "${params.title.trim()}" (${params.questions.length} Qs, ${params.subject})`,
      classLevel: params.classLevel,
      batch: params.batch,
    });
    return testId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `onlineTests/${testId}`);
  }
}

export async function toggleOnlineTestActive(
  testItem: OnlineTest,
  actor: UserAccount
): Promise<void> {
  try {
    await updateDoc(doc(db, 'onlineTests', testItem.id), {
      isActive: !testItem.isActive,
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'TOGGLE_TEST',
      targetSummary: `${!testItem.isActive ? 'Published' : 'Paused'} test "${testItem.title}"`,
      classLevel: testItem.classLevel,
      batch: testItem.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `onlineTests/${testItem.id}`);
  }
}

export async function deleteOnlineTest(testItem: OnlineTest, actor: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'onlineTests', testItem.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'DELETE_TEST',
      targetSummary: `Deleted test "${testItem.title}"`,
      classLevel: testItem.classLevel,
      batch: testItem.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `onlineTests/${testItem.id}`);
  }
}

export async function fetchOnlineTestsForAdmin(): Promise<OnlineTest[]> {
  try {
    const snap = await getDocs(query(collection(db, 'onlineTests'), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<OnlineTest, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'onlineTests');
  }
}

export async function fetchOnlineTestsForTeacher(
  assignedClasses: ClassLevel[],
  assignedSubjects: string[]
): Promise<OnlineTest[]> {
  if (assignedClasses.length === 0 || assignedSubjects.length === 0) return [];
  try {
    const map = new Map<string, OnlineTest>();
    for (const cls of assignedClasses) {
      for (const subj of assignedSubjects) {
        const snap = await getDocs(
          query(
            collection(db, 'onlineTests'),
            where('classLevel', '==', cls),
            where('subject', '==', subj),
            limit(60)
          )
        );
        snap.docs.forEach((d) => map.set(d.id, { id: d.id, ...(d.data() as Omit<OnlineTest, 'id'>) }));
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'onlineTests');
  }
}

export async function fetchOnlineTestsForStudent(
  classLevel: ClassLevel,
  batchName: string
): Promise<OnlineTest[]> {
  try {
    const [batchSnap, allSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'onlineTests'),
          where('classLevel', '==', classLevel),
          where('batch', '==', batchName),
          where('isActive', '==', true),
          limit(50)
        )
      ),
      getDocs(
        query(
          collection(db, 'onlineTests'),
          where('classLevel', '==', classLevel),
          where('batch', '==', 'ALL'),
          where('isActive', '==', true),
          limit(50)
        )
      ),
    ]);
    const combined = new Map<string, OnlineTest>();
    batchSnap.docs.forEach((d) =>
      combined.set(d.id, { id: d.id, ...(d.data() as Omit<OnlineTest, 'id'>) })
    );
    allSnap.docs.forEach((d) =>
      combined.set(d.id, { id: d.id, ...(d.data() as Omit<OnlineTest, 'id'>) })
    );
    return Array.from(combined.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'onlineTests');
  }
}

export async function submitOnlineTest(params: {
  testItem: OnlineTest;
  answers: number[];
  student: UserAccount;
}): Promise<TestSubmission> {
  const subId = `${params.testItem.id}_${params.student.uid}`;
  let score = 0;
  let correctCount = 0;
  params.testItem.questions.forEach((q, idx) => {
    if (params.answers[idx] === q.correctIndex) {
      correctCount += 1;
      score += Number(q.marks) || 1;
    }
  });
  const payload = {
    testId: params.testItem.id,
    testTitle: params.testItem.title.slice(0, 160),
    classLevel: params.testItem.classLevel,
    batch: (params.student.batch || params.testItem.batch).slice(0, 100),
    subject: params.testItem.subject.slice(0, 60),
    studentUid: params.student.uid,
    studentDocId: params.student.loginId.slice(0, 40),
    studentName: params.student.name.slice(0, 100),
    answers: params.answers.map((a) => Math.round(a)),
    score: Math.max(0, Math.min(500, Math.round(score))),
    totalMarks: Math.max(1, Math.min(500, Math.round(params.testItem.totalMarks))),
    correctCount,
    totalQuestions: params.testItem.questions.length,
    submittedAt: serverTimestamp(),
  };
  try {
    await setDoc(doc(db, 'testSubmissions', subId), payload);
    return {
      id: subId,
      testId: payload.testId,
      testTitle: payload.testTitle,
      classLevel: payload.classLevel,
      batch: payload.batch,
      subject: payload.subject,
      studentUid: payload.studentUid,
      studentDocId: payload.studentDocId,
      studentName: payload.studentName,
      answers: payload.answers,
      score: payload.score,
      totalMarks: payload.totalMarks,
      correctCount: payload.correctCount,
      totalQuestions: payload.totalQuestions,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `testSubmissions/${subId}`);
  }
}

export async function fetchSubmissionsForAdmin(): Promise<TestSubmission[]> {
  try {
    const snap = await getDocs(query(collection(db, 'testSubmissions'), limit(250)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TestSubmission, 'id'>) }))
      .sort((a, b) => (b.submittedAt?.toMillis() ?? 0) - (a.submittedAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'testSubmissions');
  }
}

export async function fetchSubmissionsForTeacher(
  assignedClasses: ClassLevel[],
  assignedSubjects: string[]
): Promise<TestSubmission[]> {
  if (assignedClasses.length === 0 || assignedSubjects.length === 0) return [];
  try {
    const map = new Map<string, TestSubmission>();
    for (const cls of assignedClasses) {
      for (const subj of assignedSubjects) {
        const snap = await getDocs(
          query(
            collection(db, 'testSubmissions'),
            where('classLevel', '==', cls),
            where('subject', '==', subj),
            limit(80)
          )
        );
        snap.docs.forEach((d) =>
          map.set(d.id, { id: d.id, ...(d.data() as Omit<TestSubmission, 'id'>) })
        );
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.submittedAt?.toMillis() ?? 0) - (a.submittedAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'testSubmissions');
  }
}

export async function fetchMySubmissions(studentUid: string): Promise<TestSubmission[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'testSubmissions'), where('studentUid', '==', studentUid), limit(100))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TestSubmission, 'id'>) }))
      .sort((a, b) => (b.submittedAt?.toMillis() ?? 0) - (a.submittedAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'testSubmissions');
  }
}

export async function deleteTestSubmission(submissionId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'testSubmissions', submissionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `testSubmissions/${submissionId}`);
  }
}

// ── DPP (Daily Practice Problems) ─────────────────────────────────────────────
export async function createDppItem(params: {
  title: string;
  classLevel: ClassLevel;
  batch: string;
  subject: string;
  date: string;
  questionCount: number;
  instructions?: string;
  attachmentUrl?: string;
  practiceQuestions?: string;
  actor: UserAccount;
}): Promise<string> {
  const dppId = makeSafeId('dpp');
  try {
    await setDoc(doc(db, 'dppItems', dppId), {
      title: params.title.trim().slice(0, 160),
      classLevel: params.classLevel,
      batch: params.batch.trim().slice(0, 100),
      subject: params.subject.trim().slice(0, 60),
      date: params.date,
      questionCount: Math.max(1, Math.min(100, Math.round(params.questionCount))),
      ...(params.instructions?.trim()
        ? { instructions: params.instructions.trim().slice(0, 1000) }
        : {}),
      ...(params.attachmentUrl?.trim()
        ? { attachmentUrl: params.attachmentUrl.trim().slice(0, 1000) }
        : {}),
      ...(params.practiceQuestions?.trim()
        ? { practiceQuestions: params.practiceQuestions.trim().slice(0, 4000) }
        : {}),
      postedByUid: params.actor.uid,
      postedByName: params.actor.name.slice(0, 100),
      postedByRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: params.actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'POST_DPP',
      targetSummary: `Published DPP "${params.title.trim()}" (${params.subject})`,
      classLevel: params.classLevel,
      batch: params.batch,
    });
    return dppId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `dppItems/${dppId}`);
  }
}

export async function deleteDppItem(dpp: DppItem, actor: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'dppItems', dpp.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'DELETE_DPP',
      targetSummary: `Deleted DPP "${dpp.title}"`,
      classLevel: dpp.classLevel,
      batch: dpp.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `dppItems/${dpp.id}`);
  }
}

export async function fetchDppsForAdmin(): Promise<DppItem[]> {
  try {
    const snap = await getDocs(query(collection(db, 'dppItems'), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DppItem, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dppItems');
  }
}

export async function fetchDppsForTeacher(
  assignedClasses: ClassLevel[],
  assignedSubjects: string[]
): Promise<DppItem[]> {
  if (assignedClasses.length === 0 || assignedSubjects.length === 0) return [];
  try {
    const map = new Map<string, DppItem>();
    for (const cls of assignedClasses) {
      for (const subj of assignedSubjects) {
        const snap = await getDocs(
          query(
            collection(db, 'dppItems'),
            where('classLevel', '==', cls),
            where('subject', '==', subj),
            limit(60)
          )
        );
        snap.docs.forEach((d) => map.set(d.id, { id: d.id, ...(d.data() as Omit<DppItem, 'id'>) }));
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dppItems');
  }
}

export async function fetchDppsForStudent(
  classLevel: ClassLevel,
  batchName: string
): Promise<DppItem[]> {
  try {
    const [batchSnap, allSnap] = await Promise.all([
      getDocs(
        query(
          collection(db, 'dppItems'),
          where('classLevel', '==', classLevel),
          where('batch', '==', batchName),
          limit(60)
        )
      ),
      getDocs(
        query(
          collection(db, 'dppItems'),
          where('classLevel', '==', classLevel),
          where('batch', '==', 'ALL'),
          limit(60)
        )
      ),
    ]);
    const combined = new Map<string, DppItem>();
    batchSnap.docs.forEach((d) =>
      combined.set(d.id, { id: d.id, ...(d.data() as Omit<DppItem, 'id'>) })
    );
    allSnap.docs.forEach((d) =>
      combined.set(d.id, { id: d.id, ...(d.data() as Omit<DppItem, 'id'>) })
    );
    return Array.from(combined.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'dppItems');
  }
}

// ── Question & Problem Solving (Doubts) ───────────────────────────────────────
export async function createDoubtQuestion(params: {
  title: string;
  questionText: string;
  subject: string;
  attachmentUrl?: string;
  student: UserAccount;
}): Promise<string> {
  const doubtId = makeSafeId('dbt');
  const classLevel = params.student.studentClass || '10';
  const batch = params.student.batch || 'ALL';
  try {
    await setDoc(doc(db, 'doubts', doubtId), {
      title: params.title.trim().slice(0, 160),
      questionText: params.questionText.trim().slice(0, 2500),
      classLevel,
      batch: batch.slice(0, 100),
      subject: params.subject.trim().slice(0, 60),
      studentUid: params.student.uid,
      studentDocId: params.student.loginId.slice(0, 40),
      studentName: params.student.name.slice(0, 100),
      ...(params.attachmentUrl?.trim()
        ? { attachmentUrl: params.attachmentUrl.trim().slice(0, 1000) }
        : {}),
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return doubtId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `doubts/${doubtId}`);
  }
}

export async function solveDoubtQuestion(
  doubt: DoubtQuestion,
  solutionText: string,
  actor: UserAccount
): Promise<void> {
  try {
    await updateDoc(doc(db, 'doubts', doubt.id), {
      status: 'solved',
      solutionText: solutionText.trim().slice(0, 4000),
      solvedByUid: actor.uid,
      solvedByName: actor.name.slice(0, 100),
      solvedByRole: actor.role === 'admin' ? 'admin' : 'teacher',
      solvedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: actor.role === 'admin' ? 'admin' : 'teacher',
      action: 'SOLVE_DOUBT',
      targetSummary: `Answered question "${doubt.title}" (${doubt.subject})`,
      classLevel: doubt.classLevel,
      batch: doubt.batch,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `doubts/${doubt.id}`);
  }
}

export async function deleteDoubtQuestion(doubtId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'doubts', doubtId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `doubts/${doubtId}`);
  }
}

export async function fetchDoubtsForAdmin(): Promise<DoubtQuestion[]> {
  try {
    const snap = await getDocs(query(collection(db, 'doubts'), limit(150)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DoubtQuestion, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'doubts');
  }
}

export async function fetchDoubtsForTeacher(
  assignedClasses: ClassLevel[],
  assignedSubjects: string[]
): Promise<DoubtQuestion[]> {
  if (assignedClasses.length === 0 || assignedSubjects.length === 0) return [];
  try {
    const map = new Map<string, DoubtQuestion>();
    for (const cls of assignedClasses) {
      for (const subj of assignedSubjects) {
        const snap = await getDocs(
          query(
            collection(db, 'doubts'),
            where('classLevel', '==', cls),
            where('subject', '==', subj),
            limit(60)
          )
        );
        snap.docs.forEach((d) =>
          map.set(d.id, { id: d.id, ...(d.data() as Omit<DoubtQuestion, 'id'>) })
        );
      }
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0)
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'doubts');
  }
}

export async function fetchDoubtsForStudent(classLevel: ClassLevel): Promise<DoubtQuestion[]> {
  try {
    const snap = await getDocs(
      query(collection(db, 'doubts'), where('classLevel', '==', classLevel), limit(100))
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<DoubtQuestion, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'doubts');
  }
}

// ── Topper Celebration Pics ───────────────────────────────────────────────────
export async function uploadTopperPhotoToStorage(file: File): Promise<string> {
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storagePath = `toppers/${safeName}`;
  const fileRef = ref(storage, storagePath);
  try {
    await uploadBytes(fileRef, file);
    return await getDownloadURL(fileRef);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `storage/upload-failed: Photo upload failed (${msg}). Enable Firebase Storage, pick a built-in photo, or paste an https:// image link.`
    );
  }
}

export async function createTopperCelebration(params: {
  studentName: string;
  classLabel: string;
  achievement: string;
  caption?: string;
  photoUrl: string;
  featured?: boolean;
  actor: UserAccount;
}): Promise<string> {
  const topperId = makeSafeId('top');
  try {
    await setDoc(doc(db, 'topperCelebrations', topperId), {
      studentName: params.studentName.trim().slice(0, 100),
      classLabel: params.classLabel.trim().slice(0, 60),
      achievement: params.achievement.trim().slice(0, 120),
      ...(params.caption?.trim() ? { caption: params.caption.trim().slice(0, 300) } : {}),
      photoUrl: params.photoUrl.trim().slice(0, 1000),
      featured: params.featured ?? true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: 'admin',
      action: 'ADD_TOPPER_PIC',
      targetSummary: `Added topper celebration pic for ${params.studentName.trim()} (${params.achievement.trim()})`,
    });
    return topperId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `topperCelebrations/${topperId}`);
  }
}

export async function deleteTopperCelebration(
  item: TopperCelebration,
  actor: UserAccount
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'topperCelebrations', item.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: 'admin',
      action: 'DELETE_TOPPER_PIC',
      targetSummary: `Removed topper celebration pic for ${item.studentName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `topperCelebrations/${item.id}`);
  }
}

export async function fetchTopperCelebrations(): Promise<TopperCelebration[]> {
  try {
    const snap = await getDocs(query(collection(db, 'topperCelebrations'), limit(40)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TopperCelebration, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'topperCelebrations');
  }
}

// ── Teacher Showcase Profiles (Photo, Qualification & Experience) ─────────────
export async function uploadTeacherPhotoToStorage(file: File): Promise<string> {
  const safeName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storagePath = `teachers/${safeName}`;
  const fileRef = ref(storage, storagePath);
  try {
    await uploadBytes(fileRef, file);
    return await getDownloadURL(fileRef);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `storage/upload-failed: Photo upload failed (${msg}). Enable Firebase Storage, pick a built-in faculty photo, or paste an https:// image link.`
    );
  }
}

export async function createTeacherShowcase(params: {
  teacherName: string;
  subject: string;
  qualification: string;
  experienceYears: string;
  assignedClasses: ClassLevel[];
  bio?: string;
  photoUrl: string;
  actor: UserAccount;
}): Promise<string> {
  const profileId = makeSafeId('fac');
  try {
    await setDoc(doc(db, 'teacherShowcase', profileId), {
      teacherName: params.teacherName.trim().slice(0, 100),
      subject: params.subject.trim().slice(0, 60),
      qualification: params.qualification.trim().slice(0, 120),
      experienceYears: params.experienceYears.trim().slice(0, 60),
      assignedClasses: params.assignedClasses.slice(0, 5),
      ...(params.bio?.trim() ? { bio: params.bio.trim().slice(0, 300) } : {}),
      photoUrl: params.photoUrl.trim().slice(0, 1000),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: 'admin',
      action: 'ADD_TEACHER_PIC',
      targetSummary: `Added faculty profile for ${params.teacherName.trim()} (${params.subject.trim()})`,
    });
    return profileId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teacherShowcase/${profileId}`);
  }
}

export async function updateTeacherShowcase(
  item: TeacherShowcase,
  updates: {
    teacherName: string;
    subject: string;
    qualification: string;
    experienceYears: string;
    assignedClasses: ClassLevel[];
    bio?: string;
    photoUrl: string;
  },
  actor: UserAccount
): Promise<void> {
  try {
    await updateDoc(doc(db, 'teacherShowcase', item.id), {
      teacherName: updates.teacherName.trim().slice(0, 100),
      subject: updates.subject.trim().slice(0, 60),
      qualification: updates.qualification.trim().slice(0, 120),
      experienceYears: updates.experienceYears.trim().slice(0, 60),
      assignedClasses: updates.assignedClasses.slice(0, 5),
      bio: (updates.bio || '').trim().slice(0, 300),
      photoUrl: updates.photoUrl.trim().slice(0, 1000),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: 'admin',
      action: 'UPDATE_TEACHER_PIC',
      targetSummary: `Updated faculty profile for ${updates.teacherName.trim()}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teacherShowcase/${item.id}`);
  }
}

export async function deleteTeacherShowcase(
  item: TeacherShowcase,
  actor: UserAccount
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'teacherShowcase', item.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: 'admin',
      action: 'DELETE_TEACHER_PIC',
      targetSummary: `Removed faculty profile for ${item.teacherName}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teacherShowcase/${item.id}`);
  }
}

export async function fetchTeacherShowcaseForAdmin(): Promise<TeacherShowcase[]> {
  try {
    const snap = await getDocs(query(collection(db, 'teacherShowcase'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherShowcase, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teacherShowcase');
  }
}

export async function fetchTeacherShowcaseForStudent(
  classLevel: ClassLevel
): Promise<TeacherShowcase[]> {
  try {
    const snap = await getDocs(
      query(
        collection(db, 'teacherShowcase'),
        where('assignedClasses', 'array-contains', classLevel),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<TeacherShowcase, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'teacherShowcase');
  }
}

// ── Course Batches & Price Allotment ──────────────────────────────────────────
export async function fetchBatchesPublic(): Promise<ManagedBatch[]> {
  try {
    const snap = await getDocs(query(collection(db, 'batches'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ManagedBatch, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'batches');
  }
}

export async function fetchBatchesForAdmin(): Promise<ManagedBatch[]> {
  try {
    const snap = await getDocs(query(collection(db, 'batches'), limit(100)));
    return snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ManagedBatch, 'id'>) }))
      .sort((a, b) => (b.createdAt?.toMillis() ?? 0) - (a.createdAt?.toMillis() ?? 0));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'batches');
  }
}

export async function createCourseBatch(params: {
  id?: string;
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
  actor: UserAccount;
}): Promise<string> {
  const safeCustomId = params.id && /^[a-zA-Z0-9_-]{1,128}$/.test(params.id) ? params.id : '';
  const batchId = safeCustomId || makeSafeId('batch');
  const cleanTitle = params.title.trim().slice(0, 100);
  const cleanSubjects = params.subjects
    .map((s) => s.trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 10);
  const cleanMonthly = Math.max(0, Math.min(500000, Math.round(Number(params.monthlyFee) || 0)));
  const cleanAnnual = Math.max(0, Math.min(1000000, Math.round(Number(params.annualFee) || 0)));

  try {
    await setDoc(doc(db, 'batches', batchId), {
      classLevel: params.classLevel,
      title: cleanTitle,
      subtitle: params.subtitle.trim().slice(0, 160),
      subjects: cleanSubjects.length > 0 ? cleanSubjects : ['Mathematics'],
      timing: params.timing.trim().slice(0, 80),
      mode: params.mode,
      monthlyFee: cleanMonthly,
      annualFee: cleanAnnual,
      ...(params.highlight?.trim()
        ? { highlight: params.highlight.trim().slice(0, 60) }
        : {}),
      isActive: Boolean(params.isActive),
      createdByUid: params.actor.uid,
      createdByName: params.actor.name.slice(0, 100),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: 'admin',
      action: 'CREATE_BATCH',
      targetSummary: `Created batch "${cleanTitle}" (Class ${params.classLevel} · ₹${cleanMonthly}/mo · ₹${cleanAnnual}/yr)`,
      classLevel: params.classLevel,
      batch: cleanTitle,
    });
    return batchId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `batches/${batchId}`);
  }
}

export async function updateCourseBatch(
  batch: ManagedBatch,
  updates: {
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
  },
  actor: UserAccount
): Promise<void> {
  const cleanTitle = updates.title.trim().slice(0, 100);
  const cleanSubjects = updates.subjects
    .map((s) => s.trim().slice(0, 100))
    .filter(Boolean)
    .slice(0, 10);
  const cleanMonthly = Math.max(0, Math.min(500000, Math.round(Number(updates.monthlyFee) || 0)));
  const cleanAnnual = Math.max(0, Math.min(1000000, Math.round(Number(updates.annualFee) || 0)));

  try {
    await updateDoc(doc(db, 'batches', batch.id), {
      classLevel: updates.classLevel,
      title: cleanTitle,
      subtitle: updates.subtitle.trim().slice(0, 160),
      subjects: cleanSubjects.length > 0 ? cleanSubjects : ['Mathematics'],
      timing: updates.timing.trim().slice(0, 80),
      mode: updates.mode,
      monthlyFee: cleanMonthly,
      annualFee: cleanAnnual,
      highlight: (updates.highlight || '').trim().slice(0, 60),
      isActive: Boolean(updates.isActive),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: 'admin',
      action: 'UPDATE_BATCH',
      targetSummary: `Updated batch "${cleanTitle}" pricing (₹${cleanMonthly}/mo · ₹${cleanAnnual}/yr)`,
      classLevel: updates.classLevel,
      batch: cleanTitle,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `batches/${batch.id}`);
  }
}

export async function deleteCourseBatch(
  batch: ManagedBatch,
  actor: UserAccount
): Promise<void> {
  try {
    await deleteDoc(doc(db, 'batches', batch.id));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: 'admin',
      action: 'DELETE_BATCH',
      targetSummary: `Deleted custom batch "${batch.title}" (Class ${batch.classLevel})`,
      classLevel: batch.classLevel,
      batch: batch.title,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `batches/${batch.id}`);
  }
}

// ── Website Hero Banner Settings ──────────────────────────────────────────────
export async function fetchSiteHeroSettings(): Promise<SiteHeroSettings | null> {
  try {
    const snap = await getDoc(doc(db, 'siteSettings', 'hero'));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<SiteHeroSettings, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'siteSettings/hero');
  }
}

export async function uploadHeroPhotoToStorage(file: File): Promise<string> {
  const safeName = `hero_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
  const storagePath = `toppers/${safeName}`;
  const fileRef = ref(storage, storagePath);
  try {
    await uploadBytes(fileRef, file);
    return await getDownloadURL(fileRef);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `storage/upload-failed: Hero image upload failed (${msg}). Enable Firebase Storage, choose a built-in photo, or paste an https:// image link.`
    );
  }
}

export async function saveSiteHeroSettings(params: {
  photoUrl: string;
  caption: string;
  badgeText: string;
  actor: UserAccount;
}): Promise<void> {
  const cleanPhotoUrl = params.photoUrl.trim().slice(0, 1000);
  if (
    !cleanPhotoUrl.startsWith('https://') &&
    !cleanPhotoUrl.startsWith('/src/assets/images/')
  ) {
    throw new Error(
      'Please upload an image file, select a built-in photo, or paste a valid https:// image URL.'
    );
  }
  const cleanCaption = params.caption.trim().slice(0, 120);
  const cleanBadge = params.badgeText.trim().slice(0, 40);

  try {
    await setDoc(doc(db, 'siteSettings', 'hero'), {
      photoUrl: cleanPhotoUrl,
      caption: cleanCaption,
      badgeText: cleanBadge,
      updatedByUid: params.actor.uid,
      updatedByName: params.actor.name.slice(0, 100),
      updatedAt: serverTimestamp(),
    });
    await logActivity({
      actorUid: params.actor.uid,
      actorName: params.actor.name,
      actorRole: 'admin',
      action: 'UPDATE_HERO_PIC',
      targetSummary: `Updated homepage hero banner photo${cleanCaption ? ` ("${cleanCaption}")` : ''}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'siteSettings/hero');
  }
}

export async function resetSiteHeroSettings(actor: UserAccount): Promise<void> {
  try {
    await deleteDoc(doc(db, 'siteSettings', 'hero'));
    await logActivity({
      actorUid: actor.uid,
      actorName: actor.name,
      actorRole: 'admin',
      action: 'RESET_HERO_PIC',
      targetSummary: 'Reset homepage hero banner photo back to default coaching image',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, 'siteSettings/hero');
  }
}
