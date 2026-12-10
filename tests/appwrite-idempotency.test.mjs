import test from 'node:test';
import assert from 'node:assert/strict';

import {
  normalizePhoneInt,
  normalizePhoneString,
  validatePhoneField,
} from '../src/utils/phoneUtils.js';
import {
  isAppwriteConflictError,
  makeDeterministicRowId,
  sanitizeEmail,
} from '../src/utils/appwriteIdempotency.js';
import { createUserProfileOps } from '../src/services/auth/userProfileCore.js';
import {
  clearGamificationFlightCaches,
  getOrInitChallengeProgress,
  getOrInitDailyMissions,
  getOrInitGameStats,
  unlockAchievementIdempotent,
  upsertBatchGameSettingsIdempotent,
} from '../src/services/gamification/gamificationCore.js';
import {
  normalizePhoneInt as serverNormalizePhoneInt,
  resolveUserProfileByUserId,
  upsertUserProfileServer,
} from '../functions/user-manage/src/idempotencyUtils.js';
import BatchMemberRepository from '../functions/user-manage/src/repositories/batchMemberRepository.js';
import { bulkUpdateMonthlyAttendanceStats } from '../functions/user-manage/src/statsHelper.js';
import { wrapClientWithTimeoutAndRetry } from '../functions/user-manage/src/utils.js';
import {
  runMarkBatchWithReconciliation,
  unwrapFunctionExecution,
} from '../src/services/attendance/attendanceExecutionHelpers.js';

const MockQuery = {
  equal: (field, values) => ({ type: 'equal', field, values }),
  limit: (n) => ({ type: 'limit', n }),
  offset: (n) => ({ type: 'offset', n }),
  select: (fields) => ({ type: 'select', fields }),
};

function matchesQueries(row, queries = []) {
  for (const rawQ of queries) {
    let q = rawQ;
    if (typeof rawQ === 'string') {
      try {
        q = JSON.parse(rawQ);
      } catch {
        continue;
      }
    }
    if (q && (q.type === 'equal' || q.method === 'equal')) {
      const field = q.field || q.attribute;
      const expected = Array.isArray(q.values) ? q.values : [q.values];
      if (!expected.includes(row[field])) return false;
    }
  }
  return true;
}

function make409Error(message = 'Document already exists', type = 'document_already_exists') {
  const err = new Error(message);
  err.code = 409;
  err.type = type;
  return err;
}

// ── 1. Phone Normalization Tests ──────────────────────────────────────────────

test('normalizePhoneInt handles valid formats and rejects bad lengths/prefixes', () => {
  assert.equal(normalizePhoneInt('+919403539857'), 9403539857);
  assert.equal(normalizePhoneInt('+91 94035-39857'), 9403539857);
  assert.equal(normalizePhoneInt('919403539857'), 9403539857);
  assert.equal(normalizePhoneInt('09403539857'), 9403539857);
  assert.equal(normalizePhoneInt(9876543210), 9876543210);
  assert.equal(normalizePhoneInt('6000000001'), 6000000001);

  // Reject invalid lengths & prefixes
  assert.equal(normalizePhoneInt('987654321'), null); // 9 digits
  assert.equal(normalizePhoneInt('9198765432101'), null); // 13 digits
  assert.equal(normalizePhoneInt('5876543210'), null); // starts with 5
  assert.equal(normalizePhoneInt(''), null);
  assert.equal(normalizePhoneInt(null), null);

  assert.equal(normalizePhoneString('+91 9403539857'), '9403539857');
  assert.equal(normalizePhoneString('12345'), '');
  assert.equal(validatePhoneField('+919876543210'), true);
  assert.equal(typeof validatePhoneField('987654321'), 'string');

  // Server helper parity
  assert.equal(serverNormalizePhoneInt('+919403539857'), 9403539857);
  assert.equal(serverNormalizePhoneInt('123456789'), null);
});

// ── 2. Deterministic IDs & Conflict Utilities ─────────────────────────────────

