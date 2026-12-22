import test from "node:test";
import assert from "node:assert/strict";

import {
  ITI_COMPULSORY_THRESHOLD,
  classifyAttendanceRecord,
  computeDailyCollegeStats,
  computeMonthlyCollegeStats,
  filterAndSortBatches,
  buildCollegeAttendanceCsv,
  buildWhatsAppSummaryText,
  escapeCsvCell,
} from "../src/private/collegeDashboard/utils/collegeAttendanceUtils.js";

test("classifyAttendanceRecord handles standard, leave, pending, and rejected statuses", () => {
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "present" }),
    { status: "present", leaveType: null, verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ status: "absent" }),
    { status: "absent", leaveType: null, verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "late" }),
    { status: "late", leaveType: null, verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "half_day" }),
    { status: "half_day", leaveType: null, verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "cl" }),
    { status: "leave", leaveType: "CASUAL", verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "sl" }),
    { status: "leave", leaveType: "SICK", verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "spl" }),
    { status: "leave", leaveType: "SPECIAL", verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "od" }),
    { status: "leave", leaveType: "ON_DUTY", verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({ attendanceStatus: "leave", leaveType: "SICK" }),
    { status: "leave", leaveType: "SICK", verificationStatus: "VERIFIED" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({
      attendanceStatus: "present",
      verificationStatus: "PENDING",
    }),
    { status: "pending", leaveType: null, verificationStatus: "PENDING" }
  );
  assert.deepEqual(
    classifyAttendanceRecord({
      attendanceStatus: "present",
      verificationStatus: "REJECTED",
    }),
    { status: "rejected", leaveType: null, verificationStatus: "REJECTED" }
  );
});

test("computeDailyCollegeStats excludes teachers, deduplicates rows, handles leaves/pending/rejected/holidays, and applies 80% threshold", () => {
  const trades = [{ $id: "t1", tradeName: "Electrician", tradeCode: "ELC" }];
  const batches = [
    { $id: "b1", BatchName: "ELC-A", tradeId: "t1", teacherId: "teacher1" },
    { $id: "b2", BatchName: "ELC-B", tradeId: "t1", teacherId: "teacher1" },
    { $id: "b3", BatchName: "ELC-C", tradeId: "t1", teacherId: "teacher1" },
    { $id: "b4", BatchName: "ELC-D", tradeId: "t1", teacherId: "teacher1" },
  ];

  const batchMembersMap = new Map([
    [
      "b1",
      [
        { studentId: "s1" },
        { studentId: "s2" },
        { studentId: "s3" },
        { studentId: "s4" },
        { studentId: "s5" },
      ],
    ],
    ["b2", [{ studentId: "s6" }, { studentId: "s7" }, { studentId: "s8" }, { studentId: "s9" }]],
    ["b3", [{ studentId: "s10" }, { studentId: "s11" }]],
    ["b4", [{ studentId: "s12" }]],
  ]);

  const batchAttendanceMap = new Map([
    [
      "b1",
      [
        // Teacher row must be excluded
        { $id: "r_t", userId: "teacher1", attendanceStatus: "present" },
        // Duplicate for s1 — latest wins
        {
          $id: "r1_old",
          userId: "s1",
          attendanceStatus: "absent",
          $updatedAt: "2026-12-22T09:00:00Z",
        },
        {
          $id: "r1_new",
          userId: "s1",
          attendanceStatus: "present",
          $updatedAt: "2026-12-22T09:30:00Z",
        },
        { $id: "r2", userId: "s2", attendanceStatus: "present" },
        { $id: "r3", userId: "s3", attendanceStatus: "cl" },
        { $id: "r4", userId: "s4", attendanceStatus: "late" },
        // Pending must NOT count as present
        {
          $id: "r5",
          userId: "s5",
          attendanceStatus: "present",
          verificationStatus: "PENDING",
        },
      ],
    ],
    [
      "b2",
      [
        { $id: "r6", userId: "s6", attendanceStatus: "present" },
        { $id: "r7", userId: "s7", attendanceStatus: "present" },
        { $id: "r8", userId: "s8", attendanceStatus: "half_day" },
        // Rejected excluded
        {
          $id: "r9",
          userId: "s9",
          attendanceStatus: "present",
          verificationStatus: "REJECTED",
        },
      ],
    ],
    ["b3", []],
    ["b4", []],
  ]);

  const batchHolidayMap = new Map([
    ["b4", { $id: "h1", batchId: "b4", date: "2026-12-22", holidayText: "Local Festival" }],
  ]);

  const res = computeDailyCollegeStats({
    batches,
    trades,
    batchMembersMap,
    batchAttendanceMap,
    batchHolidayMap,
    selectedDate: "2026-12-22", // Tuesday
    activeBatchId: "b1",
    userBatches: [{ $id: "b1", isCurrentBatch: true }],
  });

  const b1 = res.allBatches.find((b) => b.batchId === "b1");
  assert.equal(b1.totalEnrolled, 5);
  assert.equal(b1.presentCount, 3); // s1, s2, s4 (late)
  assert.equal(b1.leaveCount, 1); // s3 (cl)
  assert.equal(b1.effectivePresent, 4);
  assert.equal(b1.pendingCount, 1); // s5
  assert.equal(b1.unmarkedCount, 0);
  assert.equal(b1.attendanceRate, 80); // 4/5 = 80%
  assert.equal(b1.healthState, "on_track");
  assert.equal(b1.isOwnerBatch, true);

  const b2 = res.allBatches.find((b) => b.batchId === "b2");
  assert.equal(b2.presentCount, 2.5); // s6, s7, 0.5*s8
  assert.equal(b2.markedUserCount, 3);
  assert.equal(b2.unmarkedCount, 1); // s9 rejected counts as unmarked
  assert.equal(b2.attendanceRate, 62.5); // 2.5/4
  assert.equal(b2.healthState, "critical");

  const b3 = res.allBatches.find((b) => b.batchId === "b3");
  assert.equal(b3.healthState, "unmarked");

  const b4 = res.allBatches.find((b) => b.batchId === "b4");
  assert.equal(b4.isHoliday, true);
  assert.equal(b4.holidayTitle, "Local Festival");
  assert.equal(b4.healthState, "holiday");

  assert.equal(res.overall.holidayBatches, 1);
  assert.equal(res.overall.unmarkedBatches, 1); // b3 only, NOT holiday b4
  assert.equal(res.overall.totalPending, 1);
  assert.equal(res.overall.belowThresholdBatches, 1); // b2
});

