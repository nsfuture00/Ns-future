import { readSheet } from 'read-excel-file/browser';
import writeXlsxFile from 'write-excel-file/browser';
import { getBatchNamesForClass, type CatalogBatchView } from '../config/instituteConfig';
import type { AttendanceRecord, ClassLevel, StudentWithContact } from '../types/portal';

const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789';

export function getTodayLocalDate(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateReadablePassword(length = 8): string {
  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  let out = '';
  for (let i = 0; i < length; i++) {
    out += PASSWORD_CHARS[bytes[i] % PASSWORD_CHARS.length];
  }
  return out;
}

export function formatStudentId(classLevel: ClassLevel, rollNumber: number): string {
  return `NSFP-${classLevel}-${String(rollNumber).padStart(3, '0')}`;
}

export function formatTeacherId(rollNumber: number): string {
  return `NSFP-T-${String(rollNumber).padStart(3, '0')}`;
}

function cleanIdChars(raw: string): string {
  return raw
    .replace(/[\u200B-\u200D\uFEFF]/g, '')
    .replace(/[–—−]/g, '-')
    .replace(/\s+/g, '')
    .trim();
}

export function normalizeFixedId(raw: string): string {
  return cleanIdChars(raw).toUpperCase();
}

export function isValidFixedId(id: string): boolean {
  return /^[A-Z0-9_-]{3,30}$/.test(id);
}

export function studentIdToEmail(studentId: string): string {
  return `${normalizeFixedId(studentId).toLowerCase()}@nsfuturepillar.app`;
}

export function teacherIdToEmail(teacherId: string): string {
  return `${normalizeFixedId(teacherId).toLowerCase()}@nsfuturepillar.app`;
}

export function loginInputToEmail(input: string): string {
  const cleaned = cleanIdChars(input);
  if (cleaned.includes('@')) {
    return cleaned.toLowerCase();
  }
  return `${cleaned.toLowerCase()}@nsfuturepillar.app`;
}

export interface BulkStudentRow {
  name: string;
  parentName: string;
  phone: string;
  classLevel: ClassLevel;
  batch: string;
  customStudentId?: string;
  customPassword?: string;
}

function normalizeClassLevel(raw: string): ClassLevel | null {
  const match = String(raw || '').trim().match(/(10|6|7|8|9)/);
  if (!match) return null;
  return match[1] as ClassLevel;
}

function parseCsvLines(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];
    if (ch === '"') {
      if (inQuotes && next === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      row.push(current.trim());
      current = '';
    } else if ((ch === '\n' || ch === '\r') && !inQuotes) {
      if (ch === '\r' && next === '\n') i++;
      row.push(current.trim());
      if (row.some((cell) => cell.length > 0)) {
        rows.push(row);
      }
      row = [];
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.length > 0 || row.length > 0) {
    row.push(current.trim());
    if (row.some((cell) => cell.length > 0)) {
      rows.push(row);
    }
  }
  return rows;
}

export async function parseBulkStudentFile(
  file: File,
  catalogBatches?: CatalogBatchView[]
): Promise<BulkStudentRow[]> {
  const ext = file.name.split('.').pop()?.toLowerCase();
  let rawRows: string[][] = [];

  if (ext === 'csv') {
    const text = await file.text();
    rawRows = parseCsvLines(text);
  } else {
    const sheetData = await readSheet(file);
    rawRows = sheetData.map((r) => r.map((c) => (c == null ? '' : String(c).trim())));
  }

  if (rawRows.length < 2) {
    throw new Error('The uploaded file must include a header row and at least one student row.');
  }

  const headers = rawRows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));
  const findCol = (aliases: string[], fallbackIdx: number) => {
    const idx = headers.findIndex((h) => aliases.some((a) => h.includes(a)));
    return idx >= 0 ? idx : fallbackIdx;
  };

  const findOptionalCol = (aliases: string[]) => {
    return headers.findIndex((h) => aliases.some((a) => h.includes(a)));
  };

  const nameIdx = findCol(['studentname', 'name'], 0);
  const parentIdx = findCol(['parent', 'father', 'mother', 'guardian'], 1);
  const phoneIdx = findCol(['phone', 'mobile', 'whatsapp', 'contact'], 2);
  const classIdx = findCol(['class', 'grade', 'std'], 3);
  const batchIdx = findCol(['batch', 'track'], 4);
  const studentIdIdx = findOptionalCol(['studentid', 'loginid', 'fixedid', 'userid', 'rollid']);
  const passwordIdx = findOptionalCol(['password', 'passcode', 'pass']);

  const parsed: BulkStudentRow[] = [];
  for (let i = 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    const name = (row[nameIdx] || '').trim().slice(0, 100);
    if (!name) continue;
    const parentName = (row[parentIdx] || '').trim().slice(0, 100);
    const rawPhone = (row[phoneIdx] || '').trim().slice(0, 20);
    const phone = rawPhone.length >= 7 ? rawPhone : '';
    const cls = normalizeClassLevel(row[classIdx] || '10') || '10';
    const validBatches = getBatchNamesForClass(cls, catalogBatches);
    const rawBatch = (row[batchIdx] || '').trim();
    const matchedBatch =
      validBatches.find((b) => b.toLowerCase() === rawBatch.toLowerCase()) ||
      validBatches[0];

    const rawId = studentIdIdx >= 0 ? normalizeFixedId(row[studentIdIdx] || '') : '';
    const customStudentId = rawId && isValidFixedId(rawId) ? rawId : undefined;
    const rawPass = passwordIdx >= 0 ? (row[passwordIdx] || '').trim() : '';
    const customPassword = rawPass.length >= 6 ? rawPass : undefined;

    parsed.push({
      name,
      parentName,
      phone,
      classLevel: cls,
      batch: matchedBatch,
      customStudentId,
      customPassword,
    });
  }

  if (parsed.length === 0) {
    throw new Error('No valid student rows found in the uploaded file.');
  }
  return parsed;
}