test('makeDeterministicRowId always fits Appwrite 36-char constraint cleanly', () => {
  const id1 = makeDeterministicRowId('gs', 'user_1234567890abcdefghij', 'batch_1234567890abcdefghij');
  const id2 = makeDeterministicRowId('gs', 'user_1234567890abcdefghij', 'batch_1234567890abcdefghij');
  const id3 = makeDeterministicRowId('ms', 'user_other', 'batch_other', '2026-11');

  assert.equal(id1, id2);
  assert.notEqual(id1, id3);
  assert.ok(id1.length <= 36);
  assert.ok(/^[a-zA-Z0-9_-]+$/.test(id1));

  assert.equal(sanitizeEmail('  '), null);
  assert.equal(sanitizeEmail(''), null);
  assert.equal(sanitizeEmail('  test@iti.in '), 'test@iti.in');
  assert.equal(isAppwriteConflictError(make409Error()), true);
});

// ── 3. userProfile Deduplication, Legacy $id Resolution, and 409 Handling ───

test('getOrCreateUserProfile deduplicates concurrent creates & uses deterministic rowId = userId', async () => {
  const rows = [];
  let createCalls = 0;

  const mockDb = {
    async listRows({ queries }) {
      const matched = rows.filter((r) => matchesQueries(r, queries));
      return { total: matched.length, rows: matched };
    },
    async getRow({ rowId }) {
      const found = rows.find((r) => r.$id === rowId);
      if (!found) throw new Error('Not found');
      return found;
    },
    async createRow({ rowId, data }) {
      createCalls++;
      await new Promise((r) => setTimeout(r, 15));
      const doc = { $id: rowId, ...data };
      rows.push(doc);
      return doc;
    },
    async updateRow({ rowId, data }) {
      const idx = rows.findIndex((r) => r.$id === rowId);
      rows[idx] = { ...rows[idx], ...data };
      return rows[idx];
    },
  };

  const ops = createUserProfileOps({
    database: mockDb,
    Query: MockQuery,
    getDatabaseId: () => 'itimocktest',
    getCollectionId: () => '66937340001047368f32',
    logger: { warn() {}, error() {} },
  });

  // Prime cache with stale false (simulating prior check before onboarding)
  assert.equal(await ops.getUserProfile('userA'), false);

  const [p1, p2] = await Promise.all([
    ops.getOrCreateUserProfile({ userId: 'userA', userName: 'Alice', email: '', phone: '+919876543210' }),
    ops.getOrCreateUserProfile({ userId: 'userA', userName: 'Alice', email: '', phone: '09876543210' }),
  ]);

  assert.equal(createCalls, 1);
  assert.equal(p1.$id, 'userA');
  assert.equal(p2.$id, 'userA');
  assert.equal(p1.phone, 9876543210);
  assert.equal('email' in rows[0], false); // empty string omitted
  assert.equal(rows.length, 1);
});

test('getOrCreateUserProfile resolves legacy $id !== userId and handles 409 races vs email_unique conflicts', async () => {
  const rows = [
    { $id: 'randomLegacyId_999', userId: 'legacyUser', userName: 'Legacy', email: 'legacy@iti.in' },
    { $id: 'otherUserRow', userId: 'otherUser', userName: 'Other', email: 'taken@iti.in' },
  ];

  const mockDb = {
    async listRows({ queries }) {
      const matched = rows.filter((r) => matchesQueries(r, queries));
      return { total: matched.length, rows: matched };
    },
    async getRow({ rowId }) {
      const found = rows.find((r) => r.$id === rowId);
      if (!found) throw new Error('Not found');
      return found;
    },
    async createRow({ rowId, data }) {
      if (data.userId === 'racedUser') {
        rows.push({ $id: 'externalCreatedId', ...data, userName: 'Winner' });
        throw make409Error('Duplicate userId_unique');
      }
      if (rows.some((r) => data.email && r.email === data.email)) {
        throw make409Error("Document with index 'email_unique' already exists");
      }
      const doc = { $id: rowId, ...data };
      rows.push(doc);
      return doc;
    },
    async updateRow({ rowId, data }) {
      const idx = rows.findIndex((r) => r.$id === rowId);
      rows[idx] = { ...rows[idx], ...data };
      return rows[idx];
    },
  };

  const ops = createUserProfileOps({
    database: mockDb,
    Query: MockQuery,
    getDatabaseId: () => 'itimocktest',
    getCollectionId: () => '66937340001047368f32',
    logger: { warn() {}, error() {} },
  });

  // Legacy user with random $id gets updated by resolved $id rather than re-created
  const savedLegacy = await ops.saveUserProfile('legacyUser', { phone: '919876501234' });
  assert.equal(savedLegacy.$id, 'randomLegacyId_999');
  assert.equal(savedLegacy.phone, 9876501234);

  // Raced create returning 409 for own userId recovers transparently
  const recovered = await ops.getOrCreateUserProfile({ userId: 'racedUser', userName: 'Loser' });
  assert.equal(recovered.$id, 'externalCreatedId');
  assert.equal(recovered.userName, 'Winner');

  // 409 from email_unique owned by another user surfaces clear error
  await assert.rejects(
    () => ops.getOrCreateUserProfile({ userId: 'newUser', email: 'taken@iti.in', userName: 'New' }),
    (err) => err.code === 409 && /email already exists/i.test(err.message)
  );
});

