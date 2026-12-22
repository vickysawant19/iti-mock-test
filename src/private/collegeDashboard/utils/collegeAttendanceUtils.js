import { isSunday, parseISO } from "date-fns";
import { attendanceAnalyticsService } from "../../../services/attendance/attendanceAnalyticsService.js";

export const ITI_COMPULSORY_THRESHOLD = 80;
export const WATCHLIST_THRESHOLD = 65;

export const STATUS_STYLES = {
  on_track: {
    label: "On Track",
    text: "text-emerald-600 dark:text-emerald-400",
    badge:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70",
    border: "hover:border-emerald-400 dark:hover:border-emerald-600",
    bar: "bg-emerald-500",
    pill: "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300",
  },
  watchlist: {
    label: "Watchlist",
    text: "text-amber-600 dark:text-amber-400",
    badge:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70",
    border: "hover:border-amber-400 dark:hover:border-amber-600",
    bar: "bg-amber-500",
    pill: "bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300",
  },
  critical: {
    label: "Critical",
    text: "text-rose-600 dark:text-rose-400",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70",
    border: "hover:border-rose-400 dark:hover:border-rose-600",
    bar: "bg-rose-500",
    pill: "bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300",
  },
  holiday: {
    label: "Holiday",
    text: "text-violet-600 dark:text-violet-400",
    badge:
      "bg-violet-50 text-violet-700 border-violet-200/80 dark:bg-violet-950/60 dark:text-violet-300 dark:border-violet-800/70",
    border: "hover:border-violet-400 dark:hover:border-violet-600",
    bar: "bg-violet-500",
    pill: "bg-violet-50 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300",
  },
  unmarked: {
    label: "Unmarked",
    text: "text-slate-500 dark:text-slate-400",
    badge:
      "bg-slate-100 text-slate-600 border-slate-200/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700",
    border: "hover:border-slate-400 dark:hover:border-slate-600",
    bar: "bg-slate-400",
    pill: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
  },
};

export function formatLeaveCode(leaveType) {
  const lt = String(leaveType || "").toUpperCase();
  if (lt === "CASUAL" || lt === "CL") return "CL";
  if (lt === "SICK" || lt === "SL") return "SL";
  if (lt === "SPECIAL" || lt === "SPL") return "SPL";
  if (lt === "ON_DUTY" || lt === "OD") return "OD";
  return "LV";
}

export function classifyAttendanceRecord(record) {
  if (!record) {
    return { status: "unmarked", leaveType: null, verificationStatus: "VERIFIED" };
  }

  const norm = attendanceAnalyticsService.normalizeRecord(record);
  if (!norm) {
    return { status: "unmarked", leaveType: null, verificationStatus: "VERIFIED" };
  }

  const verificationStatus = String(norm.verificationStatus || "VERIFIED").toUpperCase();

  if (verificationStatus === "REJECTED") {
    return { status: "rejected", leaveType: null, verificationStatus };
  }

  if (verificationStatus === "PENDING") {
    return {
      status: "pending",
      leaveType: norm.leaveType || null,
      verificationStatus,
    };
  }

  if (norm.attendanceStatus === "PRESENT") {
    return { status: "present", leaveType: null, verificationStatus };
  }
  if (norm.attendanceStatus === "LATE") {
    return { status: "late", leaveType: null, verificationStatus };
  }
  if (norm.attendanceStatus === "HALF_DAY") {
    return { status: "half_day", leaveType: null, verificationStatus };
  }
  if (norm.attendanceStatus === "LEAVE") {
    return {
      status: "leave",
      leaveType: norm.leaveType || "CASUAL",
      verificationStatus,
    };
  }
  if (norm.attendanceStatus === "ABSENT") {
    return { status: "absent", leaveType: null, verificationStatus };
  }

  return { status: "unmarked", leaveType: null, verificationStatus };
}

export function getBatchHealthState(batch) {
  if (batch?.isHoliday) return "holiday";
  if (!batch?.isMarked) return "unmarked";
  const rate = Number(batch?.attendanceRate ?? 0);
  if (rate >= ITI_COMPULSORY_THRESHOLD) return "on_track";
  if (rate >= WATCHLIST_THRESHOLD) return "watchlist";
  return "critical";
}