test("computeDailyCollegeStats automatically marks Sundays as holiday", () => {
  const res = computeDailyCollegeStats({
    batches: [{ $id: "b1", BatchName: "FIT-1", tradeId: "t1" }],
    trades: [{ $id: "t1", tradeName: "Fitter" }],
    batchMembersMap: new Map([["b1", [{ studentId: "s1" }]]]),
    batchAttendanceMap: new Map(),
    batchHolidayMap: new Map(),
    selectedDate: "2026-12-20", // Sunday
  });

  assert.equal(res.allBatches[0].isHoliday, true);
  assert.equal(res.allBatches[0].holidayTitle, "Sunday");
  assert.equal(res.allBatches[0].healthState, "holiday");
  assert.equal(res.overall.isAllHoliday, true);
  assert.equal(res.overall.unmarkedBatches, 0);
});

test("computeMonthlyCollegeStats computes average rate and <80% trainee counts", () => {
  const res = computeMonthlyCollegeStats({
    batches: [{ $id: "b1", BatchName: "ELC-1", tradeId: "t1" }],
    trades: [{ $id: "t1", tradeName: "Electrician" }],
    batchMembersMap: new Map([
      ["b1", [{ studentId: "s1" }, { studentId: "s2" }, { studentId: "s3" }]],
    ]),
    batchMonthlyStatsMap: new Map([
      [
        "b1",
        new Map([
          [
            "s1",
            {
              workingDays: 20,
              presentDays: 18,
              absentDays: 2,
              casualLeaves: 0,
              sickLeaves: 0,
              specialLeaves: 0,
              onDutyLeaves: 0,
              totalPresent: 18,
              attendancePercentage: 90,
            },
          ],
          [
            "s2",
            {
              workingDays: 20,
              presentDays: 12,
              absentDays: 6,
              casualLeaves: 2,
              sickLeaves: 0,
              specialLeaves: 0,
              onDutyLeaves: 0,
              totalPresent: 14,
              attendancePercentage: 70,
            },
          ],
        ]),
      ],
    ]),
  });

  const b1 = res.allBatches[0];
  assert.equal(b1.studentsWithStats, 2);
  assert.equal(b1.below80Count, 1);
  assert.equal(b1.attendanceRate, 80); // (18+14) / (20+20) = 32/40 = 80%
  assert.equal(b1.healthState, "on_track");
  assert.equal(res.overall.totalBelow80Students, 1);
});