// ── 4. Gamification Deduplication & 409 Recovery ──────────────────────────────

test('getOrInitGameStats and getOrInitDailyMissions deduplicate concurrent init & recover from 409', async () => {
  clearGamificationFlightCaches();

  const statsRows = [];
  let statsCreates = 0;

  const [s1, s2] = await Promise.all([
    getOrInitGameStats({
      studentId: 'stu1',
      batchId: 'batch1',
      findExisting: async (sid, bid) =>
        statsRows.find((r) => r.studentId === sid && r.batchId === bid) || null,
      createRow: async (rowId, data) => {
        statsCreates++;
        await new Promise((r) => setTimeout(r, 10));
        const row = { $id: rowId, ...data };
        statsRows.push(row);
        return row;
      },
      buildNewStats: () => ({ studentId: 'stu1', batchId: 'batch1', xp: 0, coins: 0 }),
    }),
    getOrInitGameStats({
      studentId: 'stu1',
      batchId: 'batch1',
      findExisting: async (sid, bid) =>
        statsRows.find((r) => r.studentId === sid && r.batchId === bid) || null,
      createRow: async () => {
        throw new Error('Should not be called twice');
      },
      buildNewStats: () => ({ studentId: 'stu1', batchId: 'batch1', xp: 0, coins: 0 }),
    }),
  ]);

  assert.equal(statsCreates, 1);
  assert.equal(s1.$id, s2.$id);
  assert.ok(s1.$id.length <= 36);

  // Simulated 409 from external writer on stu2
  const stu2Existing = { $id: 'externalStatsId', studentId: 'stu2', batchId: 'batch1', xp: 50 };
  let findCount = 0;
  const recoveredStats = await getOrInitGameStats({
    studentId: 'stu2',
    batchId: 'batch1',
    findExisting: async () => {
      findCount++;
      return findCount >= 2 ? stu2Existing : null;
    },
    createRow: async () => {
      throw make409Error('unique_student_batch');
    },
    buildNewStats: () => ({ studentId: 'stu2', batchId: 'batch1', xp: 0 }),
  });
  assert.equal(recoveredStats.$id, 'externalStatsId');
  assert.equal(recoveredStats.xp, 50);

  // Daily missions concurrent dedupe & 409 recovery per mission
  const missionRows = [
    { $id: 'preExistingM1', studentId: 'stu3', date: '2026-12-10', missionId: 'm1', claimed: false },
  ];
  let missionCreateAttempts = 0;

  const [mList1, mList2] = await Promise.all([
    getOrInitDailyMissions({
      studentId: 'stu3',
      batchId: 'b1',
      date: '2026-12-10',
      templates: [
        { missionId: 'm1', type: 'questions', label: 'Q', target: 5, rewardXp: 10, rewardCoins: 2 },
        { missionId: 'm2', type: 'xp', label: 'X', target: 20, rewardXp: 15, rewardCoins: 3 },
      ],
      findExistingForDay: async () => [],
      findExistingMission: async (sid, mid, d) =>
        missionRows.find((r) => r.studentId === sid && r.missionId === mid && r.date === d) || null,
      createMissionRow: async (rowId, data) => {
        missionCreateAttempts++;
        await new Promise((r) => setTimeout(r, 10));
        if (data.missionId === 'm1') {
          throw make409Error('unique_student_mission_date');
        }
        const doc = { $id: rowId, ...data };
        missionRows.push(doc);
        return doc;
      },
    }),
    getOrInitDailyMissions({
      studentId: 'stu3',
      batchId: 'b1',
      date: '2026-12-10',
      templates: [],
      findExistingForDay: async () => {
        throw new Error('Should not re-query during single flight');
      },
      findExistingMission: async () => null,
      createMissionRow: async () => null,
    }),
  ]);

  assert.equal(missionCreateAttempts, 2); // sequential m1 (409 recovered) + m2 (created)
  assert.equal(mList1.length, 2);
  assert.equal(mList2.length, 2);
  assert.equal(mList1[0].$id, 'preExistingM1');
  assert.equal(mList1[1].claimed, false);
});