function getRecordTimestamp(doc) {
  const raw = doc?.$updatedAt || doc?.$createdAt || "";
  const ms = raw ? Date.parse(raw) : 0;
  return Number.isFinite(ms) ? ms : 0;
}

function deduplicateAttendanceByUser(records = [], memberIdSet = new Set()) {
  const byUser = new Map();

  (records || []).forEach((doc) => {
    if (!doc?.userId) return;
    if (memberIdSet.size > 0 && !memberIdSet.has(doc.userId)) return;

    const current = byUser.get(doc.userId);
    if (!current) {
      byUser.set(doc.userId, doc);
      return;
    }

    const currRejected = String(current.verificationStatus || "").toUpperCase() === "REJECTED";
    const nextRejected = String(doc.verificationStatus || "").toUpperCase() === "REJECTED";

    if (currRejected && !nextRejected) {
      byUser.set(doc.userId, doc);
      return;
    }
    if (!currRejected && nextRejected) {
      return;
    }
    if (getRecordTimestamp(doc) >= getRecordTimestamp(current)) {
      byUser.set(doc.userId, doc);
    }
  });

  return [...byUser.values()];
}

function resolveBatchTradeId(batch) {
  return typeof batch?.tradeId === "object" ? batch.tradeId?.$id : batch?.tradeId;
}

function safeIsSunday(dateStr) {
  if (!dateStr || typeof dateStr !== "string") return false;
  try {
    return isSunday(parseISO(dateStr.substring(0, 10)));
  } catch {
    return false;
  }
}

export function computeDailyCollegeStats({
  batches = [],
  trades = [],
  batchMembersMap = new Map(),
  batchAttendanceMap = new Map(),
  batchHolidayMap = new Map(),
  selectedDate = "",
  activeBatchId = null,
  userBatches = [],
}) {
  const isSundayDate = safeIsSunday(selectedDate);
  const ownedBatchIds = new Set((userBatches || []).map((b) => b?.$id).filter(Boolean));

  const processedBatches = (batches || []).map((batch) => {
    const members = batchMembersMap.get(batch.$id) || [];
    const memberIdSet = new Set(members.map((m) => m.studentId).filter(Boolean));
    const rawAttendance = batchAttendanceMap.get(batch.$id) || [];
    const attendance =
      memberIdSet.size > 0 ? deduplicateAttendanceByUser(rawAttendance, memberIdSet) : [];

    const holidayDoc = batchHolidayMap.get(batch.$id) || null;
    const isHoliday = Boolean(holidayDoc || isSundayDate);
    const holidayTitle =
      holidayDoc?.holidayText ||
      holidayDoc?.title ||
      (isSundayDate ? "Sunday" : null);

    let presentRawCount = 0;
    let presentCount = 0;
    let absentCount = 0;
    let leaveCount = 0;
    let lateCount = 0;
    let halfDayCount = 0;
    let pendingCount = 0;

    attendance.forEach((doc) => {
      const classified = classifyAttendanceRecord(doc);
      if (classified.status === "rejected") return;
      if (classified.status === "pending") {
        pendingCount += 1;
      } else if (classified.status === "present") {
        presentRawCount += 1;
        presentCount += 1;
      } else if (classified.status === "late") {
        lateCount += 1;
        presentRawCount += 1;
        presentCount += 1;
      } else if (classified.status === "half_day") {
        halfDayCount += 1;
        presentRawCount += 1;
        presentCount += 0.5;
      } else if (classified.status === "leave") {
        leaveCount += 1;
      } else if (classified.status === "absent") {
        absentCount += 1;
      }
    });

    const totalEnrolled = members.length;
    const markedUserCount = presentRawCount + leaveCount + absentCount;
    const effectivePresent = presentCount + leaveCount;
    const unmarkedCount = Math.max(0, totalEnrolled - markedUserCount - pendingCount);
    const totalMarked = markedUserCount + pendingCount;
    const isMarked = totalMarked > 0;
    const isFullyMarked = totalEnrolled > 0 && markedUserCount >= totalEnrolled;

    const rawRate =
      totalEnrolled > 0 ? (effectivePresent / totalEnrolled) * 100 : 0;
    const attendanceRate = isHoliday
      ? 0
      : Math.min(100, parseFloat(rawRate.toFixed(1)));

    const tradeId = resolveBatchTradeId(batch);
    const matchedTrade = (trades || []).find((t) => t.$id === tradeId);

    const isActiveBatch =
      batch.$id === activeBatchId ||
      (userBatches || []).some((ub) => ub.$id === batch.$id && ub.isCurrentBatch);

    const batchObj = {
      batchId: batch.$id,
      batchName: batch.BatchName || batch.batchName || "Unnamed Batch",
      tradeId,
      tradeName: matchedTrade?.tradeName || "General Trade",
      tradeCode: matchedTrade?.tradeCode || "",
      teacherId: batch.teacherId,
      isActiveBatch,
      isOwnerBatch: ownedBatchIds.has(batch.$id),
      isHoliday,
      holidayTitle,
      totalEnrolled,
      totalMarked,
      markedUserCount,
      presentCount,
      effectivePresent,
      absentCount,
      leaveCount,
      lateCount,
      halfDayCount,
      pendingCount,
      unmarkedCount,
      isMarked,
      isFullyMarked,
      attendanceRate,
      attendanceRateStr: attendanceRate.toFixed(1),
      members,
      attendanceRecords: attendance,
      below80Count: 0,
      avgWorkingDays: 0,
      studentsWithStats: 0,
    };

    batchObj.healthState = getBatchHealthState(batchObj);
    return batchObj;
  });

  return aggregateCollegeOutput(processedBatches, trades);
}