export async function downloadBulkTemplateExcel(): Promise<void> {
  const rows = [
    [
      { value: 'Student Name', fontWeight: 'bold' as const },
      { value: 'Parent Name', fontWeight: 'bold' as const },
      { value: 'Phone', fontWeight: 'bold' as const },
      { value: 'Class', fontWeight: 'bold' as const },
      { value: 'Batch', fontWeight: 'bold' as const },
      { value: 'Student ID (Optional)', fontWeight: 'bold' as const },
      { value: 'Password (Optional)', fontWeight: 'bold' as const },
    ],
    [
      { value: 'Rohan Sharma' },
      { value: 'Manoj Sharma' },
      { value: '+91 9811122233' },
      { value: '10' },
      { value: 'Class 10 Board Exam Batch' },
      { value: 'ROHAN10' },
      { value: 'rohan@123' },
    ],
    [
      { value: 'Ananya Gupta' },
      { value: 'Kavita Gupta' },
      { value: '' },
      { value: '9' },
      { value: 'Class 9-10 Foundation (Olympiad/NTSE)' },
      { value: '' },
      { value: '' },
    ],
  ];
  await writeXlsxFile(rows).toFile('nsfp-bulk-student-template.xlsx');
}

export async function exportStudentsExcel(students: StudentWithContact[]): Promise<void> {
  const rows = [
    [
      { value: 'Student ID', fontWeight: 'bold' as const },
      { value: 'Student Name', fontWeight: 'bold' as const },
      { value: 'Class', fontWeight: 'bold' as const },
      { value: 'Batch', fontWeight: 'bold' as const },
      { value: 'Parent Name', fontWeight: 'bold' as const },
      { value: 'Phone', fontWeight: 'bold' as const },
      { value: 'Portal Email', fontWeight: 'bold' as const },
      { value: 'Status', fontWeight: 'bold' as const },
    ],
    ...students.map((s) => [
      { value: s.studentId },
      { value: s.name },
      { value: `Class ${s.classLevel}` },
      { value: s.batch },
      { value: s.parentName || '-' },
      { value: s.phone || '-' },
      { value: s.email || studentIdToEmail(s.studentId) },
      { value: s.blocked ? 'Blocked' : 'Active' },
    ]),
  ];
  await writeXlsxFile(rows).toFile(
    `nsfp-students-list-${getTodayLocalDate()}.xlsx`
  );
}

export async function exportBulkCredentialsExcel(
  created: { studentId: string; name: string; classLevel: string; batch: string; password: string }[]
): Promise<void> {
  const rows = [
    [
      { value: 'Student ID', fontWeight: 'bold' as const },
      { value: 'Student Name', fontWeight: 'bold' as const },
      { value: 'Class', fontWeight: 'bold' as const },
      { value: 'Batch', fontWeight: 'bold' as const },
      { value: 'Temporary Password', fontWeight: 'bold' as const },
    ],
    ...created.map((c) => [
      { value: c.studentId },
      { value: c.name },
      { value: `Class ${c.classLevel}` },
      { value: c.batch },
      { value: c.password },
    ]),
  ];
  await writeXlsxFile(rows).toFile(
    `nsfp-new-student-credentials-${getTodayLocalDate()}.xlsx`
  );
}

export async function exportAttendanceExcel(
  records: AttendanceRecord[],
  label = 'attendance'
): Promise<void> {
  const rows = [
    [
      { value: 'Date', fontWeight: 'bold' as const },
      { value: 'Student ID', fontWeight: 'bold' as const },
      { value: 'Student Name', fontWeight: 'bold' as const },
      { value: 'Class', fontWeight: 'bold' as const },
      { value: 'Batch', fontWeight: 'bold' as const },
      { value: 'Status', fontWeight: 'bold' as const },
      { value: 'Marked By', fontWeight: 'bold' as const },
    ],
    ...records.map((r) => [
      { value: r.date },
      { value: r.studentDocId },
      { value: r.studentName },
      { value: `Class ${r.classLevel}` },
      { value: r.batch },
      { value: r.status === 'present' ? 'Present' : 'Absent' },
      { value: r.markedByName },
    ]),
  ];
  await writeXlsxFile(rows).toFile(
    `nsfp-${label}-${getTodayLocalDate()}.xlsx`
  );
}
