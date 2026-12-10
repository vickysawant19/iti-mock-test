import { ID, Query, Users } from 'node-appwrite';
import migrateAttendanceFunc from './migrateAttendance.js';
import migrateMonthlyStatsFunc from './migrateMonthlyStats.js';
import {
  updateBatchStatsHelper,
  bulkUpdateBatchStats,
  updateMonthlyAttendanceStatsHelper,
  bulkUpdateMonthlyAttendanceStats,
  verifyBatchMonthlyStatsHelper,
  bulkUpsertDocuments,
  deleteTableRows,
  decrementMonthlyStatsForAttendanceRecords,
  updateIncrementalMonthlyAttendanceStats,
} from './statsHelper.js';
import PermissionPolicy from './policies/permissionPolicy.js';
import { makeDeterministicHashId } from './idempotencyUtils.js';

const BATCH_COLLECTION_ID = process.env.BATCH_COLLECTION_ID || '66936df000108d8e2364';
const BATCH_STUDENTS_COLLECTION_ID = process.env.BATCH_STUDENTS_COLLECTION_ID || 'batchStudents';
const HOLIDAY_DAYS_COLLECTION_ID = process.env.HOLIDAY_DAYS_COLLECTION_ID || 'holidayDays';
const STAFF_LABELS = new Set(['teacher', 'admin', 'instructor', 'staff']);

const normalizeAttendanceDate = (rawDate) => {
  if (rawDate === null || rawDate === undefined) {
    throw new Error('Invalid attendance date format; expected YYYY-MM-DD');
  }
  const str = rawDate instanceof Date
    ? rawDate.toISOString().slice(0, 10)
    : String(rawDate).trim();
  const match = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) {
    throw new Error(`Invalid attendance date "${str}"; expected YYYY-MM-DD`);
  }
  const [, ys, ms, ds] = match;
  const y = Number(ys);
  const m = Number(ms);
  const d = Number(ds);
  const check = new Date(Date.UTC(y, m - 1, d));
  if (
    check.getUTCFullYear() !== y ||
    check.getUTCMonth() + 1 !== m ||
    check.getUTCDate() !== d
  ) {
    throw new Error(`Invalid calendar date "${match[0]}"`);
  }
  return `${ys}-${ms}-${ds}`;
};

const getEnrollmentDateStr = (raw) => {
  if (!raw) return null;
  const m = String(raw).trim().match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? m[1] : null;
};

const isDuplicateConflictError = (err) =>
  err?.code === 409 ||
  err?.type === 'document_already_exists' ||
  err?.type === 'row_already_exists' ||
  /already exists|duplicate|unique/i.test(err?.message || '');

const fetchAllTableRows = async (tablesDB, DB_ID, tableId, baseQueries = []) => {
  const PAGE_SIZE = 500;
  const allRows = [];
  let offset = 0;
  while (true) {
    const res = await tablesDB.listRows({
      databaseId: DB_ID,
      tableId,
      queries: [...baseQueries, Query.limit(PAGE_SIZE), Query.offset(offset)],
    });
    const rows = res?.rows || res?.documents || [];
    allRows.push(...rows);
    if (rows.length < PAGE_SIZE) break;
    offset += rows.length;
  }
  return allRows;
};

const getBatchContext = async (tablesDB, DB_ID, batchId, fallbackTeamId = null) => {
  let batchDoc = null;
  if (batchId) {
    batchDoc = await tablesDB.getRow({
      databaseId: DB_ID,
      tableId: BATCH_COLLECTION_ID,
      rowId: batchId,
    }).catch(() => null);
  }
  return {
    batchDoc,
    teamId: fallbackTeamId || batchDoc?.teamId || null,
    teacherId: batchDoc?.teacherId || null,
  };
};

const getBatchTeamPermissions = async (tablesDB, DB_ID, batchId, fallbackTeamId = null, studentId = null) => {
  const { teamId } = await getBatchContext(tablesDB, DB_ID, batchId, fallbackTeamId);
  return PermissionPolicy.attendance(teamId, studentId);
};

const getBatchStudentMap = async (tablesDB, DB_ID, batchId) => {
  const bsRows = await fetchAllTableRows(tablesDB, DB_ID, BATCH_STUDENTS_COLLECTION_ID, [
    Query.equal('batchId', batchId),
  ]).catch(() => []);

  const enrollmentMap = new Map();
  const studentSet = new Set();
  bsRows.forEach((row) => {
    if (!row?.studentId) return;
    const cleanId = String(row.studentId).trim();
    studentSet.add(cleanId);
    const ed = getEnrollmentDateStr(row.enrollmentDate || row.joinedAt);
    if (ed) enrollmentMap.set(cleanId, ed);
  });
  return { enrollmentMap, studentSet };
};

const isBatchHoliday = async (tablesDB, DB_ID, batchId, formattedDate) => {
  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId: HOLIDAY_DAYS_COLLECTION_ID,
    queries: [
      Query.equal('batchId', batchId),
      Query.equal('date', formattedDate),
      Query.limit(1),
    ],
  }).catch(() => ({ rows: [], documents: [] }));
  const rows = res?.rows || res?.documents || [];
  return rows.length > 0;
};

const getBatchHolidayDateSet = async (tablesDB, DB_ID, batchId, dates) => {
  const uniqueDates = Array.from(new Set(dates.filter(Boolean)));
  if (uniqueDates.length === 0) return new Set();
  const holidaySet = new Set();
  for (let i = 0; i < uniqueDates.length; i += 100) {
    const chunk = uniqueDates.slice(i, i + 100);
    const rows = await fetchAllTableRows(tablesDB, DB_ID, HOLIDAY_DAYS_COLLECTION_ID, [
      Query.equal('batchId', batchId),
      Query.equal('date', chunk),
    ]).catch(() => []);
    rows.forEach((h) => {
      if (h?.date) holidaySet.add(String(h.date).trim().slice(0, 10));
    });
  }
  return holidaySet;
};

const findExistingAttendanceRow = async (tablesDB, DB_ID, tableId, userId, batchId, formattedDate) => {
  const res = await tablesDB.listRows({
    databaseId: DB_ID,
    tableId,
    queries: [
      Query.equal('userId', userId),
      Query.equal('batchId', batchId),
      Query.equal('date', formattedDate),
      Query.limit(1),
    ],
  });
  const rows = res?.rows || res?.documents || [];
  return rows[0] || null;
};