test('unlockAchievementIdempotent, upsertBatchGameSettingsIdempotent, getOrInitChallengeProgress handle 409', async () => {
  clearGamificationFlightCaches();

  const existingAch = { $id: 'achLegacy', studentId: 's1', achievementId: 'xp_100', batchId: 'b1' };
  let achChecks = 0;
  const ach = await unlockAchievementIdempotent({
    studentId: 's1',
    achievementId: 'xp_100',
    batchId: 'b1',
    findExisting: async () => (++achChecks >= 2 ? existingAch : null),
    createRow: async () => {
      throw make409Error('unique_student_ach');
    },
  });
  assert.equal(ach.$id, 'achLegacy');

  let settingsCalls = 0;
  const savedSettings = await upsertBatchGameSettingsIdempotent({
    batchId: 'b1',
    payload: { xp: 10 },
    findExistingId: async () => (++settingsCalls >= 2 ? 'existingSettingsId' : ''),
    createRow: async () => {
      throw make409Error('unique_batch_settings');
    },
    updateRow: async (id, data) => ({ $id: id, ...data }),
  });
  assert.equal(savedSettings.$id, 'existingSettingsId');

  let cpChecks = 0;
  const progress = await getOrInitChallengeProgress({
    studentId: 's1',
    challengeId: 'c1',
    buildDefaults: () => ({ studentId: 's1', challengeId: 'c1', progress: 0, claimed: false }),
    findExisting: async () => (++cpChecks >= 2 ? { $id: 'cpLegacy', progress: 3 } : null),
    createRow: async () => {
      throw make409Error('unique_student_challenge');
    },
  });
  assert.equal(progress.$id, 'cpLegacy');
  assert.equal(progress.progress, 3);
});

// ── 5. Server Helpers: presences, monthlyAttendanceStats, BatchMemberRepository ─

test('Server resolveUserProfileByUserId, upsertUserProfileServer, BatchMemberRepository handle legacy $id and 409', async () => {
  const rows = [
    { $id: 'randomProfileDocId', userId: 'u_legacy', userName: 'Old', email: 'old@iti.in' },
  ];
  const warnings = [];

  const tablesDB = {
    async listRows({ queries }) {
      const matched = rows.filter((r) => matchesQueries(r, queries));
      return { total: matched.length, rows: matched };
    },
    async getRow({ rowId }) {
      const found = rows.find((r) => r.$id === rowId);
      if (!found) throw new Error('404');
      return found;
    },
    async createRow({ rowId, data }) {
      const doc = { $id: rowId, ...data };
      rows.push(doc);
      return doc;
    },
    async updateRow({ rowId, data }) {
      const idx = rows.findIndex((r) => r.$id === rowId);
      rows[idx] = { ...rows[idx], ...data };
      return rows[idx];
    },
  };

  const resolved = await resolveUserProfileByUserId(
    tablesDB,
    'itimocktest',
    'userProfile',
    'u_legacy',
    (m) => warnings.push(m)
  );
  assert.equal(resolved.profile.$id, 'randomProfileDocId');

  const upsertedNew = await upsertUserProfileServer({
    tablesDB,
    databaseId: 'itimocktest',
    tableId: 'userProfile',
    userId: 'u_fresh',
    data: { userName: 'Fresh', email: '  ', phone: '+919876543210' },
  });
  assert.equal(upsertedNew.$id, 'u_fresh');
  assert.equal(upsertedNew.phone, 9876543210);
  assert.equal('email' in upsertedNew, false);

  // Phone mismatch between Auth and userProfile must never block userId resolution or match wrong row
  rows.push({ $id: 'phoneOwnerDoc', userId: 'u_other', phone: 9403167036, email: 'p@iti.in' });
  const notMatchedByPhone = await resolveUserProfileByUserId(
    tablesDB,
    'itimocktest',
    'userProfile',
    'u_phone_diff'
  );
  assert.equal(notMatchedByPhone.profile, null);

  // BatchMemberRepository 409 race recovery
  const memberRows = [];
  let listCount = 0;
  const memberRepo = new BatchMemberRepository(
    undefined,
    'itimocktest',
    'batchStudents'
  );
  memberRepo.tablesDB = {
    async listRows() {
      listCount++;
      return { total: memberRows.length, rows: memberRows };
    },
    async createRow({ data }) {
      // Simulate external concurrent insert winning the race
      memberRows.push({ $id: 'externalMemberId', ...data, status: 'pending' });
      throw make409Error('idx_unique_membership');
    },
    async updateRow({ rowId, data }) {
      return { $id: rowId, ...data };
    },
  };

  const member = await memberRepo.addMember('batch1', 'stu99', { role: 'student' });
  assert.equal(listCount, 2);
  assert.equal(member.$id, 'externalMemberId');
  assert.equal(member.status, 'active');
});

