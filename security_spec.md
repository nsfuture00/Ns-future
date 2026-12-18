# NS Future Pillar — Security Specification & Threat Model

## 1. Data Invariants
1. **Strict Role Separation**: Only the Admin (`sandeepofficialvlog01@gmail.com` or an Admin-promoted active admin doc) can create, modify, block, or delete accounts in `/users`, `/students`, `/teachers`, and `/counters`.
2. **Non-Reusable Roll Numbers**: `/counters/{counterId}` only increments monotonically (`incoming().lastRoll >= existing().lastRoll`) and cannot be deleted.
3. **PII Isolation**: Parent phone numbers and names reside in `/students/{studentId}/private/contact`, readable only by Admin and the owning Student. Teachers can read `/students/{studentId}` only for their `assignedBatches`.
4. **Teacher Batch & Subject Confinement**: Teachers can create/edit/delete notes only for their `assignedClasses` and `assignedSubjects`, and can mark attendance, post class links, or post batch announcements only for their `assignedBatches`.
5. **Student Read-Only Class Isolation**: Students can read only notes for their `studentClass`, class links for their `batch`, announcements for `'ALL'` or their `batch`, and their own attendance records (`studentUid == request.auth.uid`). Students have zero write permissions except clearing `mustChangePassword` on their own `/users/{uid}` document after updating their password.
6. **Immutable Audit Trail**: `/activityLogs` is append-only (`allow update: if false`) and readable only by Admin.
7. **Admin-Only Batch & Fee Allotment**: Only the Admin can create, edit, or delete coaching batches and allot fee pricing in `/batches/{batchId}`, with strict numeric bounds (`monthlyFee: 0..500000`, `annualFee: 0..1000000`).
8. **Admin-Only Site Hero Banner**: Only the Admin can update or reset `/siteSettings/hero`, and `photoUrl` must use `https://` or local `/src/assets/images/`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Self-Privilege Escalation**: Student sends `PATCH /users/{uid}` with `{ role: "admin" }` -> Rejected by `affectedKeys().hasOnly(['mustChangePassword', 'updatedAt'])`.
2. **Ghost Field Injection**: Teacher sends `POST /notes/{id}` with extra field `{ verifiedOverride: true }` -> Rejected by `data.keys().hasOnly(...)`.
3. **Unverified Admin Email Spoof**: Request with unverified email matching admin (`email_verified: false`) -> Rejected by `request.auth.token.email_verified == true`.
4. **Cross-Class Note Upload by Teacher**: Class 6 Math teacher attempts `POST /notes/{id}` for `classLevel: "10", subject: "Physics"` -> Rejected by `classLevel in userDoc().assignedClasses && subject in userDoc().assignedSubjects`.
5. **Cross-Batch Attendance Tampering**: Teacher attempts `POST /attendance/{id}` for a batch not in `assignedBatches` -> Rejected.
6. **Student Reading Teacher/Admin PII**: Student attempts `GET /students/{otherId}/private/contact` -> Rejected by `uid == request.auth.uid`.
7. **Student Uploading Notes**: Student attempts `POST /notes/{id}` -> Rejected (only Admin or active Teacher allowed).
8. **Teacher Creating/Deleting Students**: Teacher attempts `POST /students/{id}` or `DELETE /students/{id}` -> Rejected (`isAdmin()` required).
9. **Teacher Posting Global Announcement**: Teacher attempts `POST /announcements/{id}` with `targetBatch: "ALL"` -> Rejected (`incoming().targetBatch != 'ALL'`).
10. **Counter Rollback**: Admin/attacker attempts `PATCH /counters/class_10` with lower `lastRoll` -> Rejected (`incoming().lastRoll >= existing().lastRoll`).
11. **Timestamp Forgery**: Caller sends past/future `createdAt` instead of `serverTimestamp()` -> Rejected (`incoming().createdAt == request.time`).
12. **ID Poisoning**: Caller attempts write to `/notes/` with 500-char or invalid-char document ID -> Rejected by `isValidId()`.
13. **Unauthorized Batch & Fee Tampering**: Student or Teacher attempts `POST /batches/{id}` or negative fee values -> Rejected (`isAdmin()` + fee range validation).
14. **Non-Admin Hero Image Tampering**: Non-admin or `javascript:` URL write to `/siteSettings/hero` -> Rejected (`isAdmin()` + URL regex validation).