export function computeMonthlyCollegeStats({
  batches = [],
  trades = [],
  batchMembersMap = new Map(),
  batchMonthlyStatsMap = new Map(),
  activeBatchId = null,
  userBatches = [],
}) {
  const ownedBatchIds = new Set((userBatches || []).map((b) => b?.$id).filter(Boolean));

  const processedBatches = (batches || []).map((batch) => {
    const members = batchMembersMap.get(batch.$id) || [];
    const statsMap = batchMonthlyStatsMap.get(batch.$id) || new Map();

    let sumWorkingDays = 0;
    let sumTotalPresent = 0;
    let sumPresentDays = 0;
    let sumAbsentDays = 0;
    let sumLeaveDays = 0;
    let studentsWithStats = 0;
    let below80Count = 0;

    members.forEach((m) => {
      const s = statsMap.get(m.studentId);
      if (!s) return;
      const working = Number(s.workingDays || 0);
      const totalP = Number(s.totalPresent || 0);
      const presentD = Number(s.presentDays || 0);
      const absentD = Number(s.absentDays || 0);
      const leaveD =
        Number(s.casualLeaves || 0) +
        Number(s.sickLeaves || 0) +
        Number(s.specialLeaves || 0) +
        Number(s.onDutyLeaves || 0);
      const pct =
        s.attendancePercentage != null
          ? Number(s.attendancePercentage)
          : working > 0
          ? (totalP / working) * 100
          : 0;

      studentsWithStats += 1;
      sumWorkingDays += working;
      sumTotalPresent += totalP;
      sumPresentDays += presentD;
      sumAbsentDays += absentD;
      sumLeaveDays += leaveD;

      if (working > 0 && pct < ITI_COMPULSORY_THRESHOLD) {
        below80Count += 1;
      }
    });

    const totalEnrolled = members.length;
    const isMarked = studentsWithStats > 0;
    const isFullyMarked = totalEnrolled > 0 && studentsWithStats >= totalEnrolled;
    const avgWorkingDays =
      studentsWithStats > 0 ? Math.round(sumWorkingDays / studentsWithStats) : 0;

    const rawRate =
      sumWorkingDays > 0 ? (sumTotalPresent / sumWorkingDays) * 100 : 0;
    const attendanceRate = Math.min(100, parseFloat(rawRate.toFixed(1)));

    const tradeId = resolveBatchTradeId(batch);
    const matchedTrade = (trades || []).find((t) => t.$id === tradeId);

    const isActiveBatch =
      batch.$id === activeBatchId ||
      (userBatches || []).some((ub) => ub.$id === batch.$id && ub.isCurrentBatch);

    const batchObj = {
      batchId: batch.$id,
      batchName: batch.BatchName || batch.batchName || "Unnamed Batch",
      tradeId,
      tradeName: matchedTrade?.tradeName || "General Trade",
      tradeCode: matchedTrade?.tradeCode || "",
      teacherId: batch.teacherId,
      isActiveBatch,
      isOwnerBatch: ownedBatchIds.has(batch.$id),
      isHoliday: false,
      holidayTitle: null,
      totalEnrolled,
      totalMarked: studentsWithStats,
      markedUserCount: studentsWithStats,
      presentCount: sumPresentDays,
      effectivePresent: sumTotalPresent,
      absentCount: sumAbsentDays,
      leaveCount: sumLeaveDays,
      lateCount: 0,
      halfDayCount: 0,
      pendingCount: 0,
      unmarkedCount: Math.max(0, totalEnrolled - studentsWithStats),
      sumWorkingDays,
      sumTotalPresent,
      avgWorkingDays,
      studentsWithStats,
      below80Count,
      isMarked,
      isFullyMarked,
      attendanceRate,
      attendanceRateStr: attendanceRate.toFixed(1),
      members,
      attendanceRecords: [],
      monthlyStatsMap: statsMap,
    };

    batchObj.healthState = getBatchHealthState(batchObj);
    return batchObj;
  });

  return aggregateCollegeOutput(processedBatches, trades);
}

