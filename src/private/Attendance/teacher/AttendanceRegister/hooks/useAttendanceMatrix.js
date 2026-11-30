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
 * ═════════════════════════════════════════════════════════════════════════════
 * useAttendanceMatrix Hook
 * ═════════════════════════════════════════════════════════════════════════════
 * High-performance memoized hook that transforms raw students, attendance records,
 * and holidays into a clean, pre-calculated matrix.
 *
 * Features:
 * - Pre-formats daily attendance status, holiday flags, and pre-enrollment ('X') flags
 * - Pre-computes per-student monthly statistics (work days, presents, absents, leaves breakdown, %)
 * - Pre-computes daily column totals for footer summary (P, A, CL, SL, SPL, OD, HD, L, total marked)
 * - Pre-computes Previous Month & Monthly Summary group column totals across students
 * - Identifies teacher vs non-teacher rows
 * - Detects presence of campus holidays in the selected month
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
   * 1. Check if any date in the active monthDates is a marked campus holiday
   */
  const hasAnyHolidaysInMonth = useMemo(() => {
    if (!holidays || holidays.size === 0 || !monthDates || monthDates.length === 0 || !formatDate) {
      return false;
    }
    return monthDates.some((date) => {
      const fullDate = formatDate(new Date(sy, sm - 1, date), "yyyy-MM-dd");
      return holidays.has(fullDate);
    });
  }, [holidays, monthDates, sy, sm, formatDate]);

  /**
   * 2. Pre-format all student rows and dates in a single pass
   */
  const formattedRows = useMemo(() => {
    if (!students || students.length === 0 || !formatDate) return [];

    return students.map((student, idx) => {
      const studentRecords = attendanceMap?.get(student.userId) || new Map();
      const rawStudentRecords = rawAttendanceMap?.get(student.userId) || new Map();
      const prevMonthData = calculatePreviousMonthsData?.get(student.userId) || {
        workingDays: 0,
        presentDays: 0,
        absentDays: 0,
      };

      // Normalized enrollment date string YYYY-MM-DD
      const enrollDateStr = !student.isTeacher && student.enrollmentDate
        ? String(student.enrollmentDate).substring(0, 10)
        : null;

      let rawPresentDays = 0;
      let currentMonthWorkingDays = 0;
      let currentMonthAbsentDays = 0;
      let currentMonthCasualLeaves = 0;
      let currentMonthSickLeaves = 0;
      let currentMonthSpecialLeaves = 0;
      let currentMonthOnDutyLeaves = 0;

      // Process all active dates in monthDates
      const days = monthDates.map((date) => {
        const dateObj = new Date(sy, sm - 1, date);
        const fullDate = formatDate(dateObj, "yyyy-MM-dd");
        const dateTitleFmt = formatDate(dateObj, "dd MMM yyyy (EEE)");

        // 1. Check if date is before student's enrollment date
        const isNotEnrolled = enrollDateStr ? fullDate < enrollDateStr : false;

        // 2. Check if date is a holiday
        const isHoliday = holidays?.has(fullDate) || false;
        const holidayData = isHoliday ? holidays.get(fullDate) : null;
        const holidayText = holidayData?.holidayText || "Holiday";

        // 3. Attendance record: object if marked, or null
        const statusRaw = studentRecords.get(fullDate) || null;
        const rawRecord = rawStudentRecords.get(fullDate) || null;

        // 4. Calculate working days & attendance stats for valid enrolled working days
        if (!isNotEnrolled && !isHoliday) {
          // Skip unverified pending requests from monthly calculations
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
          date,
          fullDate,
          dateObj,
          dateTitleFmt,
          isNotEnrolled,
          enrollDateStr,
          isHoliday,
          holidayData,
          holidayText,
          status: statusRaw,
          rawRecord,
        };
      });

      // Total present days is sum of Present + CL + SL + SPL + OD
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

      // Previous month statistics normalization
      const prevMonthWorkingDays = prevMonthData.workingDays || 0;
      const prevMonthCasual = prevMonthData.casualLeaves ?? prevMonthData.leaveBreakdown?.CASUAL ?? prevMonthData.casualDays ?? 0;
      const prevMonthSick = prevMonthData.sickLeaves ?? prevMonthData.leaveBreakdown?.SICK ?? prevMonthData.sickDays ?? 0;
      const prevMonthSpecial = prevMonthData.specialLeaves ?? prevMonthData.leaveBreakdown?.SPECIAL ?? prevMonthData.specialDays ?? 0;
      const prevMonthOnDuty = prevMonthData.onDutyLeaves ?? prevMonthData.leaveBreakdown?.ON_DUTY ?? prevMonthData.onDutyDays ?? 0;
      const prevMonthLeaveTotal = prevMonthCasual + prevMonthSick + prevMonthSpecial + prevMonthOnDuty;
      const prevMonthTotalPresent = prevMonthData.totalPresent !== undefined ? prevMonthData.totalPresent : (prevMonthData.presentDays || 0);
      const prevMonthRawPresent =
        prevMonthData.rawPresentDays !== undefined
          ? prevMonthData.rawPresentDays
          : prevMonthData.presentDays !== undefined && prevMonthData.totalPresent !== undefined
          ? prevMonthData.presentDays
          : Math.max(0, prevMonthTotalPresent - prevMonthLeaveTotal);
      const prevMonthAbsentDays = prevMonthData.absentDays || 0;
      const prevMonthPercentage = prevMonthData.percentage !== undefined ? prevMonthData.percentage : (
        prevMonthWorkingDays > 0
          ? ((prevMonthTotalPresent / prevMonthWorkingDays) * 100).toFixed(1)
          : 0
      );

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
    monthDates,
    sy,
    sm,
    holidays,
    attendanceMap,
    rawAttendanceMap,
    calculatePreviousMonthsData,
    formatDate,
  ]);

  /**
   * 3. Separate teacher vs non-teacher student rows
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
   * 4. Pre-compute daily column totals for footer (O(1) lookup per footer cell)
   */
  const dailyColumnTotals = useMemo(() => {
    if (!studentRows || studentRows.length === 0 || !monthDates || monthDates.length === 0) {
      return new Map();
    }

    const totalsMap = new Map();

    monthDates.forEach((date, dateIdx) => {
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

      studentRows.forEach((row) => {
        const day = row.days[dateIdx];
        if (!day || day.isHoliday || day.isNotEnrolled) return;
        if (day.rawRecord?.verificationStatus === "PENDING") return;

        const cat = classifyAttendanceStatus(day.status);
        if (!cat) return;

        counts.totalMarkedCount++;
        if (cat === "present") counts.presentCount++;
        else if (cat === "absent") counts.absentCount++;
        else if (cat === "casual") counts.casualCount++;
        else if (cat === "sick") counts.sickCount++;
        else if (cat === "special") counts.specialCount++;
        else if (cat === "on_duty") counts.onDutyCount++;
        else if (cat === "half_day") counts.halfDayCount++;
        else if (cat === "late") counts.lateCount++;
      });

      totalsMap.set(date, counts);
    });

    return totalsMap;
  }, [studentRows, monthDates]);

  /**
   * 5. Pre-compute totals across students for Previous Month Stats & Monthly Summary columns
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

    if (!studentRows || studentRows.length === 0) {
      return { prev, summary };
    }

    studentRows.forEach(({ student, stats }) => {
      prev.workingDays += stats.prevMonthWorkingDays || 0;
      prev.rawPresentDays += stats.prevMonthRawPresent || 0;
      prev.absentDays += stats.prevMonthAbsentDays || 0;
      prev.casualLeaves += stats.prevMonthCasual || 0;
      prev.sickLeaves += stats.prevMonthSick || 0;
      prev.specialLeaves += stats.prevMonthSpecial || 0;
      prev.onDutyLeaves += stats.prevMonthOnDuty || 0;

      const preStat = currentMonthlyStatsMap?.get(student.userId);
      summary.workingDays += preStat?.workingDays !== undefined ? preStat.workingDays : (stats.currentMonthWorkingDays || 0);
      summary.rawPresentDays += preStat?.presentDays !== undefined ? preStat.presentDays : (stats.rawPresentDays || 0);
      summary.absentDays += preStat?.absentDays !== undefined ? preStat.absentDays : (stats.currentMonthAbsentDays || 0);
      summary.casualLeaves += preStat?.casualLeaves !== undefined ? preStat.casualLeaves : (stats.currentMonthCasualLeaves || 0);
      summary.sickLeaves += preStat?.sickLeaves !== undefined ? preStat.sickLeaves : (stats.currentMonthSickLeaves || 0);
      summary.specialLeaves += preStat?.specialLeaves !== undefined ? preStat.specialLeaves : (stats.currentMonthSpecialLeaves || 0);
      summary.onDutyLeaves += preStat?.onDutyLeaves !== undefined ? preStat.onDutyLeaves : (stats.currentMonthOnDutyLeaves || 0);
    });

    const prevTotalPresent =
      prev.rawPresentDays + prev.casualLeaves + prev.sickLeaves + prev.specialLeaves + prev.onDutyLeaves;
    prev.percentage = prev.workingDays > 0 ? ((prevTotalPresent / prev.workingDays) * 100).toFixed(1) : 0;

    const sumTotalPresent =
      summary.rawPresentDays + summary.casualLeaves + summary.sickLeaves + summary.specialLeaves + summary.onDutyLeaves;
    summary.percentage = summary.workingDays > 0 ? ((sumTotalPresent / summary.workingDays) * 100).toFixed(1) : 0;

    return { prev, summary };
  }, [studentRows, currentMonthlyStatsMap]);

  return {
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