test("filterAndSortBatches filters by 80% health states, pending, holiday, search, and sorts", () => {
  const sample = [
    { batchId: "1", batchName: "Alpha", tradeName: "ELC", tradeId: "t1", attendanceRate: 90, isHoliday: false, isMarked: true, pendingCount: 0, below80Count: 0, totalEnrolled: 20, absentCount: 2 },
    { batchId: "2", batchName: "Beta", tradeName: "ELC", tradeId: "t1", attendanceRate: 72, isHoliday: false, isMarked: true, pendingCount: 2, below80Count: 5, totalEnrolled: 30, absentCount: 8 },
    { batchId: "3", batchName: "Gamma", tradeName: "FIT", tradeId: "t2", attendanceRate: 50, isHoliday: false, isMarked: true, pendingCount: 0, below80Count: 12, totalEnrolled: 25, absentCount: 12 },
    { batchId: "4", batchName: "Delta", tradeName: "FIT", tradeId: "t2", attendanceRate: 0, isHoliday: false, isMarked: false, pendingCount: 0, below80Count: 0, totalEnrolled: 15, absentCount: 0 },
    { batchId: "5", batchName: "Epsilon", tradeName: "FIT", tradeId: "t2", attendanceRate: 0, isHoliday: true, isMarked: false, pendingCount: 0, below80Count: 0, totalEnrolled: 15, absentCount: 0 },
  ];

  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "on_track" }).map((b) => b.batchId),
    ["1"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "below_80" }).map((b) => b.batchId),
    ["2", "3"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "watchlist" }).map((b) => b.batchId),
    ["2"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "critical" }).map((b) => b.batchId),
    ["3"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "unmarked" }).map((b) => b.batchId),
    ["4"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "pending" }).map((b) => b.batchId),
    ["2"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, statusFilter: "holiday" }).map((b) => b.batchId),
    ["5"]
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, sortBy: "below80_desc" }).map((b) => b.batchId)[0],
    "3"
  );
  assert.deepEqual(
    filterAndSortBatches({ batches: sample, searchQuery: "gamma" }).map((b) => b.batchId),
    ["3"]
  );
});

test("CSV escaping and WhatsApp summary handle special characters cleanly", () => {
  assert.equal(escapeCsvCell('Govt ITI #1 "A & B"'), '"Govt ITI #1 ""A & B"""');

  const csv = buildCollegeAttendanceCsv({
    collegeName: 'Govt ITI #1 & "Tech"',
    dateLabel: "2026-12-22",
    viewPeriod: "daily",
    batches: [
      {
        tradeName: "Electrician & Wireman",
        batchName: "Batch #1",
        totalEnrolled: 20,
        presentCount: 16,
        leaveCount: 2,
        absentCount: 2,
        pendingCount: 0,
        unmarkedCount: 0,
        attendanceRateStr: "90.0",
        isHoliday: false,
        healthState: "on_track",
      },
    ],
  });

  assert.ok(csv.includes('"Govt ITI #1 & ""Tech"""'));
  assert.ok(csv.includes('"Batch #1"'));
  assert.ok(csv.includes("Leave"));
  assert.ok(csv.includes("Pending"));
  assert.ok(csv.includes("Holiday"));

  const summary = buildWhatsAppSummaryText({
    collegeName: "Govt ITI",
    dateLabel: "Tue, Dec 22, 2026",
    viewPeriod: "daily",
    overall: {
      percentage: "75.0",
      totalEnrolled: 40,
      totalPresent: 26,
      totalLeave: 4,
      totalAbsent: 8,
      totalPending: 2,
      fullyMarkedBatches: 1,
      totalBatches: 2,
      holidayBatches: 0,
    },
    batches: [
      { batchName: "ELC-1", isHoliday: false, isMarked: true, attendanceRate: 70, attendanceRateStr: "70.0" },
      { batchName: "FIT-1", isHoliday: false, isMarked: false, attendanceRate: 0, attendanceRateStr: "0.0" },
    ],
  });

  assert.ok(summary.includes(`Target: ${ITI_COMPULSORY_THRESHOLD}%`));
  assert.ok(summary.includes("Pending Verification: 2"));
  assert.ok(summary.includes("Unmarked Batches (1): FIT-1"));
  assert.ok(summary.includes("Below 80% Target (1): ELC-1 (70.0%)"));
});