const createCallerGuard = (req, client) => {
  const callerId = String(req?.headers?.['x-appwrite-user-id'] || '').trim();
  let cachedUser = undefined;

  const requireAuthenticated = () => {
    if (!callerId) {
      throw new Error('Authentication required for attendance actions');
    }
    return callerId;
  };

  const isStaff = async (batchDoc = null) => {
    requireAuthenticated();
    if (batchDoc?.teacherId && batchDoc.teacherId === callerId) {
      return true;
    }
    if (cachedUser === undefined) {
      try {
        const users = new Users(client);
        cachedUser = await users.get(callerId);
      } catch {
        cachedUser = null;
      }
    }
    const labels = Array.isArray(cachedUser?.labels) ? cachedUser.labels : [];
    return labels.some((label) => STAFF_LABELS.has(String(label).trim().toLowerCase()));
  };

  return { callerId, requireAuthenticated, isStaff };
};

export const handleAttendanceAction = async (action, req, res, client, tablesDB, log, error) => {
  const DB_ID = process.env.APPWRITE_DATABASE_ID || 'itimocktest';
  const NEW_ATTENDANCE_COL_ID = 'newAttendance';
  const STATS_COLLECTION_ID = 'userBatchStats';
  const logger = typeof log === 'function' ? log : console.log;
  const caller = createCallerGuard(req, client);

  switch (action) {
    case 'migrateAttendance': {
      return await migrateAttendanceFunc(tablesDB, logger, error);
    }
    case 'migrateMonthlyStats': {
      return await migrateMonthlyStatsFunc(tablesDB, tablesDB, logger, error);
    }
    case 'updateBatchStatsFromTest': {
      const { userId, batchId, score, quesCount } = req.bodyJson;
      if (
        !userId ||
        !batchId ||
        score === undefined ||
        quesCount === undefined
      ) {
        throw new Error('Missing required fields for updateBatchStatsFromTest');
      }

      // Fetch existing stats
      const existingDocs = await tablesDB.listRows({
        databaseId: DB_ID,
        tableId: STATS_COLLECTION_ID,
        queries: [Query.equal('userId', userId), Query.equal('batchId', batchId)]
      });

      const rows = existingDocs.rows || existingDocs.documents || [];

      if ((existingDocs.total ?? rows.length) > 0 && rows.length > 0) {
        const existing = rows[0];
        const newTestsSubmitted = (existing.testsSubmitted || 0) + 1;
        const newCumulativeScore = (existing.cumulativeScore || 0) + score;

        await tablesDB.updateRow({
          databaseId: DB_ID,
          tableId: STATS_COLLECTION_ID,
          rowId: existing.$id,
          data: {
            testsSubmitted: newTestsSubmitted,
            cumulativeScore: newCumulativeScore,
            latestScore: score,
          }
        });
      } else {
        await tablesDB.createRow({
          databaseId: DB_ID,
          tableId: STATS_COLLECTION_ID,
          rowId: ID.unique(),
          data: {
            userId,
            batchId,
            totalWorkingDays: 0,
            presentDays: 0,
            monthlyAttendance: JSON.stringify({}),
            testsSubmitted: 1,
            cumulativeScore: score,
            latestScore: score,
          }
        });
      }

      return { success: true };
    }
    case 'updateBatchStatsWorkingDays': {
      const { batchId } = req.bodyJson;
      if (!batchId) {
        throw new Error('Missing batchId for updateBatchStatsWorkingDays');
      }

      const statsDocs = await tablesDB.listRows({
        databaseId: DB_ID,
        tableId: STATS_COLLECTION_ID,
        queries: [Query.equal('batchId', batchId), Query.limit(500)]
      });

      const rows = statsDocs.rows || statsDocs.documents || [];
      const promises = rows.map((doc) =>
        tablesDB.updateRow({
          databaseId: DB_ID,
          tableId: STATS_COLLECTION_ID,
          rowId: doc.$id,
          data: {
            totalWorkingDays: (doc.totalWorkingDays || 0) + 1,
          }
        })
      );

      await Promise.all(promises);
      return { success: true };
    }
    case 'markBatchAttendance': {
      const t0 = Date.now();
      const { batchId: rawBatchId, date: rawDate, attendanceData, teamId: fallbackTeamId } = req.bodyJson;
      const batchId = String(rawBatchId || '').trim();
      if (!batchId || !rawDate || !Array.isArray(attendanceData)) {
        throw new Error('Missing required fields for markBatchAttendance');
      }

      const date = normalizeAttendanceDate(rawDate);
      const { batchDoc, teamId, teacherId } = await getBatchContext(tablesDB, DB_ID, batchId, fallbackTeamId);
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can mark batch attendance');
      }

      logger(`[markBatchAttendance] START batch=${batchId}, date=${date}, items=${attendanceData.length}`);

      const [{ enrollmentMap, studentSet }, isHoliday, existingRows] = await Promise.all([
        getBatchStudentMap(tablesDB, DB_ID, batchId).catch((err) => {
          logger(`[markBatchAttendance] getBatchStudentMap fallback: ${err.message}`);
          return { enrollmentMap: new Map(), studentSet: new Set() };
        }),
        isBatchHoliday(tablesDB, DB_ID, batchId, date),
        fetchAllTableRows(tablesDB, DB_ID, NEW_ATTENDANCE_COL_ID, [
          Query.equal('batchId', batchId),
          Query.equal('date', date),
        ]).catch(() => []),
      ]);

      const existingRecordsMap = new Map();
      existingRows.forEach((doc) => {
        if (doc?.userId && !existingRecordsMap.has(doc.userId)) {
          existingRecordsMap.set(doc.userId, doc);
        }
      });

      logger(`[markBatchAttendance] Context & existing docs loaded in ${Date.now() - t0}ms (found ${existingRecordsMap.size})`);

      // Deduplicate incoming attendanceData by userId (last entry wins)
      const dedupedInputMap = new Map();
      attendanceData.forEach((record) => {
        const uid = String(record?.userId || '').trim();
        if (uid) dedupedInputMap.set(uid, { ...record, userId: uid });
      });

      const newRecords = [];
      const existingToUpdate = [];
      const statsToUpdate = [];

      dedupedInputMap.forEach((record) => {
        const isStudentTarget = studentSet.has(record.userId) || (teacherId && record.userId !== teacherId);

        // Skip marking attendance if date is prior to student's enrollment date
        const studentEnrollDate = enrollmentMap.get(record.userId);
        if (isStudentTarget && studentEnrollDate && date < studentEnrollDate) {
          logger(`Skipping attendance for user ${record.userId} on ${date}: date is before enrollment date ${studentEnrollDate}`);
          return;
        }

        const existing = existingRecordsMap.get(record.userId);
        const dayType = record.dayType || (record.isHoliday ? 'HOLIDAY' : 'WORKING');
        const attendanceStatus = record.attendanceStatus || (record.status ? String(record.status).toUpperCase() : 'PRESENT');
        const leaveType = record.leaveType || null;
        const source = record.source || 'MANUAL';
        const syncStatus = record.syncStatus || 'SYNCED';
        const holidayId = record.holidayId || null;
        const remarks = record.remarks || null;
        const status = record.status || attendanceStatus.toLowerCase();
        const isRecordHoliday = record.isHoliday !== undefined ? record.isHoliday : (dayType === 'HOLIDAY');
        const rowPermissions = PermissionPolicy.attendance(teamId, record.userId);

        if (isHoliday && isStudentTarget) {
          logger(`Skipping student attendance for user ${record.userId} on ${date}: date is marked as holiday`);
          return;
        }

        if (existing) {
          const needsUpdate =
            existing.status !== status ||
            existing.attendanceStatus !== attendanceStatus ||
            existing.dayType !== dayType ||
            (existing.leaveType || null) !== leaveType ||
            (existing.remarks || null) !== remarks ||
            existing.verificationStatus === 'PENDING' ||
            !Array.isArray(existing.$permissions) ||
            existing.$permissions.length === 0;

          if (needsUpdate) {
            const nextRevision = (existing.revision || 1) + 1;
            existingToUpdate.push({
              $id: existing.$id,
              userId: existing.userId,
              batchId: existing.batchId,
              tradeId: existing.tradeId || null,
              date: existing.date,
              markedAt: new Date().toISOString(),
              status,
              dayType,
              attendanceStatus,
              leaveType,
              source,
              revision: nextRevision,
              syncStatus,
              holidayId,
              remarks,
              verificationStatus: 'VERIFIED',
              verifiedBy: record.verifiedBy || caller.callerId || null,
              verifiedAt: new Date().toISOString(),
              rejectionReason: null,
              $permissions: rowPermissions,
            });
            statsToUpdate.push({ ...record, dayType, attendanceStatus, status, isHoliday: isRecordHoliday });
          }
        } else {
          newRecords.push({
            $id: makeDeterministicHashId('att', record.userId, batchId, date),
            userId: record.userId,
            batchId: batchId,
            tradeId: record.tradeId || null,
            date: date,
            status,
            dayType,
            attendanceStatus,
            leaveType,
            source,
            revision: 1,
            syncStatus,
            holidayId,
            remarks,
            verificationStatus: 'VERIFIED',
            verifiedBy: record.verifiedBy || caller.callerId || null,
            verifiedAt: new Date().toISOString(),
            rejectionReason: null,
            markedAt: new Date().toISOString(),
            $permissions: rowPermissions,
          });
          statsToUpdate.push({ ...record, dayType, attendanceStatus, status, isHoliday: isRecordHoliday });
        }
      });

      const results = {
        created: 0,
        updated: 0,
        errors: [],
        success: [],
      };

      const allRecordsToSave = [...newRecords, ...existingToUpdate];

      if (allRecordsToSave.length > 0) {
        logger(`[markBatchAttendance] Upserting ${allRecordsToSave.length} records (${newRecords.length} new, ${existingToUpdate.length} updates)...`);
        const savedDocs = await bulkUpsertDocuments(
          tablesDB,
          DB_ID,
          NEW_ATTENDANCE_COL_ID,
          allRecordsToSave,
          logger
        );
        results.created = newRecords.length;
        results.updated = existingToUpdate.length;
        results.success.push(...savedDocs);
        logger(`[markBatchAttendance] Saved ${savedDocs.length} attendance records in ${Date.now() - t0}ms`);
      }

      // Update stats fast & incrementally for all marked students via monthlyAttendanceStats
      if (statsToUpdate.length > 0) {
        try {
          logger(`[markBatchAttendance] Updating incremental monthly stats for ${statsToUpdate.length} students...`);
          await updateIncrementalMonthlyAttendanceStats(
            tablesDB,
            DB_ID,
            batchId,
            date,
            statsToUpdate,
            existingRecordsMap,
            logger
          );
          logger(`[markBatchAttendance] Stats update finished in ${Date.now() - t0}ms`);
        } catch (err) {
          logger(`Failed stats update: ${err.message}`);
        }
      }

      logger(`[markBatchAttendance] COMPLETE in ${Date.now() - t0}ms`);

      return {
        success: results.success,
        errors: [],
        total: dedupedInputMap.size,
        created: results.created,
        updated: results.updated,
        unchanged: dedupedInputMap.size - results.created - results.updated,
        failed: 0,
        durationMs: Date.now() - t0,
      };
    }
    case 'createMultipleAttendance': {
      const t0 = Date.now();
      caller.requireAuthenticated();
      const { attendanceRecords } = req.bodyJson;
      if (!attendanceRecords || !Array.isArray(attendanceRecords) || attendanceRecords.length === 0) {
        return { success: [], created: 0, total: 0 };
      }

      // Canonicalize & deduplicate incoming records by (userId, batchId, date)
      const normalizedInputMap = new Map();
      for (const r of attendanceRecords) {
        const cleanUserId = String(r?.userId || '').trim();
        const cleanBatchId = String(r?.batchId || '').trim();
        if (!cleanUserId || !cleanBatchId || !r?.date) continue;
        const cleanDate = normalizeAttendanceDate(r.date);
        normalizedInputMap.set(`${cleanUserId}::${cleanBatchId}::${cleanDate}`, {
          ...r,
          userId: cleanUserId,
          batchId: cleanBatchId,
          date: cleanDate,
        });
      }

      if (normalizedInputMap.size === 0) {
        return { success: [], created: 0, total: attendanceRecords.length };
      }

      // Group records by batchId so each batch context/holidays/existing rows is loaded cleanly
      const byBatch = new Map();
      normalizedInputMap.forEach((rec) => {
        if (!byBatch.has(rec.batchId)) byBatch.set(rec.batchId, []);
        byBatch.get(rec.batchId).push(rec);
      });

      const recordsToSave = [];
      const statsGroups = new Map(); // batchId::yearMonth -> { batchId, date, newRecords, existingMap }

      for (const [bId, batchRecords] of byBatch.entries()) {
        const { batchDoc, teamId, teacherId } = await getBatchContext(tablesDB, DB_ID, bId);
        const callerIsStaff = await caller.isStaff(batchDoc);
        if (!callerIsStaff && batchRecords.some((r) => r.userId !== caller.callerId)) {
          throw new Error('Unauthorized to mark attendance for other users');
        }

        const [{ enrollmentMap, studentSet }, holidaySet] = await Promise.all([
          getBatchStudentMap(tablesDB, DB_ID, bId),
          getBatchHolidayDateSet(tablesDB, DB_ID, bId, batchRecords.map((r) => r.date)),
        ]);

        // Load existing rows for target dates to make writes idempotent
        const uniqueDates = Array.from(new Set(batchRecords.map((r) => r.date)));
        const existingMap = new Map();
        for (let i = 0; i < uniqueDates.length; i += 100) {
          const dateChunk = uniqueDates.slice(i, i + 100);
          const rows = await fetchAllTableRows(tablesDB, DB_ID, NEW_ATTENDANCE_COL_ID, [
            Query.equal('batchId', bId),
            Query.equal('date', dateChunk),
          ]).catch(() => []);
          rows.forEach((doc) => {
            if (doc?.userId && doc?.date) {
              const key = `${doc.userId}::${String(doc.date).slice(0, 10)}`;
              if (!existingMap.has(key)) existingMap.set(key, doc);
            }
          });
        }

        for (const r of batchRecords) {
          const isStudentTarget = studentSet.has(r.userId) || (teacherId && r.userId !== teacherId);
          const studentEnrollDate = enrollmentMap.get(r.userId);
          if (isStudentTarget && studentEnrollDate && r.date < studentEnrollDate) {
            logger(`Skipping createMultipleAttendance for user ${r.userId} on ${r.date}: date is before enrollment date ${studentEnrollDate}`);
            continue;
          }
          if (isStudentTarget && holidaySet.has(r.date)) {
            logger(`Skipping createMultipleAttendance for student ${r.userId} on ${r.date}: holiday`);
            continue;
          }

          const existing = existingMap.get(`${r.userId}::${r.date}`);
          if (existing && !callerIsStaff && existing.verificationStatus === 'VERIFIED' && String(existing.status || '').toLowerCase() !== 'absent' && !existing.autoGenerated) {
            continue;
          }

          const finalStatus = r.status || (r.attendanceStatus ? String(r.attendanceStatus).toLowerCase() : 'present');
          const finalAttendanceStatus = r.attendanceStatus || String(finalStatus).toUpperCase();
          const finalVerificationStatus = callerIsStaff ? (r.verificationStatus || 'VERIFIED') : (r.verificationStatus || 'PENDING');
          const payload = {
            $id: existing ? existing.$id : makeDeterministicHashId('att', r.userId, bId, r.date),
            userId: r.userId,
            batchId: bId,
            tradeId: r.tradeId || existing?.tradeId || null,
            date: r.date,
            status: finalStatus,
            attendanceStatus: finalAttendanceStatus,
            dayType: r.dayType || 'WORKING',
            leaveType: r.leaveType ?? null,
            source: r.source || 'MANUAL',
            revision: existing ? (existing.revision || 1) + 1 : 1,
            syncStatus: r.syncStatus || 'SYNCED',
            holidayId: r.holidayId || null,
            remarks: r.remarks ?? null,
            verificationStatus: finalVerificationStatus,
            verifiedBy: r.verifiedBy ?? (finalVerificationStatus === 'VERIFIED' ? caller.callerId : null),
            verifiedAt: r.verifiedAt ?? (finalVerificationStatus === 'VERIFIED' ? new Date().toISOString() : null),
            rejectionReason: r.rejectionReason ?? null,
            markedAt: r.markedAt || new Date().toISOString(),
            $permissions: PermissionPolicy.attendance(teamId, r.userId),
          };
          recordsToSave.push(payload);

          if (finalVerificationStatus !== 'PENDING') {
            const ym = r.date.substring(0, 7);
            const gKey = `${bId}::${ym}`;
            if (!statsGroups.has(gKey)) {
              statsGroups.set(gKey, {
                batchId: bId,
                date: r.date,
                records: [],
                prevMap: new Map(),
              });
            }
            const grp = statsGroups.get(gKey);
            grp.records.push(payload);
            if (existing) grp.prevMap.set(r.userId, existing);
          }
        }
      }

      if (recordsToSave.length === 0) {
        return { success: [], created: 0, total: attendanceRecords.length, durationMs: Date.now() - t0 };
      }

      const savedDocs = await bulkUpsertDocuments(
        tablesDB,
        DB_ID,
        NEW_ATTENDANCE_COL_ID,
        recordsToSave,
        logger
      );

      for (const grp of statsGroups.values()) {
        try {
          await updateIncrementalMonthlyAttendanceStats(
            tablesDB,
            DB_ID,
            grp.batchId,
            grp.date,
            grp.records,
            grp.prevMap,
            logger
          );
          await bulkUpdateBatchStats(
            tablesDB,
            grp.batchId,
            grp.date,
            grp.records,
            logger
          );
        } catch (err) {
          logger(`Failed bulk stats update: ${err.message}`);
        }
      }

      return {
        success: savedDocs,
        errors: [],
        total: attendanceRecords.length,
        created: savedDocs.length,
        failed: Math.max(0, recordsToSave.length - savedDocs.length),
        durationMs: Date.now() - t0,
      };
    }
    case 'deleteMultipleAttendance': {
      const t0 = Date.now();
      caller.requireAuthenticated();
      const { documentIds } = req.bodyJson;
      if (!documentIds || !Array.isArray(documentIds) || documentIds.length === 0) {
        return { deletedIds: [] };
      }

      // Fetch records before deleting to authorize and get userId, batchId, date
      const existingDocs = [];
      for (let i = 0; i < documentIds.length; i += 100) {
        const chunkIds = documentIds.slice(i, i + 100);
        const rows = await tablesDB.listRows({
          databaseId: DB_ID,
          tableId: NEW_ATTENDANCE_COL_ID,
          queries: [Query.equal('$id', chunkIds), Query.limit(100)]
        }).then((res) => res.rows || res.documents || []).catch(() => []);
        existingDocs.push(...rows);
      }

      const firstBatchId = existingDocs[0]?.batchId || null;
      const { batchDoc } = firstBatchId ? await getBatchContext(tablesDB, DB_ID, firstBatchId) : { batchDoc: null };
      const callerIsStaff = await caller.isStaff(batchDoc);
      if (!callerIsStaff) {
        const allSelfPending = existingDocs.length > 0 && existingDocs.every(
          (doc) => doc.userId === caller.callerId && doc.verificationStatus === 'PENDING'
        );
        if (!allSelfPending) {
          throw new Error('Unauthorized to delete selected attendance records');
        }
      }

      for (let i = 0; i < documentIds.length; i += 100) {
        const chunkIds = documentIds.slice(i, i + 100);
        await deleteTableRows(
          tablesDB,
          DB_ID,
          NEW_ATTENDANCE_COL_ID,
          [Query.equal('$id', chunkIds)],
          chunkIds,
          logger
        );
      }

      // Fast incremental monthly stats update for deleted attendance records
      try {
        const groupMap = new Map();
        existingDocs.forEach((doc) => {
          if (doc.userId && doc.batchId && doc.date) {
            const ym = String(doc.date).substring(0, 7);
            const key = `${doc.batchId}_${ym}`;
            if (!groupMap.has(key)) {
              groupMap.set(key, { batchId: doc.batchId, yearMonth: ym, records: [] });
            }
            groupMap.get(key).records.push(doc);
          }
        });

        for (const grp of groupMap.values()) {
          await decrementMonthlyStatsForAttendanceRecords(tablesDB, DB_ID, grp.batchId, grp.yearMonth, grp.records, logger);
        }
      } catch (err) {
        logger(`Failed stats update on deleteMultipleAttendance: ${err.message}`);
      }

      return { deletedIds: documentIds, durationMs: Date.now() - t0 };
    }
    case 'createAttendance': {
      caller.requireAuthenticated();
      const {
        userId: rawUserId,
        batchId: rawBatchId,
        tradeId,
        date: rawDate,
        status,
        attendanceStatus,
        dayType,
        leaveType,
        source,
        holidayId,
        remarks,
        verificationStatus,
        verifiedBy,
        verifiedAt,
        rejectionReason,
        skipStats,
      } = req.bodyJson;
      const userId = String(rawUserId || '').trim();
      const batchId = String(rawBatchId || '').trim();
      if (!userId || !batchId || !rawDate) {
        throw new Error('Missing required fields for createAttendance');
      }

      const date = normalizeAttendanceDate(rawDate);
      const { batchDoc, teamId, teacherId } = await getBatchContext(tablesDB, DB_ID, batchId);
      const callerIsStaff = await caller.isStaff(batchDoc);
      if (!callerIsStaff && caller.callerId !== userId) {
        throw new Error('Unauthorized to mark attendance for another user');
      }

      const [{ enrollmentMap, studentSet }, holidayExists] = await Promise.all([
        getBatchStudentMap(tablesDB, DB_ID, batchId),
        isBatchHoliday(tablesDB, DB_ID, batchId, date),
      ]);

      const isStudentTarget = studentSet.has(userId) || (teacherId && userId !== teacherId);
      const studentEnrollDate = enrollmentMap.get(userId);
      if (isStudentTarget && studentEnrollDate && date < studentEnrollDate) {
        throw new Error(`Cannot mark attendance before enrollment date (${studentEnrollDate})`);
      }
      if (isStudentTarget && holidayExists) {
        throw new Error(`Cannot mark student attendance on holiday (${date})`);
      }

      const finalStatus = status || (attendanceStatus ? String(attendanceStatus).toLowerCase() : 'present');
      const finalAttendanceStatus = attendanceStatus || String(finalStatus).toUpperCase();
      const finalDayType = dayType || 'WORKING';
      const finalLeaveType = leaveType ?? null;
      const finalVerificationStatus = callerIsStaff ? (verificationStatus || 'VERIFIED') : (verificationStatus || 'VERIFIED');
      const finalVerifiedBy = verifiedBy ?? (finalVerificationStatus === 'VERIFIED' ? caller.callerId : null);
      const finalVerifiedAt = verifiedAt ?? (finalVerificationStatus === 'VERIFIED' ? new Date().toISOString() : null);
      const nowIso = req.bodyJson.markedAt || new Date().toISOString();
      const rowPermissions = PermissionPolicy.attendance(teamId, userId);

      const syncStatsIfNeeded = async () => {
        if (finalVerificationStatus !== 'PENDING' && !skipStats && isStudentTarget) {
          try {
            await updateMonthlyAttendanceStatsHelper(tablesDB, userId, batchId, date, logger);
          } catch (err) {
            logger(`Failed stats update on createAttendance: ${err.message}`);
          }
        }
      };

      const applyUpdateToExisting = async (existingRow) => {
        const samePayload =
          existingRow.status === finalStatus &&
          existingRow.attendanceStatus === finalAttendanceStatus &&
          (existingRow.leaveType || null) === (finalLeaveType || null) &&
          (existingRow.remarks || null) === (remarks || null) &&
          existingRow.verificationStatus === finalVerificationStatus;

        if (samePayload && Array.isArray(existingRow.$permissions) && existingRow.$permissions.length > 0) {
          return existingRow;
        }

        if (
          !callerIsStaff &&
          existingRow.verificationStatus === 'VERIFIED' &&
          String(existingRow.status || '').toLowerCase() !== 'absent' &&
          !existingRow.autoGenerated
        ) {
          if (existingRow.status === finalStatus && existingRow.attendanceStatus === finalAttendanceStatus) {
            return existingRow;
          }
          throw new Error('Verified attendance cannot be modified by student');
        }

        const updated = await tablesDB.updateRow({
          databaseId: DB_ID,
          tableId: NEW_ATTENDANCE_COL_ID,
          rowId: existingRow.$id,
          data: {
            tradeId: tradeId || existingRow.tradeId || null,
            status: finalStatus,
            attendanceStatus: finalAttendanceStatus,
            dayType: finalDayType,
            leaveType: finalLeaveType,
            source: source || existingRow.source || 'MANUAL',
            revision: (existingRow.revision || 1) + 1,
            syncStatus: 'SYNCED',
            holidayId: holidayId || null,
            remarks: remarks ?? null,
            verificationStatus: finalVerificationStatus,
            verifiedBy: finalVerifiedBy,
            verifiedAt: finalVerifiedAt,
            rejectionReason: rejectionReason ?? null,
            markedAt: nowIso,
          },
          permissions: rowPermissions,
        });
        await syncStatsIfNeeded();
        return updated;
      };

      // Idempotent pre-check on (userId, batchId, date)
      const preExisting = await findExistingAttendanceRow(
        tablesDB,
        DB_ID,
        NEW_ATTENDANCE_COL_ID,
        userId,
        batchId,
        date
      ).catch(() => null);

      if (preExisting) {
        return await applyUpdateToExisting(preExisting);
      }

      let result;
      try {
        result = await tablesDB.createRow({
          databaseId: DB_ID,
          tableId: NEW_ATTENDANCE_COL_ID,
          rowId: makeDeterministicHashId('att', userId, batchId, date),
          data: {
            userId,
            batchId,
            tradeId: tradeId || null,
            date,
            status: finalStatus,
            attendanceStatus: finalAttendanceStatus,
            dayType: finalDayType,
            leaveType: finalLeaveType,
            source: source || 'MANUAL',
            revision: 1,
            syncStatus: 'SYNCED',
            holidayId: holidayId || null,
            remarks: remarks || null,
            verificationStatus: finalVerificationStatus,
            verifiedBy: finalVerifiedBy,
            verifiedAt: finalVerifiedAt,
            rejectionReason: rejectionReason || null,
            markedAt: nowIso,
          },
          permissions: rowPermissions,
        });
      } catch (err) {
        if (!isDuplicateConflictError(err)) {
          throw err;
        }
        // Race condition caught by idx_user_batch_date: re-query and update winning row idempotently
        const winningRow = await findExistingAttendanceRow(
          tablesDB,
          DB_ID,
          NEW_ATTENDANCE_COL_ID,
          userId,
          batchId,
          date
        );
        if (!winningRow) throw err;
        logger(`[createAttendance] Resolved 409 unique conflict for ${userId}/${batchId}/${date} -> row ${winningRow.$id}`);
        return await applyUpdateToExisting(winningRow);
      }

      await syncStatsIfNeeded();
      return result;
    }
    case 'updateAttendance': {
      caller.requireAuthenticated();
      const { documentId, updates } = req.bodyJson;
      if (!documentId || !updates) {
        throw new Error('Missing documentId or updates for updateAttendance');
      }

      const existingRecord = await tablesDB.getRow({
        databaseId: DB_ID,
        tableId: NEW_ATTENDANCE_COL_ID,
        rowId: documentId
      }).catch(() => null);

      if (!existingRecord) {
        throw new Error('Attendance record not found');
      }

      const { batchDoc, teamId } = await getBatchContext(tablesDB, DB_ID, existingRecord.batchId);
      const callerIsStaff = await caller.isStaff(batchDoc);
      if (!callerIsStaff && existingRecord.userId !== caller.callerId) {
        throw new Error('Unauthorized to update this attendance record');
      }
      if (
        !callerIsStaff &&
        existingRecord.verificationStatus === 'VERIFIED' &&
        String(existingRecord.status || '').toLowerCase() !== 'absent' &&
        !existingRecord.autoGenerated
      ) {
        throw new Error('Verified attendance cannot be updated by student');
      }

      const cleanUpdates = { ...updates };
      if (cleanUpdates.date !== undefined) {
        cleanUpdates.date = normalizeAttendanceDate(cleanUpdates.date);
      }

      const updatePayload = {
        ...cleanUpdates,
        revision: (existingRecord.revision || 1) + 1,
        markedAt: cleanUpdates.markedAt || new Date().toISOString(),
      };

      const nextPermissions =
        Array.isArray(existingRecord.$permissions) && existingRecord.$permissions.length > 0
          ? undefined
          : PermissionPolicy.attendance(teamId, existingRecord.userId);

      const result = await tablesDB.updateRow({
        databaseId: DB_ID,
        tableId: NEW_ATTENDANCE_COL_ID,
        rowId: documentId,
        data: updatePayload,
        permissions: nextPermissions,
      });

      const oldYm = String(existingRecord.date || '').substring(0, 7);
      const newYm = String(result.date || existingRecord.date || '').substring(0, 7);
      try {
        await bulkUpdateMonthlyAttendanceStats(tablesDB, existingRecord.batchId, oldYm, [existingRecord.userId], null, logger);
        if (newYm && newYm !== oldYm) {
          await bulkUpdateMonthlyAttendanceStats(tablesDB, existingRecord.batchId, newYm, [existingRecord.userId], null, logger);
        }
      } catch (err) {
        logger(`Failed to update monthlyAttendanceStats on updateAttendance: ${err.message}`);
      }

      return result;
    }
    case 'verifyAttendanceRequests': {
      const t0 = Date.now();
      caller.requireAuthenticated();
      const { requests, teacherId, batchId } = req.bodyJson;
      if (!Array.isArray(requests) || requests.length === 0) {
        return { success: true, count: 0, message: 'No requests provided' };
      }

      const { batchDoc } = batchId ? await getBatchContext(tablesDB, DB_ID, batchId) : { batchDoc: null };
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can verify attendance requests');
      }

      logger(`[verifyAttendanceRequests] Processing ${requests.length} requests by teacher=${teacherId}...`);
      const updatedRecords = [];
      const affectedBatchMonths = new Map();

      for (const reqItem of requests) {
        const docId = reqItem.documentId || reqItem.$id;
        if (!docId) continue;

        let existingRow = null;
        try {
          existingRow = await tablesDB.getRow({
            databaseId: DB_ID,
            tableId: NEW_ATTENDANCE_COL_ID,
            rowId: docId,
          });
        } catch (e) {
          logger(`[verifyAttendanceRequests] Note: could not pre-fetch ${docId}: ${e.message}`);
        }

        const isApprove = reqItem.action === 'APPROVE';
        let status, attendanceStatus, leaveType, verificationStatus, rejectionReason;

        if (isApprove) {
          verificationStatus = 'VERIFIED';
          rejectionReason = null;
          status = reqItem.status || existingRow?.status || 'present';
          attendanceStatus = reqItem.attendanceStatus || existingRow?.attendanceStatus || (status ? status.toUpperCase() : 'PRESENT');
          leaveType = reqItem.leaveType !== undefined ? reqItem.leaveType : (existingRow?.leaveType || null);
        } else {
          verificationStatus = 'REJECTED';
          status = 'absent';
          attendanceStatus = 'ABSENT';
          leaveType = null;
          rejectionReason = reqItem.rejectionReason || 'Rejected by instructor';
        }
        const nowIso = new Date().toISOString();

        try {
          const updated = await tablesDB.updateRow({
            databaseId: DB_ID,
            tableId: NEW_ATTENDANCE_COL_ID,
            rowId: docId,
            data: {
              status,
              attendanceStatus,
              leaveType,
              verificationStatus,
              verifiedBy: teacherId || null,
              verifiedAt: nowIso,
              rejectionReason,
              markedAt: nowIso,
            }
          });

          updatedRecords.push(updated);

          const bId = updated.batchId || batchId;
          const ym = String(updated.date || '').substring(0, 7);
          if (bId && ym && updated.userId) {
            const key = `${bId}_${ym}`;
            if (!affectedBatchMonths.has(key)) {
              affectedBatchMonths.set(key, { batchId: bId, yearMonth: ym, userIds: new Set() });
            }
            affectedBatchMonths.get(key).userIds.add(updated.userId);
          }
        } catch (err) {
          logger(`[verifyAttendanceRequests] Error updating ${docId}: ${err.message}`);
        }
      }

      // Authoritative bulk stats recalculation for all affected students and months
      for (const item of affectedBatchMonths.values()) {
        try {
          await bulkUpdateMonthlyAttendanceStats(
            tablesDB,
            item.batchId,
            item.yearMonth,
            Array.from(item.userIds),
            null,
            logger
          );
        } catch (err) {
          logger(`[verifyAttendanceRequests] Stats update warning for ${item.batchId} (${item.yearMonth}): ${err.message}`);
        }
      }

      logger(`[verifyAttendanceRequests] Complete: verified ${updatedRecords.length} records in ${Date.now() - t0}ms`);
      return {
        success: true,
        count: updatedRecords.length,
        records: updatedRecords,
        durationMs: Date.now() - t0,
      };
    }
    case 'deleteAttendance': {
      caller.requireAuthenticated();
      const { documentId } = req.bodyJson;
      if (!documentId) {
        throw new Error('Missing documentId for deleteAttendance');
      }

      const existingRecord = await tablesDB.getRow({
        databaseId: DB_ID,
        tableId: NEW_ATTENDANCE_COL_ID,
        rowId: documentId
      }).catch(() => null);

      if (existingRecord) {
        const { batchDoc } = await getBatchContext(tablesDB, DB_ID, existingRecord.batchId);
        const callerIsStaff = await caller.isStaff(batchDoc);
        const isSelfPending =
          existingRecord.userId === caller.callerId &&
          existingRecord.verificationStatus === 'PENDING';
        if (!callerIsStaff && !isSelfPending) {
          throw new Error('Unauthorized to delete this attendance record');
        }
      } else if (!(await caller.isStaff(null))) {
        throw new Error('Unauthorized to delete attendance record');
      }

      await tablesDB.deleteRow({
        databaseId: DB_ID,
        tableId: NEW_ATTENDANCE_COL_ID,
        rowId: documentId
      });

      if (existingRecord) {
        try {
          await bulkUpdateMonthlyAttendanceStats(tablesDB, existingRecord.batchId, String(existingRecord.date).substring(0, 7), [existingRecord.userId], null, logger);
        } catch (err) {
          logger(`Failed to update monthlyAttendanceStats on deleteAttendance: ${err.message}`);
        }
      }

      // Update stats
      if (existingRecord && existingRecord.status === 'present') {
        try {
          const monthKey = existingRecord.date.substring(0, 7);
          const existingDocs = await tablesDB.listRows({
            databaseId: DB_ID,
            tableId: STATS_COLLECTION_ID,
            queries: [Query.equal('userId', existingRecord.userId), Query.equal('batchId', existingRecord.batchId)]
          });
          const rows = existingDocs.rows || existingDocs.documents || [];
          if ((existingDocs.total ?? rows.length) > 0 && rows.length > 0) {
            const statsDoc = rows[0];
            let monthlyData = {};
            try {
              monthlyData = JSON.parse(statsDoc.monthlyAttendance || '{}');
            } catch (e) {}

            if (!monthlyData[monthKey]) monthlyData[monthKey] = 0;
            monthlyData[monthKey] = Math.max(0, monthlyData[monthKey] - 1);

            await tablesDB.updateRow({
              databaseId: DB_ID,
              tableId: STATS_COLLECTION_ID,
              rowId: statsDoc.$id,
              data: {
                presentDays: Math.max(0, statsDoc.presentDays - 1),
                monthlyAttendance: JSON.stringify(monthlyData),
              }
            });
          }
        } catch (err) {
          logger(`Failed to update batch stats on deleteAttendance: ${err.message}`);
        }
      }
      return { deletedId: documentId };
    }
    case 'addHoliday': {
      const t0 = Date.now();
      caller.requireAuthenticated();
      const { batchId: rawBatchId, date: rawDate, holidayText } = req.bodyJson;
      const batchId = String(rawBatchId || '').trim();
      if (!batchId || !rawDate) {
        throw new Error('Missing batchId or date for addHoliday');
      }

      const formattedDate = normalizeAttendanceDate(rawDate);
      const { batchDoc } = await getBatchContext(tablesDB, DB_ID, batchId);
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can add holidays');
      }

      const findHolidayRow = async () => {
        const res = await tablesDB.listRows({
          databaseId: DB_ID,
          tableId: HOLIDAY_DAYS_COLLECTION_ID,
          queries: [Query.equal('batchId', batchId), Query.equal('date', formattedDate), Query.limit(1)],
        });
        const rows = res?.rows || res?.documents || [];
        return rows[0] || null;
      };

      // 1. Create or update holiday document idempotently (handles unique constraint 409 race)
      let holidayDoc;
      try {
        const existingHoliday = await findHolidayRow();
        if (existingHoliday) {
          holidayDoc = await tablesDB.updateRow({
            databaseId: DB_ID,
            tableId: HOLIDAY_DAYS_COLLECTION_ID,
            rowId: existingHoliday.$id,
            data: { holidayText: holidayText || 'Holiday' }
          });
        } else {
          try {
            holidayDoc = await tablesDB.createRow({
              databaseId: DB_ID,
              tableId: HOLIDAY_DAYS_COLLECTION_ID,
              rowId: makeDeterministicHashId('hol', batchId, formattedDate),
              data: {
                batchId,
                date: formattedDate,
                holidayText: holidayText || 'Holiday',
              }
            });
          } catch (createErr) {
            if (!isDuplicateConflictError(createErr)) throw createErr;
            const conflictHoliday = await findHolidayRow();
            if (!conflictHoliday) throw createErr;
            holidayDoc = await tablesDB.updateRow({
              databaseId: DB_ID,
              tableId: HOLIDAY_DAYS_COLLECTION_ID,
              rowId: conflictHoliday.$id,
              data: { holidayText: holidayText || 'Holiday' }
            });
          }
        }
      } catch (err) {
        logger(`Error in addHoliday document write: ${err.message}`);
        throw err;
      }

      // 2. Fetch any existing daily attendance records for this batch and date (paginated)
      try {
        const docsList = await fetchAllTableRows(tablesDB, DB_ID, NEW_ATTENDANCE_COL_ID, [
          Query.equal('batchId', batchId),
          Query.equal('date', formattedDate),
        ]).catch(() => []);

        if (docsList.length > 0) {
          // Decrement monthly stats for students who had attendance marked on this now-holiday date
          const yearMonth = formattedDate.substring(0, 7);
          await decrementMonthlyStatsForAttendanceRecords(
            tablesDB,
            DB_ID,
            batchId,
            yearMonth,
            docsList,
            logger
          ).catch((e) => logger(`Failed to decrement monthly stats on addHoliday: ${e.message}`));

          // Delete daily attendance records via deleteTableRows
          await deleteTableRows(
            tablesDB,
            DB_ID,
            NEW_ATTENDANCE_COL_ID,
            [Query.equal('batchId', batchId), Query.equal('date', formattedDate)],
            docsList.map((d) => d.$id),
            logger
          );
        }
      } catch (err) {
        logger(`Could not clear daily attendance for added holiday date: ${err.message}`);
      }

      return { ...holidayDoc, durationMs: Date.now() - t0 };
    }
    case 'clearDayAttendance': {
      const t0 = Date.now();
      caller.requireAuthenticated();
      const { batchId: rawBatchId, date: rawDate } = req.bodyJson;
      const batchId = String(rawBatchId || '').trim();
      if (!batchId || !rawDate) {
        throw new Error('Missing batchId or date for clearDayAttendance');
      }

      const formattedDate = normalizeAttendanceDate(rawDate);
      const { batchDoc } = await getBatchContext(tablesDB, DB_ID, batchId);
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can clear day attendance');
      }

      logger(`[clearDayAttendance] START batch=${batchId}, date=${formattedDate}`);

      try {
        const docsList = await fetchAllTableRows(tablesDB, DB_ID, NEW_ATTENDANCE_COL_ID, [
          Query.equal('batchId', batchId),
          Query.equal('date', formattedDate),
        ]).catch(() => []);

        if (docsList.length > 0) {
          // Decrement monthly stats for students who had attendance marked on this date
          const yearMonth = formattedDate.substring(0, 7);
          await decrementMonthlyStatsForAttendanceRecords(
            tablesDB,
            DB_ID,
            batchId,
            yearMonth,
            docsList,
            logger
          ).catch((e) => logger(`Failed to decrement monthly stats on clearDayAttendance: ${e.message}`));

          // Delete daily attendance records via deleteTableRows
          await deleteTableRows(
            tablesDB,
            DB_ID,
            NEW_ATTENDANCE_COL_ID,
            [Query.equal('batchId', batchId), Query.equal('date', formattedDate)],
            docsList.map((d) => d.$id),
            logger
          );
        }

        logger(`[clearDayAttendance] COMPLETE: Cleared ${docsList.length} records in ${Date.now() - t0}ms`);
        return { success: true, batchId, date: formattedDate, clearedCount: docsList.length, durationMs: Date.now() - t0 };
      } catch (err) {
        logger(`Error in clearDayAttendance: ${err.message}`);
        throw err;
      }
    }
    case 'removeHoliday': {
      const t0 = Date.now();
      caller.requireAuthenticated();
      const { holidayId, batchId: rawBatchId, date: rawDate } = req.bodyJson;
      const batchId = rawBatchId ? String(rawBatchId).trim() : null;
      if (!holidayId && (!batchId || !rawDate)) {
        throw new Error('Missing holidayId or (batchId and date) for removeHoliday');
      }

      const formattedDate = rawDate ? normalizeAttendanceDate(rawDate) : null;
      let resolvedBatchId = batchId;
      if (!resolvedBatchId && holidayId) {
        const holidayRow = await tablesDB.getRow({
          databaseId: DB_ID,
          tableId: HOLIDAY_DAYS_COLLECTION_ID,
          rowId: holidayId,
        }).catch(() => null);
        resolvedBatchId = holidayRow?.batchId || null;
      }
      const { batchDoc } = resolvedBatchId ? await getBatchContext(tablesDB, DB_ID, resolvedBatchId) : { batchDoc: null };
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can remove holidays');
      }

      // Delete holiday document(s) - fast execution without heavy recalculations
      try {
        if (holidayId) {
          await tablesDB.deleteRow({
            databaseId: DB_ID,
            tableId: HOLIDAY_DAYS_COLLECTION_ID,
            rowId: holidayId
          }).catch(() => null);
        }
        if (resolvedBatchId && formattedDate) {
          await deleteTableRows(
            tablesDB,
            DB_ID,
            HOLIDAY_DAYS_COLLECTION_ID,
            [Query.equal('batchId', resolvedBatchId), Query.equal('date', formattedDate)],
            [],
            logger
          );
        }
      } catch (err) {
        logger(`Could not delete holiday document: ${err.message}`);
      }

      return { success: true, holidayId, batchId: resolvedBatchId, date: formattedDate, durationMs: Date.now() - t0 };
    }
    case 'recalculateMonthlyStats': {
      caller.requireAuthenticated();
      const { batchId, yearMonth } = req.bodyJson;
      if (!batchId || !yearMonth) {
        throw new Error('Missing batchId or yearMonth for recalculateMonthlyStats');
      }
      const { batchDoc } = await getBatchContext(tablesDB, DB_ID, batchId);
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can recalculate monthly stats');
      }

      await bulkUpdateMonthlyAttendanceStats(tablesDB, batchId, yearMonth, null, null, logger);
      return { success: true, batchId, yearMonth };
    }
    case 'verifyBatchMonthlyStats': {
      caller.requireAuthenticated();
      const { batchId, yearMonth } = req.bodyJson;
      if (!batchId || !yearMonth) {
        throw new Error('Missing batchId or yearMonth for verifyBatchMonthlyStats');
      }
      const { batchDoc } = await getBatchContext(tablesDB, DB_ID, batchId);
      if (!(await caller.isStaff(batchDoc))) {
        throw new Error('Only teachers or admins can verify monthly stats');
      }

      return await verifyBatchMonthlyStatsHelper(tablesDB, batchId, yearMonth);
    }
    default:
      return null;
  }
};
