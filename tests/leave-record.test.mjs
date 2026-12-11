import test from 'node:test';
import assert from 'node:assert/strict';

import {
  buildStudentLeaveSummary,
  classifyLeaveOrAttendanceStatus,
  dedupeAttendanceRecordsByDate,
  paginateSessionLeaveRecords,
} from '../src/private/teacher/batch/view-batch/tabs/leave-records/leaveRecordHelpers.js';

test('buildStudentLeaveSummary excludes ABSENT, SPL, OD, holidays, pending/rejected, pre-enrollment, and duplicates from CL/SL dates', () => {
  const records = [
    // Before enrollment -> ignored
    { date: '2026-10-01', status: 'casual', attendanceStatus: 'LEAVE', leaveType: 'CASUAL', dayType: 'WORKING' },
    // Pure absent -> must count in possibleDays only, NEVER in CL/SL
    { date: '2026-10-10', status: 'absent', attendanceStatus: 'ABSENT', dayType: 'WORKING' },
    // Holiday attendance -> ignored because date is in holidays list
    { date: '2026-10-12', status: 'casual', attendanceStatus: 'LEAVE', leaveType: 'CASUAL', dayType: 'WORKING' },
    // Pending CL -> ignored until verified
    { date: '2026-10-13', status: 'cl', attendanceStatus: 'LEAVE', leaveType: 'CASUAL', verificationStatus: 'PENDING' },
    // Valid CL #1 (legacy short status "cl")
    { date: '2026-10-14', status: 'cl', dayType: 'WORKING', remarks: 'Family function' },
    // Duplicate date for Oct 14 -> should dedupe cleanly and keep latest/verified only
    { date: '2026-10-14', status: 'cl', dayType: 'WORKING', verificationStatus: 'PENDING' },
    // Special Leave (SPL) -> counts in presentDays, NOT in clRecords or casualLeave
    { date: '2026-10-15', status: 'special', attendanceStatus: 'LEAVE', leaveType: 'SPECIAL', dayType: 'WORKING' },
    // Consecutive SL spell: Oct 16, 17 -> 1 spell of 2 days
    { date: '2026-10-16', status: 'leave', attendanceStatus: 'LEAVE', leaveType: 'SICK', remarks: 'Fever' },
    { date: '2026-10-17', status: 'sl', dayType: 'WORKING' },
    // Separate SL spell: Oct 25 -> 1 spell of 1 day
    { date: '2026-10-25', status: 'sick', attendanceStatus: 'LEAVE', leaveType: 'SICK' },
    // Present day
    { date: '2026-10-26', status: 'present', attendanceStatus: 'PRESENT', dayType: 'WORKING' },
  ];

  const summary = buildStudentLeaveSummary({
    attendanceRecords: records,
    holidays: [{ date: '2026-10-12', holidayText: 'Holiday' }],
    enrollmentDate: '2026-10-05',
  });

  const oct = summary.attendanceMap['Oct 2026'];
  assert.deepEqual(oct, {
    possibleDays: 7, // absent(10), cl(14), spl(15), sl(16,17,25), present(26)
    presentDays: 6, // cl + spl + sl(3) + present
    sickLeave: 3,
    casualLeave: 1,
    specialLeave: 1,
    onDutyLeave: 0,
  });

  assert.equal(summary.clRecords.length, 1);
  assert.deepEqual(summary.clRecords[0], {
    date: '14/10/26',
    isoDate: '2026-10-14',
    monthKey: 'Oct 2026',
    reason: 'Family function',
  });

  assert.equal(summary.slRecords.length, 2);
  assert.deepEqual(summary.slRecords[0], {
    from: '16/10/26',
    to: '17/10/26',
    fromIso: '2026-10-16',
    toIso: '2026-10-17',
    days: 2,
    reason: 'Fever',
  });
  assert.deepEqual(summary.slRecords[1], {
    from: '25/10/26',
    to: '25/10/26',
    fromIso: '2026-10-25',
    toIso: '2026-10-25',
    days: 1,
    reason: '',
  });
});

test('classifyLeaveOrAttendanceStatus handles status="leave"+leaveType="SICK" and dedupe prefers verified', () => {
  assert.equal(
    classifyLeaveOrAttendanceStatus({ status: 'leave', leaveType: 'SICK' }),
    'SICK'
  );
  assert.equal(
    classifyLeaveOrAttendanceStatus({ status: 'absent', attendanceStatus: 'ABSENT' }),
    'ABSENT'
  );
  const deduped = dedupeAttendanceRecordsByDate([
    { date: '2026-11-02', status: 'absent', verificationStatus: 'PENDING' },
    { date: '2026-11-02', status: 'cl', verificationStatus: 'VERIFIED' },
  ]);
  assert.equal(deduped.length, 1);
  assert.equal(deduped[0].status, 'cl');
});

test('paginateSessionLeaveRecords emits zero extension pages within primary limits and splits large CL/SL overflow across continuation pages', () => {
  const withinLimits = paginateSessionLeaveRecords({
    clRecords: Array.from({ length: 12 }, (_, i) => ({ date: `${i + 1}/08/26`, reason: 'CL' })),
    slRecords: Array.from({ length: 4 }, (_, i) => ({ from: `${i + 1}/09/26`, to: `${i + 1}/09/26`, days: 1 })),
  });
  assert.equal(withinLimits.primaryCL.length, 12);
  assert.equal(withinLimits.primarySL.length, 4);
  assert.equal(withinLimits.extensionPages.length, 0);

  const large = paginateSessionLeaveRecords({
    clRecords: Array.from({ length: 70 }, (_, i) => ({ date: `CL-${i + 1}`, reason: 'Personal' })),
    slRecords: Array.from({ length: 10 }, (_, i) => ({ from: `F${i + 1}`, to: `T${i + 1}`, days: 2 })),
  });
  assert.equal(large.primaryCL.length, 12);
  assert.equal(large.primarySL.length, 4);
  assert.ok(large.extensionPages.length >= 2);
  assert.equal(large.extensionPages[0].clStartSr, 13);
  const totalExtCL = large.extensionPages.reduce((sum, p) => sum + p.clEntries.length, 0);
  const totalExtSL = large.extensionPages.reduce((sum, p) => sum + p.slEntries.length, 0);
  assert.equal(totalExtCL, 58);
  assert.equal(totalExtSL, 6);
});