function aggregateCollegeOutput(processedBatches, trades) {
  const tradeGroups = (trades || []).map((trade) => {
    const tradeBatches = processedBatches.filter((b) => b.tradeId === trade.$id);
    const nonHolidayBatches = tradeBatches.filter((b) => !b.isHoliday);

    const totalEnrolled = tradeBatches.reduce((acc, b) => acc + b.totalEnrolled, 0);
    const totalPresent = tradeBatches.reduce((acc, b) => acc + b.presentCount, 0);
    const totalEffectivePresent = tradeBatches.reduce(
      (acc, b) => acc + b.effectivePresent,
      0
    );
    const totalAbsent = tradeBatches.reduce((acc, b) => acc + b.absentCount, 0);
    const totalLeave = tradeBatches.reduce((acc, b) => acc + b.leaveCount, 0);
    const totalPending = tradeBatches.reduce((acc, b) => acc + b.pendingCount, 0);
    const totalUnmarked = tradeBatches.reduce((acc, b) => acc + b.unmarkedCount, 0);
    const totalBelow80Students = tradeBatches.reduce(
      (acc, b) => acc + (b.below80Count || 0),
      0
    );
    const sumWorkingDays = tradeBatches.reduce(
      (acc, b) => acc + (b.sumWorkingDays || 0),
      0
    );

    const denominator =
      sumWorkingDays > 0
        ? sumWorkingDays
        : nonHolidayBatches.reduce((acc, b) => acc + b.totalEnrolled, 0);
    const rawRate =
      denominator > 0 ? (totalEffectivePresent / denominator) * 100 : 0;
    const attendanceRate = Math.min(100, parseFloat(rawRate.toFixed(1)));

    return {
      tradeId: trade.$id,
      tradeName: trade.tradeName,
      tradeCode: trade.tradeCode,
      batches: tradeBatches,
      totalEnrolled,
      totalPresent,
      totalEffectivePresent,
      totalAbsent,
      totalLeave,
      totalPending,
      totalUnmarked,
      totalBelow80Students,
      attendanceRate,
      attendanceRateStr: attendanceRate.toFixed(1),
      batchesCount: tradeBatches.length,
    };
  });

  const nonHolidayBatches = processedBatches.filter((b) => !b.isHoliday);
  const collegeEnrolled = processedBatches.reduce(
    (acc, b) => acc + b.totalEnrolled,
    0
  );
  const collegePresent = processedBatches.reduce(
    (acc, b) => acc + b.presentCount,
    0
  );
  const collegeEffectivePresent = processedBatches.reduce(
    (acc, b) => acc + b.effectivePresent,
    0
  );
  const collegeAbsent = processedBatches.reduce((acc, b) => acc + b.absentCount, 0);
  const collegeLeave = processedBatches.reduce((acc, b) => acc + b.leaveCount, 0);
  const collegePending = processedBatches.reduce(
    (acc, b) => acc + b.pendingCount,
    0
  );
  const collegeUnmarked = processedBatches.reduce(
    (acc, b) => acc + b.unmarkedCount,
    0
  );
  const totalBelow80Students = processedBatches.reduce(
    (acc, b) => acc + (b.below80Count || 0),
    0
  );
  const sumWorkingDays = processedBatches.reduce(
    (acc, b) => acc + (b.sumWorkingDays || 0),
    0
  );

  const totalBatches = processedBatches.length;
  const holidayBatches = processedBatches.filter((b) => b.isHoliday).length;
  const fullyMarkedBatches = nonHolidayBatches.filter((b) => b.isFullyMarked).length;
  const unmarkedBatches = nonHolidayBatches.filter((b) => !b.isMarked).length;
  const pendingBatches = processedBatches.filter((b) => b.pendingCount > 0).length;
  const belowThresholdBatches = nonHolidayBatches.filter(
    (b) => b.isMarked && b.attendanceRate < ITI_COMPULSORY_THRESHOLD
  ).length;
  const onTrackBatches = nonHolidayBatches.filter(
    (b) => b.isMarked && b.attendanceRate >= ITI_COMPULSORY_THRESHOLD
  ).length;

  const denominator =
    sumWorkingDays > 0
      ? sumWorkingDays
      : nonHolidayBatches.reduce((acc, b) => acc + b.totalEnrolled, 0);
  const overallRateNum =
    denominator > 0
      ? Math.min(100, parseFloat(((collegeEffectivePresent / denominator) * 100).toFixed(1)))
      : 0;

  return {
    allBatches: processedBatches,
    trades: tradeGroups,
    overall: {
      totalEnrolled: collegeEnrolled,
      totalPresent: collegePresent,
      totalEffectivePresent: collegeEffectivePresent,
      totalAbsent: collegeAbsent,
      totalLeave: collegeLeave,
      totalPending: collegePending,
      totalUnmarked: collegeUnmarked,
      totalBelow80Students,
      percentage: overallRateNum.toFixed(1),
      percentageNum: overallRateNum,
      totalBatches,
      holidayBatches,
      fullyMarkedBatches,
      unmarkedBatches,
      pendingBatches,
      belowThresholdBatches,
      onTrackBatches,
      isAllHoliday: totalBatches > 0 && holidayBatches === totalBatches,
    },
  };
}