test('bulkUpdateMonthlyAttendanceStats reuses legacy/composite monthlyAttendanceStats $ids cleanly', async () => {
  const upsertedPayloads = [];
  const legacyStatId = '68aefe4551f48a4ce66f1994bee37c59';

  const mockTablesDB = {
    async listRows({ tableId }) {
      if (tableId === 'batchStudents') {
        return { total: 1, rows: [{ userId: 'u_legacy_stats', enrollmentDate: '2026-10-01' }] };
      }
      if (tableId === 'newAttendance') {
        return {
          total: 1,
          rows: [
            {
              userId: 'u_legacy_stats',
              batchId: 'batch1',
              date: '2026-11-10',
              dayType: 'WORKING',
              status: 'present',
              attendanceStatus: 'PRESENT',
            },
          ],
        };
      }
      if (tableId === 'monthlyAttendanceStats') {
        return {
          total: 1,
          rows: [{ $id: legacyStatId, userId: 'u_legacy_stats' }],
        };
      }
      return { total: 0, rows: [] };
    },
    async upsertRows({ tableId, rows }) {
      if (tableId === 'monthlyAttendanceStats') {
        upsertedPayloads.push(...rows);
      }
      return { total: rows.length, rows };
    },
  };

  await bulkUpdateMonthlyAttendanceStats(mockTablesDB, 'batch1', '2026-11', null, null, () => {});

  assert.equal(upsertedPayloads.length, 1);
  assert.equal(upsertedPayloads[0].$id, legacyStatId);
  assert.equal(upsertedPayloads[0].presentDays, 1);
  assert.equal(upsertedPayloads[0].workingDays, 1);
});

// ── 7. Attendance Execution Unwrap, Timeout Reconciliation & Client Timeout ─────

test('unwrapFunctionExecution surfaces Appwrite execution timeout & HTTP errors cleanly', () => {
  assert.throws(
    () =>
      unwrapFunctionExecution(
        {
          status: 'failed',
          responseStatusCode: 500,
          responseBody: '',
          errors: 'Execution timed out.\n',
        },
        'Failed to mark batch attendance'
      ),
    (err) => {
      assert.match(err.message, /Execution timed out/i);
      assert.equal(err.statusCode, 500);
      assert.equal(err.isExecutionTimeout, true);
      assert.equal(err.isRecoverable, true);
      return true;
    }
  );

  assert.throws(
    () =>
      unwrapFunctionExecution(
        {
          status: 'completed',
          responseStatusCode: 400,
          responseBody: JSON.stringify({
            success: false,
            error: 'Only teachers or admins can mark batch attendance',
          }),
        },
        'Failed to mark batch attendance'
      ),
    (err) => {
      assert.equal(err.message, 'Only teachers or admins can mark batch attendance');
      assert.equal(err.statusCode, 400);
      assert.equal(err.isRecoverable, false);
      return true;
    }
  );
});

