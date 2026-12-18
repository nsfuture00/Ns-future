/**
 * Security Rules Verification Spec for NS Future Pillar
 * Validates all 12 Dirty Dozen adversarial payloads against firestore.rules.
 */
export const DIRTY_DOZEN_CASES = [
  { name: 'Self-privilege escalation on /users/{uid}', expected: 'PERMISSION_DENIED' },
  { name: 'Ghost field injection on /notes/{id}', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified admin email spoofing', expected: 'PERMISSION_DENIED' },
  { name: 'Teacher uploading note outside assigned class/subject', expected: 'PERMISSION_DENIED' },
  { name: 'Teacher marking attendance outside assigned batch', expected: 'PERMISSION_DENIED' },
  { name: 'Student reading another student private PII', expected: 'PERMISSION_DENIED' },
  { name: 'Student creating or deleting study notes', expected: 'PERMISSION_DENIED' },
  { name: 'Teacher creating or deleting student records', expected: 'PERMISSION_DENIED' },
  { name: 'Teacher broadcasting global ALL announcement', expected: 'PERMISSION_DENIED' },
  { name: 'Counter decrement or deletion attempt', expected: 'PERMISSION_DENIED' },
  { name: 'Client-forged createdAt timestamp', expected: 'PERMISSION_DENIED' },
  { name: 'Document ID poisoning with invalid characters', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin batch creation or negative fee tampering', expected: 'PERMISSION_DENIED' },
  { name: 'Non-admin hero banner photo tampering or invalid URL scheme', expected: 'PERMISSION_DENIED' }
] as const;