export function filterAndSortBatches({
  batches = [],
  searchQuery = "",
  selectedTradeFilter = "all",
  selectedBatchFilter = "all",
  statusFilter = "all",
  sortBy = "percentage_desc",
}) {
  let result = [...(batches || [])];

  if (searchQuery.trim()) {
    const q = searchQuery.toLowerCase().trim();
    result = result.filter(
      (b) =>
        b.batchName.toLowerCase().includes(q) ||
        b.tradeName.toLowerCase().includes(q) ||
        (b.tradeCode && b.tradeCode.toLowerCase().includes(q))
    );
  }

  if (selectedTradeFilter !== "all") {
    result = result.filter((b) => b.tradeId === selectedTradeFilter);
  }

  if (selectedBatchFilter === "active_only") {
    result = result.filter((b) => b.isActiveBatch);
  } else if (selectedBatchFilter !== "all") {
    result = result.filter((b) => b.batchId === selectedBatchFilter);
  }

  if (statusFilter === "on_track") {
    result = result.filter(
      (b) => !b.isHoliday && b.isMarked && b.attendanceRate >= ITI_COMPULSORY_THRESHOLD
    );
  } else if (statusFilter === "below_80") {
    result = result.filter(
      (b) =>
        !b.isHoliday &&
        b.isMarked &&
        (b.attendanceRate < ITI_COMPULSORY_THRESHOLD || (b.below80Count || 0) > 0)
    );
  } else if (statusFilter === "watchlist") {
    result = result.filter(
      (b) =>
        !b.isHoliday &&
        b.isMarked &&
        b.attendanceRate >= WATCHLIST_THRESHOLD &&
        b.attendanceRate < ITI_COMPULSORY_THRESHOLD
    );
  } else if (statusFilter === "critical") {
    result = result.filter(
      (b) => !b.isHoliday && b.isMarked && b.attendanceRate < WATCHLIST_THRESHOLD
    );
  } else if (statusFilter === "unmarked") {
    result = result.filter((b) => !b.isHoliday && !b.isMarked);
  } else if (statusFilter === "pending") {
    result = result.filter((b) => (b.pendingCount || 0) > 0);
  } else if (statusFilter === "holiday") {
    result = result.filter((b) => b.isHoliday);
  }

  result.sort((a, b) => {
    if (sortBy === "percentage_desc") return b.attendanceRate - a.attendanceRate;
    if (sortBy === "percentage_asc") return a.attendanceRate - b.attendanceRate;
    if (sortBy === "students_desc") return b.totalEnrolled - a.totalEnrolled;
    if (sortBy === "absent_desc") return b.absentCount - a.absentCount;
    if (sortBy === "below80_desc") return (b.below80Count || 0) - (a.below80Count || 0);
    if (sortBy === "name_asc") return a.batchName.localeCompare(b.batchName);
    return 0;
  });

  return result;
}

