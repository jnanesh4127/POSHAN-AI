# POSHAN AI — Security Specification & Threat Model (Phase 0 TDD)

## 1. Data Invariants
1. **Identity & Role Integrity**: A user registering via client SDK may only create their own `users/{userId}` document with `role == 'parent'` and `uid == request.auth.uid`. Self-escalation to `worker` or `admin` is strictly rejected. Only verified Admins (`jnanesh4127@gmail.com` or existing Admin doc) may update user roles or centre assignments.
2. **PII Isolation**: User documents (`email`, `phone`) may only be read by the document owner or an Admin. Child PII (`children/{childId}`) may only be read by an Admin, the Worker assigned to that child's `centreId`, or the Parent whose `uid == child.parentId`.
3. **Consent Gate**: Food image uploads (`food_analyses`) and child data processing require `consentStatus == 'granted'` on the referenced `children/{childId}` document.
4. **Centre Assignment Scope**: Workers can only create, read, and update `children`, `growth_records`, `meal_plans`, `nutrition_alerts`, and `follow_ups` belonging to their assigned `centreId`.
5. **Immutable Audit Trail**: `audit_logs` are append-only (`create` allowed for signed-in verified users matching `actorId == request.auth.uid`; `update` and `delete` are forbidden for all clients including admins).
6. **Temporal Integrity & Path Hardening**: Every document ID must match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), every string has explicit `.size()` bounds, arrays have `.size() <= MAX`, and `createdAt` / `updatedAt` must match `request.time`.
7. **Terminal State Locking**: Once a `nutrition_alerts` document reaches `status == 'resolved'` or a `follow_ups` document reaches `status == 'completed'`, non-admin users cannot re-open or alter it.

## 2. The "Dirty Dozen" Attack Payloads (All Must Return PERMISSION_DENIED)
1. **Role Self-Escalation on Signup**: Parent creates `/users/attackerUid` with `{ role: "admin" }`.
2. **Role Mutation on Profile Update**: Worker updates `/users/workerUid` changing `{ role: "admin" }`.
3. **Ghost Field Shadow Update**: Worker updates `/children/child1` adding `{ isVerifiedByGov: true }`.
4. **Unverified Email Spoof**: Request with `token.email == "jnanesh4127@gmail.com"` and `token.email_verified == false`.
5. **Cross-Parent Child Read**: Parent B attempts `get /children/childOfParentA`.
6. **Cross-Centre Worker Read**: Worker at `centre-2` attempts `get /children/childAtCentre1`.
7. **Unscoped List Query**: Parent attempts `list /children` without `where('parentId', '==', uid)` filter.
8. **Orphaned Growth Record**: Worker creates `/growth_records/g1` referencing non-existent `childId: "fake_child_999"`.
9. **Timestamp Forgery**: Worker creates `/children/c1` with backdated `createdAt` instead of `request.time`.
10. **ID Poisoning**: Attacker writes `/children/${"a".repeat(500)}` exceeding 128-char ID limit.
11. **Consent Bypass on Food Analysis**: Parent creates `/food_analyses/fa1` for a child whose `consentStatus != "granted"`.
12. **Audit Log Tampering**: User or worker attempts `update` or `delete` on `/audit_logs/log1`.