test('runMarkBatchWithReconciliation reconciles already-saved DB rows after timeout', async () => {
  let statsSyncCalls = 0;
  let createCalls = 0;

  const expectedItems = [
    { userId: 'stu_1', status: 'present', dayType: 'WORKING', attendanceStatus: 'PRESENT' },
    { userId: 'stu_2', status: 'absent', dayType: 'WORKING', attendanceStatus: 'ABSENT', remarks: null },
  ];

  const savedInDb = [
    {
      $id: 'row_stu_1',
      userId: 'stu_1',
      date: '2026-11-04',
      status: 'present',
      dayType: 'WORKING',
      attendanceStatus: 'PRESENT',
      leaveType: null,
      remarks: '',
      verificationStatus: 'VERIFIED',
    },
    {
      $id: 'row_stu_2',
      userId: 'stu_2',
      date: '2026-11-04',
      status: 'absent',
      dayType: 'WORKING',
      attendanceStatus: 'ABSENT',
      leaveType: null,
      remarks: null,
      verificationStatus: 'VERIFIED',
    },
  ];

  const result = await runMarkBatchWithReconciliation({
    batchId: 'batch_1',
    formattedDate: '2026-11-04',
    attendanceData: expectedItems,
    invokeMarkBatch: async () => {
      const err = new Error('Execution timed out.');
      err.statusCode = 500;
      err.isRecoverable = true;
      throw err;
    },
    invokeCreateAttendance: async () => {
      createCalls++;
      return null;
    },
    getBatchAttendanceByDate: async () => ({ documents: savedInDb, total: 2 }),
    recalculateMonthlyStats: async (bId, ym) => {
      assert.equal(bId, 'batch_1');
      assert.equal(ym, '2026-11');
      statsSyncCalls++;
    },
  });

  assert.equal(result.reconciled, true);
  assert.equal(result.success.length, 2);
  assert.equal(createCalls, 0);
  assert.equal(statsSyncCalls, 1);
});

test('runMarkBatchWithReconciliation falls back per-row for missing items and syncs stats', async () => {
  let markCallCount = 0;
  let statsSyncCalls = 0;
  const createdRecords = [];

  const expectedItems = [
    { userId: 'stu_1', status: 'present', dayType: 'WORKING', attendanceStatus: 'PRESENT' },
    { userId: 'stu_2', status: 'present', dayType: 'WORKING', attendanceStatus: 'PRESENT' },
  ];

  const dbDocs = [
    {
      $id: 'row_stu_1',
      userId: 'stu_1',
      date: '2026-11-05',
      status: 'present',
      dayType: 'WORKING',
      attendanceStatus: 'PRESENT',
      leaveType: null,
      remarks: null,
      verificationStatus: 'VERIFIED',
    },
  ];

  const result = await runMarkBatchWithReconciliation({
    batchId: 'batch_1',
    formattedDate: '2026-11-05',
    attendanceData: expectedItems,
    invokeMarkBatch: async (items) => {
      markCallCount++;
      const err = new Error(`Execution timed out on ${items.length} items`);
      err.statusCode = 500;
      err.isRecoverable = true;
      throw err;
    },
    invokeCreateAttendance: async (item, skipStats) => {
      assert.equal(skipStats, true);
      const saved = { ...item, $id: `row_${item.userId}`, verificationStatus: 'VERIFIED' };
      createdRecords.push(saved);
      dbDocs.push(saved);
      return saved;
    },
    getBatchAttendanceByDate: async () => ({ documents: [...dbDocs], total: dbDocs.length }),
    recalculateMonthlyStats: async () => {
      statsSyncCalls++;
    },
    chunkSize: 1,
  });

  assert.equal(markCallCount, 2);
  assert.equal(createdRecords.length, 1);
  assert.equal(createdRecords[0].userId, 'stu_2');
  assert.equal(statsSyncCalls, 1);
  assert.equal(result.reconciled, true);
  assert.equal(result.success.length, 2);
});

test('wrapClientWithTimeoutAndRetry aborts hung requests and retries idempotent operations', async () => {
  let putCalls = 0;
  let uniquePostCalls = 0;

  const mockClient = {
    async call(method, _url, _headers, params) {
      if (method === 'PUT') {
        putCalls++;
        if (putCalls === 1) {
          // Hang longer than timeoutMs to verify timeout + retry
          await new Promise((r) => setTimeout(r, 400));
        }
        return { rows: [{ $id: 'ok' }] };
      }
      if (method === 'POST' && params?.rowId === 'unique()') {
        uniquePostCalls++;
        await new Promise((r) => setTimeout(r, 400));
      }
      return { ok: true };
    },
  };

  wrapClientWithTimeoutAndRetry(mockClient, {
    timeoutMs: 25,
    maxAttempts: 2,
    retryDelayMs: 5,
  });

  const putResult = await mockClient.call('PUT', 'https://example.test/rows', {}, {});
  assert.equal(putCalls, 2);
  assert.deepEqual(putResult, { rows: [{ $id: 'ok' }] });

  await assert.rejects(
    () => mockClient.call('POST', 'https://example.test/rows', {}, { rowId: 'unique()' }),
    /timed out/i
  );
  assert.equal(uniquePostCalls, 1);
});
