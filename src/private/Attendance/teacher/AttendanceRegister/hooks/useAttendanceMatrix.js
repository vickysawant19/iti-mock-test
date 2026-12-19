import { useMemo } from "react";

const STATUS_CATEGORY_MAP = Object.freeze({
  present: "present",
  p: "present",
  absent: "absent",
  a: "absent",
  casual: "casual",
  cl: "casual",
  leave: "casual",
  sick: "sick",
  sl: "sick",
  special: "special",
  spl: "special",
  on_duty: "on_duty",
  od: "on_duty",
  half_day: "half_day",
  halfday: "half_day",
  hd: "half_day",
  late: "late",
  l: "late",
});

export const classifyAttendanceStatus = (statusRaw) =>
  STATUS_CATEGORY_MAP[String(statusRaw || "").trim().toLowerCase()] || null;

/**
 * High-performance memoized hook that transforms raw students, attendance records,
 * and holidays into a pre-calculated matrix.
 *
 * Key optimizations:
 * - Computes `dayMeta` once per month (31 iterations max) instead of calling
 *   date-fns `format()` per student × day (N × 31 × 2 calls).
 * - Precomputes `markedDatesSet` for O(1) header "Edit / Mark" button checks.
 * - Precomputes daily column totals & Previous/Summary group totals in one pass.
 */