export function computeFilteredMetrics(filteredBatches = [], viewPeriod = "daily") {
  const nonHoliday = filteredBatches.filter((b) => !b.isHoliday);
  const totalEnrolled = filteredBatches.reduce((acc, b) => acc + b.totalEnrolled, 0);
  const present = filteredBatches.reduce((acc, b) => acc + b.presentCount, 0);
  const effectivePresent = filteredBatches.reduce(
    (acc, b) => acc + b.effectivePresent,
    0
  );
  const absent = filteredBatches.reduce((acc, b) => acc + b.absentCount, 0);
  const leave = filteredBatches.reduce((acc, b) => acc + b.leaveCount, 0);
  const pending = filteredBatches.reduce((acc, b) => acc + (b.pendingCount || 0), 0);
  const unmarked = filteredBatches.reduce((acc, b) => acc + b.unmarkedCount, 0);
  const below80Students = filteredBatches.reduce(
    (acc, b) => acc + (b.below80Count || 0),
    0
  );
  const onTrackBatches = nonHoliday.filter(
    (b) => b.isMarked && b.attendanceRate >= ITI_COMPULSORY_THRESHOLD
  ).length;
  const belowThresholdBatches = nonHoliday.filter(
    (b) => b.isMarked && b.attendanceRate < ITI_COMPULSORY_THRESHOLD
  ).length;
  const sumWorkingDays = filteredBatches.reduce(
    (acc, b) => acc + (b.sumWorkingDays || 0),
    0
  );

  const denominator =
    viewPeriod === "monthly"
      ? sumWorkingDays
      : nonHoliday.reduce((acc, b) => acc + b.totalEnrolled, 0);

  const rateNum =
    denominator > 0
      ? Math.min(100, parseFloat(((effectivePresent / denominator) * 100).toFixed(1)))
      : 0;

  return {
    totalEnrolled,
    present,
    effectivePresent,
    absent,
    leave,
    pending,
    unmarked,
    below80Students,
    onTrackBatches,
    belowThresholdBatches,
    rate: rateNum.toFixed(1),
    rateNum,
    count: filteredBatches.length,
    isAllHoliday:
      filteredBatches.length > 0 && nonHoliday.length === 0,
  };
}

export function escapeCsvCell(value) {
  const str = String(value ?? "");
  return `"${str.replace(/"/g, '""')}"`;
}

