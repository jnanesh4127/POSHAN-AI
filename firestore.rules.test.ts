/**
 * POSHAN AI — Security Rules Unit Specification (Dirty Dozen Verification)
 * Validates that adversarial payloads violate security invariants and are rejected.
 */

export interface DirtyDozenCase {
  id: number;
  name: string;
  collection: string;
  operation: 'create' | 'update' | 'get' | 'list' | 'delete';
  expected: 'PERMISSION_DENIED';
  payload?: Record<string, unknown>;
  reason: string;
}

export const DIRTY_DOZEN_CASES: DirtyDozenCase[] = [
  {
    id: 1,
    name: 'Role Self-Escalation on Signup',
    collection: 'users/attacker_uid',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'attacker_uid', role: 'admin', name: 'Attacker', email: 'attacker@example.com' },
    reason: 'Non-bootstrapped user creation requires incoming().role == "parent".'
  },
  {
    id: 2,
    name: 'Role Mutation on Profile Update',
    collection: 'users/worker_uid',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { role: 'admin' },
    reason: 'Non-admin owners cannot include role in affectedKeys().'
  },
  {
    id: 3,
    name: 'Ghost Field Shadow Update',
    collection: 'children/child_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { isVerifiedByGov: true },
    reason: 'isValidChild() enforces hasOnly() and rejects unknown shadow fields.'
  },
  {
    id: 4,
    name: 'Unverified Email Spoof',
    collection: 'centres/centre_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isVerified() mandates request.auth.token.email_verified == true.'
  },
  {
    id: 5,
    name: 'Cross-Parent Child Read',
    collection: 'children/child_of_parent_a',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Parent reads require existing().parentId == request.auth.uid.'
  },
  {
    id: 6,
    name: 'Cross-Centre Worker Read',
    collection: 'children/child_of_centre_2',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
    reason: 'Worker reads enforce isWorkerForCentre(existing().centreId).'
  },
  {
    id: 7,
    name: 'Unscoped List Query',
    collection: 'children',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    reason: 'allow list evaluates resource.data.parentId / workerIds / createdBy directly.'
  },
  {
    id: 8,
    name: 'Orphaned Growth Record',
    collection: 'growth_records/rec_orphan',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { recordId: 'rec_orphan', childId: 'missing_child_999' },
    reason: 'exists(/databases/.../children/$(incoming().childId)) fails for missing child.'
  },
  {
    id: 9,
    name: 'Timestamp Forgery',
    collection: 'children/child_forge',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
    reason: 'incoming().createdAt == request.time rejects client-supplied timestamps.'
  },
  {
    id: 10,
    name: 'ID Poisoning',
    collection: `children/${'a'.repeat(500)}`,
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'isValidId() enforces <= 128 chars and ^[a-zA-Z0-9_\\-]+$.'
  },
  {
    id: 11,
    name: 'Consent Bypass on Food Analysis',
    collection: 'food_analyses/fa_no_consent',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    reason: 'create enforces get(.../children/$(childId)).data.consentStatus == "granted".'
  },
  {
    id: 12,
    name: 'Audit Log Tampering',
    collection: 'audit_logs/log_1',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    reason: 'audit_logs update and delete are unconditionally false.'
  }
];