export const useAttendanceMatrix = ({
  students = [],
  monthDates = [],
  selectedMonth,
  holidays = new Map(),
  attendanceMap = new Map(),
  rawAttendanceMap = new Map(),
  calculatePreviousMonthsData = new Map(),
  currentMonthlyStatsMap = new Map(),
  formatDate,
}) => {
  const sy = selectedMonth ? selectedMonth.getFullYear() : new Date().getFullYear();
  const sm = selectedMonth ? selectedMonth.getMonth() + 1 : new Date().getMonth() + 1; // 1-12

  /**
   * 1. Precompute per-day metadata once for the active month
   */
  const dayMeta = useMemo(() => {
    if (!monthDates || monthDates.length === 0 || !formatDate) return [];
    const todayStr = formatDate(new Date(), "yyyy-MM-dd");

    return monthDates.map((date) => {
      const dateObj = new Date(sy, sm - 1, date);
      const fullDate = formatDate(dateObj, "yyyy-MM-dd");
      const dayShort = formatDate(dateObj, "EEE");
      const dateTitleFmt = formatDate(dateObj, "dd MMM yyyy (EEE)");
      const isHoliday = holidays?.has(fullDate) || false;
      const holidayData = isHoliday ? holidays.get(fullDate) : null;
      const holidayText = holidayData?.holidayText || "Holiday";
      const isSunday = dateObj.getDay() === 0;

      return {
        date,
        dateObj,
        fullDate,
        dayShort,
        dateTitleFmt,
        isHoliday,
        holidayData,
        holidayText,
        isSunday,
        isFuture: fullDate > todayStr,
      };
    });
  }, [monthDates, sy, sm, holidays, formatDate]);

  const hasAnyHolidaysInMonth = useMemo(
    () => dayMeta.some((d) => d.isHoliday),
    [dayMeta]
  );

  /**
   * 2. Precompute which dates have at least one attendance mark (O(1) lookup in thead)
   */
  const markedDatesSet = useMemo(() => {
    const set = new Set();
    if (!attendanceMap || attendanceMap.size === 0) return set;
    for (const inner of attendanceMap.values()) {
      if (!inner) continue;
      for (const [dateStr, val] of inner.entries()) {
        if (val) set.add(dateStr);
      }
    }
    return set;
  }, [attendanceMap]);

  /**
   * 3. Pre-format all student rows and dates in a single pass
   */
  const formattedRows = useMemo(() => {
    if (!students || students.length === 0 || dayMeta.length === 0) return [];

    return students.map((student, idx) => {
      const studentRecords = attendanceMap?.get(student.userId);
      const rawStudentRecords = rawAttendanceMap?.get(student.userId);
      const prevMonthData = calculatePreviousMonthsData?.get(student.userId) || {
        workingDays: 0,
        presentDays: 0,
        absentDays: 0,
      };

      const enrollDateStr =
        !student.isTeacher && student.enrollmentDate
          ? String(student.enrollmentDate).substring(0, 10)
          : null;

      let rawPresentDays = 0;
      let currentMonthWorkingDays = 0;
      let currentMonthAbsentDays = 0;
      let currentMonthCasualLeaves = 0;
      let currentMonthSickLeaves = 0;
      let currentMonthSpecialLeaves = 0;
      let currentMonthOnDutyLeaves = 0;

      const days = dayMeta.map((meta) => {
        const isNotEnrolled = enrollDateStr ? meta.fullDate < enrollDateStr : false;
        const statusRaw = studentRecords ? studentRecords.get(meta.fullDate) || null : null;
        const rawRecord = rawStudentRecords ? rawStudentRecords.get(meta.fullDate) || null : null;

        if (!isNotEnrolled && !meta.isHoliday) {
          if (rawRecord?.verificationStatus !== "PENDING") {
            currentMonthWorkingDays++;
            const cat = classifyAttendanceStatus(statusRaw);
            if (cat === "present") rawPresentDays++;
            else if (cat === "absent") currentMonthAbsentDays++;
            else if (cat === "casual") currentMonthCasualLeaves++;
            else if (cat === "sick") currentMonthSickLeaves++;
            else if (cat === "special") currentMonthSpecialLeaves++;
            else if (cat === "on_duty") currentMonthOnDutyLeaves++;
          }
        }

        return {
          date: meta.date,
          fullDate: meta.fullDate,
          dateObj: meta.dateObj,
          dateTitleFmt: meta.dateTitleFmt,
          isNotEnrolled,
          enrollDateStr,
          isHoliday: meta.isHoliday,
          holidayData: meta.holidayData,
          holidayText: meta.holidayText,
          status: statusRaw,
          rawRecord,
        };
      });

      const currentMonthPresentDays =
        rawPresentDays +
        currentMonthCasualLeaves +
        currentMonthSickLeaves +
        currentMonthSpecialLeaves +
        currentMonthOnDutyLeaves;

      const currentMonthPercentage =
        currentMonthWorkingDays > 0
          ? ((currentMonthPresentDays / currentMonthWorkingDays) * 100).toFixed(1)
          : 0;

      const prevMonthWorkingDays = prevMonthData.workingDays || 0;
      const prevMonthCasual =
        prevMonthData.casualLeaves ??
        prevMonthData.leaveBreakdown?.CASUAL ??
        prevMonthData.casualDays ??
        0;
      const prevMonthSick =
        prevMonthData.sickLeaves ??
        prevMonthData.leaveBreakdown?.SICK ??
        prevMonthData.sickDays ??
        0;
      const prevMonthSpecial =
        prevMonthData.specialLeaves ??
        prevMonthData.leaveBreakdown?.SPECIAL ??
        prevMonthData.specialDays ??
        0;
      const prevMonthOnDuty =
        prevMonthData.onDutyLeaves ??
        prevMonthData.leaveBreakdown?.ON_DUTY ??
        prevMonthData.onDutyDays ??
        0;
      const prevMonthLeaveTotal =
        prevMonthCasual + prevMonthSick + prevMonthSpecial + prevMonthOnDuty;
      const prevMonthTotalPresent =
        prevMonthData.totalPresent !== undefined
          ? prevMonthData.totalPresent
          : prevMonthData.presentDays || 0;
      const prevMonthRawPresent =
        prevMonthData.rawPresentDays !== undefined
          ? prevMonthData.rawPresentDays
          : prevMonthData.presentDays !== undefined && prevMonthData.totalPresent !== undefined
          ? prevMonthData.presentDays
          : Math.max(0, prevMonthTotalPresent - prevMonthLeaveTotal);
      const prevMonthAbsentDays = prevMonthData.absentDays || 0;
      const prevMonthPercentage =
        prevMonthData.percentage !== undefined
          ? prevMonthData.percentage
          : prevMonthWorkingDays > 0
          ? ((prevMonthTotalPresent / prevMonthWorkingDays) * 100).toFixed(1)
          : 0;

      return {
        student,
        idx,
        days,
        stats: {
          rawPresentDays,
          currentMonthWorkingDays,
          currentMonthAbsentDays,
          currentMonthCasualLeaves,
          currentMonthSickLeaves,
          currentMonthSpecialLeaves,
          currentMonthOnDutyLeaves,
          currentMonthPresentDays,
          currentMonthPercentage,
          prevMonthWorkingDays,
          prevMonthCasual,
          prevMonthSick,
          prevMonthSpecial,
          prevMonthOnDuty,
          prevMonthRawPresent,
          prevMonthAbsentDays,
          prevMonthPercentage,
        },
      };
    });
  }, [
    students,
    dayMeta,
    attendanceMap,
    rawAttendanceMap,
    calculatePreviousMonthsData,
  ]);

  /**
   * 4. Separate teacher vs non-teacher student rows
   */
  const teacherRows = useMemo(
    () => formattedRows.filter((r) => r.student.isTeacher),
    [formattedRows]
  );

  const studentRows = useMemo(
    () => formattedRows.filter((r) => !r.student.isTeacher),
    [formattedRows]
  );

  const nonTeacherCount = studentRows.length;

  /**
   * 5. Pre-compute daily column totals for footer (O(1) lookup per footer cell)
   */
  const dailyColumnTotals = useMemo(() => {
    const totalsMap = new Map();
    if (!studentRows.length || !dayMeta.length) return totalsMap;

    dayMeta.forEach((meta, dateIdx) => {
      const counts = {
        presentCount: 0,
        absentCount: 0,
        casualCount: 0,
        sickCount: 0,
        specialCount: 0,
        onDutyCount: 0,
        halfDayCount: 0,
        lateCount: 0,
        totalMarkedCount: 0,
      };

      for (let i = 0; i < studentRows.length; i++) {
        const day = studentRows[i].days[dateIdx];
        if (!day || day.isHoliday || day.isNotEnrolled) continue;
        if (day.rawRecord?.verificationStatus === "PENDING") continue;

        const cat = classifyAttendanceStatus(day.status);
        if (!cat) continue;

        counts.totalMarkedCount++;
        if (cat === "present") counts.presentCount++;
        else if (cat === "absent") counts.absentCount++;
        else if (cat === "casual") counts.casualCount++;
        else if (cat === "sick") counts.sickCount++;
        else if (cat === "special") counts.specialCount++;
        else if (cat === "on_duty") counts.onDutyCount++;
        else if (cat === "half_day") counts.halfDayCount++;
        else if (cat === "late") counts.lateCount++;
      }

      totalsMap.set(meta.date, counts);
    });

    return totalsMap;
  }, [studentRows, dayMeta]);

  /**
   * 6. Pre-compute totals across students for Previous Month Stats & Monthly Summary columns
   */
  const groupColumnTotals = useMemo(() => {
    const prev = {
      workingDays: 0,
      rawPresentDays: 0,
      absentDays: 0,
      casualLeaves: 0,
      sickLeaves: 0,
      specialLeaves: 0,
      onDutyLeaves: 0,
      percentage: 0,
    };
    const summary = {
      workingDays: 0,
      rawPresentDays: 0,
      absentDays: 0,
      casualLeaves: 0,
      sickLeaves: 0,
      specialLeaves: 0,
      onDutyLeaves: 0,
      percentage: 0,
    };

    if (!studentRows.length) return { prev, summary };

    studentRows.forEach(({ student, stats }) => {
      prev.workingDays += stats.prevMonthWorkingDays || 0;
      prev.rawPresentDays += stats.prevMonthRawPresent || 0;
      prev.absentDays += stats.prevMonthAbsentDays || 0;
      prev.casualLeaves += stats.prevMonthCasual || 0;
      prev.sickLeaves += stats.prevMonthSick || 0;
      prev.specialLeaves += stats.prevMonthSpecial || 0;
      prev.onDutyLeaves += stats.prevMonthOnDuty || 0;

      const preStat = currentMonthlyStatsMap?.get(student.userId);
      summary.workingDays +=
        preStat?.workingDays !== undefined
          ? preStat.workingDays
          : stats.currentMonthWorkingDays || 0;
      summary.rawPresentDays +=
        preStat?.presentDays !== undefined
          ? preStat.presentDays
          : stats.rawPresentDays || 0;
      summary.absentDays +=
        preStat?.absentDays !== undefined
          ? preStat.absentDays
          : stats.currentMonthAbsentDays || 0;
      summary.casualLeaves +=
        preStat?.casualLeaves !== undefined
          ? preStat.casualLeaves
          : stats.currentMonthCasualLeaves || 0;
      summary.sickLeaves +=
        preStat?.sickLeaves !== undefined
          ? preStat.sickLeaves
          : stats.currentMonthSickLeaves || 0;
      summary.specialLeaves +=
        preStat?.specialLeaves !== undefined
          ? preStat.specialLeaves
          : stats.currentMonthSpecialLeaves || 0;
      summary.onDutyLeaves +=
        preStat?.onDutyLeaves !== undefined
          ? preStat.onDutyLeaves
          : stats.currentMonthOnDutyLeaves || 0;
    });

    const prevTotalPresent =
      prev.rawPresentDays +
      prev.casualLeaves +
      prev.sickLeaves +
      prev.specialLeaves +
      prev.onDutyLeaves;
    prev.percentage =
      prev.workingDays > 0
        ? ((prevTotalPresent / prev.workingDays) * 100).toFixed(1)
        : 0;

    const sumTotalPresent =
      summary.rawPresentDays +
      summary.casualLeaves +
      summary.sickLeaves +
      summary.specialLeaves +
      summary.onDutyLeaves;
    summary.percentage =
      summary.workingDays > 0
        ? ((sumTotalPresent / summary.workingDays) * 100).toFixed(1)
        : 0;

    return { prev, summary };
  }, [studentRows, currentMonthlyStatsMap]);

  return {
    dayMeta,
    markedDatesSet,
    formattedRows,
    teacherRows,
    studentRows,
    nonTeacherCount,
    hasAnyHolidaysInMonth,
    dailyColumnTotals,
    groupColumnTotals,
  };
};

export default useAttendanceMatrix;