export function buildCollegeAttendanceCsv({
  batches = [],
  collegeName = "College",
  dateLabel = "",
  viewPeriod = "daily",
}) {
  if (viewPeriod === "monthly") {
    const headers = [
      "College",
      "Month",
      "Trade Name",
      "Batch Name",
      "Total Enrolled",
      "Students With Stats",
      "Avg Working Days",
      "Below 80% Trainees",
      "Monthly Attendance Rate (%)",
      "Status",
    ];

    const rows = batches.map((b) =>
      [
        escapeCsvCell(collegeName),
        escapeCsvCell(dateLabel),
        escapeCsvCell(b.tradeName),
        escapeCsvCell(b.batchName),
        b.totalEnrolled,
        b.studentsWithStats || 0,
        b.avgWorkingDays || 0,
        b.below80Count || 0,
        escapeCsvCell(`${b.attendanceRateStr}%`),
        escapeCsvCell(STATUS_STYLES[b.healthState]?.label || "Unmarked"),
      ].join(",")
    );

    return [headers.join(","), ...rows].join("\n");
  }

  const headers = [
    "College",
    "Date",
    "Trade Name",
    "Batch Name",
    "Total Enrolled",
    "Present",
    "Leave",
    "Absent",
    "Pending",
    "Unmarked",
    "Attendance Rate (%)",
    "Holiday",
    "Status",
  ];

  const rows = batches.map((b) =>
    [
      escapeCsvCell(collegeName),
      escapeCsvCell(dateLabel),
      escapeCsvCell(b.tradeName),
      escapeCsvCell(b.batchName),
      b.totalEnrolled,
      b.presentCount,
      b.leaveCount,
      b.absentCount,
      b.pendingCount || 0,
      b.unmarkedCount,
      escapeCsvCell(b.isHoliday ? "Holiday" : `${b.attendanceRateStr}%`),
      escapeCsvCell(b.isHoliday ? b.holidayTitle || "Holiday" : "No"),
      escapeCsvCell(STATUS_STYLES[b.healthState]?.label || "Unmarked"),
    ].join(",")
  );

  return [headers.join(","), ...rows].join("\n");
}

export function downloadCsvFile(csvString, filename) {
  const blob = new Blob(["\uFEFF" + csvString], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function buildWhatsAppSummaryText({
  collegeName = "College",
  dateLabel = "",
  viewPeriod = "daily",
  overall = {},
  batches = [],
}) {
  const periodTitle =
    viewPeriod === "monthly" ? "Monthly ITI Attendance Report" : "Daily Attendance Report";
  const lines = [
    `*${collegeName}*`,
    `${periodTitle} — ${dateLabel}`,
    "",
  ];

  if (viewPeriod === "daily" && overall.isAllHoliday) {
    lines.push("Status: Holiday (No classes scheduled)");
    return lines.join("\n");
  }

  lines.push(`Overall Rate: *${overall.percentage || "0.0"}%* (Target: ${ITI_COMPULSORY_THRESHOLD}%)`);
  lines.push(`Enrolled: ${overall.totalEnrolled || 0}`);

  if (viewPeriod === "monthly") {
    lines.push(`Trainees Below 80%: ${overall.totalBelow80Students || 0}`);
    lines.push(
      `Batches On Track (≥80%): ${overall.onTrackBatches || 0}/${overall.totalBatches || 0}`
    );
  } else {
    lines.push(
      `Present: ${overall.totalPresent || 0} | Leave: ${overall.totalLeave || 0} | Absent: ${overall.totalAbsent || 0}`
    );
    if ((overall.totalPending || 0) > 0) {
      lines.push(`Pending Verification: ${overall.totalPending}`);
    }
    lines.push(
      `Marking Coverage: ${overall.fullyMarkedBatches || 0}/${overall.totalBatches - (overall.holidayBatches || 0)} batches`
    );
  }

  const unmarked = batches.filter((b) => !b.isHoliday && !b.isMarked);
  if (unmarked.length > 0) {
    lines.push("");
    lines.push(
      `Unmarked Batches (${unmarked.length}): ${unmarked.map((b) => b.batchName).join(", ")}`
    );
  }

  const below80 = batches.filter(
    (b) => !b.isHoliday && b.isMarked && b.attendanceRate < ITI_COMPULSORY_THRESHOLD
  );
  if (below80.length > 0) {
    lines.push("");
    lines.push(
      `Below ${ITI_COMPULSORY_THRESHOLD}% Target (${below80.length}): ${below80
        .map((b) => `${b.batchName} (${b.attendanceRateStr}%)`)
        .join(", ")}`
    );
  }

  return lines.join("\n");
}
