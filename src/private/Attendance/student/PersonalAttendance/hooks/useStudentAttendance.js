import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { Query } from "appwrite";
import {
  eachDayOfInterval,
  endOfDay,
  endOfMonth,
  format,
  parse,
  parseISO,
  startOfDay,
  startOfMonth,
  subMonths,
} from "date-fns";
import { toast } from "react-toastify";
import { useSelector } from "react-redux";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import holidayService from "@/services/attendance/holidaysService";
import { selectActiveBatchId, selectActiveBatchData } from "@/store/activeBatchSlice";
import { useGetTradeQuery } from "@/store/api/tradeApi";
import batchStudentService from "@/services/batch/batchStudentService";

const STATUS_ALIASES = {
  p: "present",
  present: "present",
  a: "absent",
  absent: "absent",
  l: "leave",
  leave: "leave",
  onleave: "leave",
  on_leave: "leave",
  cl: "leave",
  casual: "leave",
  sl: "leave",
  sick: "leave",
  spl: "leave",
  special: "leave",
  od: "leave",
  on_duty: "leave",
};

const normalizeStatus = (rawStatus) => {
  const value = String(rawStatus || "")
    .trim()
    .toLowerCase();
  return STATUS_ALIASES[value] || value;
};

// Parses date-only strings ("YYYY-MM-DD") in local time via parseISO to avoid UTC midnight day shifts.
const parseLocalDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) return null;
    const dateObj = /^\d{4}-\d{2}-\d{2}/.test(trimmed)
      ? parseISO(trimmed)
      : new Date(trimmed);
    return Number.isNaN(dateObj.getTime()) ? null : dateObj;
  }
  const dateObj = new Date(value);
  return Number.isNaN(dateObj.getTime()) ? null : dateObj;
};

const normalizeDate = (value) => {
  if (!value) return null;
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value))
    return value;
  try {
    const dateObj = parseLocalDate(value);
    if (!dateObj) return null;
    return format(dateObj, "yyyy-MM-dd");
  } catch {
    return null;
  }
};

const isSecondOrFourthSaturday = (dateObj) => {
  if (dateObj.getDay() !== 6) return false;
  const weekNumber = Math.ceil(dateObj.getDate() / 7);
  return weekNumber === 2 || weekNumber === 4;
};

const aggregateMonthlyStatsRows = (rows = []) => {
  let workingDays = 0;
  let totalPresent = 0;
  let absentDays = 0;
  let leaveDays = 0;

  rows.forEach((row) => {
    workingDays += row.workingDays || 0;
    totalPresent += row.totalPresent || 0;
    absentDays += row.absentDays || 0;
    leaveDays +=
      (row.casualLeaves || 0) +
      (row.sickLeaves || 0) +
      (row.specialLeaves || 0) +
      (row.onDutyLeaves || 0);
  });

  const attendancePercentage =
    workingDays > 0
      ? Number(((totalPresent / workingDays) * 100).toFixed(1))
      : 0;

  return {
    totalDays: workingDays,
    presentDays: totalPresent,
    absentDays,
    leaveDays,
    workingDays,
    attendancePercentage,
  };
};

const normalizeAttendanceData = (records = []) => {
  const byDate = new Map();
  const invalid = [];

  records.forEach((record) => {
    const date = normalizeDate(record?.date);
    const rawVal = record?.attendanceStatus || record?.status;
    const status = normalizeStatus(rawVal);
    if (!date || !["present", "absent", "leave"].includes(status)) {
      invalid.push(record);
      return;
    }

    const rawStatusLower = String(record?.status || "").toLowerCase();
    const rawAttLower = String(record?.attendanceStatus || "").toLowerCase();
    let leaveType = record?.leaveType || null;
    if (!leaveType) {
      if (["cl", "casual"].includes(rawStatusLower) || ["cl", "casual"].includes(rawAttLower)) leaveType = "CASUAL";
      else if (["sl", "sick"].includes(rawStatusLower) || ["sl", "sick"].includes(rawAttLower)) leaveType = "SICK";
      else if (["spl", "special"].includes(rawStatusLower) || ["spl", "special"].includes(rawAttLower)) leaveType = "SPECIAL";
      else if (["od", "on_duty"].includes(rawStatusLower) || ["od", "on_duty"].includes(rawAttLower)) leaveType = "ON_DUTY";
    }

    const normalized = {
      ...record,
      date,
      status,
      leaveType,
      rawStatus: record?.status,
      verificationStatus: record?.verificationStatus || "VERIFIED",
      verifiedBy: record?.verifiedBy || null,
      verifiedAt: record?.verifiedAt || null,
      rejectionReason: record?.rejectionReason || null,
      markedAt: record?.markedAt || null,
    };

    const current = byDate.get(date);
    if (!current) {
      byDate.set(date, normalized);
      return;
    }

    const currentTs = new Date(
      current?.$updatedAt || current?.markedAt || current?.$createdAt || 0,
    ).getTime();
    const candidateTs = new Date(
      normalized?.$updatedAt ||
        normalized?.markedAt ||
        normalized?.$createdAt ||
        0,
    ).getTime();
    if (candidateTs >= currentTs) byDate.set(date, normalized);
  });

  return { byDate, records: Array.from(byDate.values()), invalid };
};

const generateWorkingDays = ({ startDate, endDate, holidaysMap }) => {
  if (!startDate || !endDate || startDate > endDate) return [];
  return eachDayOfInterval({ start: startDate, end: endDate })
    .map((dateObj) => ({ dateObj, date: format(dateObj, "yyyy-MM-dd") }))
    .filter(({ dateObj, date }) => {
      if (holidaysMap.has(date)) return false;
      if (dateObj.getDay() === 0) return false;
      if (isSecondOrFourthSaturday(dateObj)) return false;
      return true;
    })
    .map(({ date }) => date);
};

const buildAttendanceMap = ({
  workingDaysList,
  attendanceByDate,
  profile,
  batchId,
}) => {
  const finalMap = new Map();
  workingDaysList.forEach((date) => {
    const existing = attendanceByDate.get(date);
    if (existing) {
      finalMap.set(date, { ...existing, autoGenerated: false });
      return;
    }
    finalMap.set(date, {
      userId: profile?.userId || null,
      batchId: batchId || null,
      tradeId: profile?.tradeId || null,
      date,
      status: "absent",
      markedAt: null,
      remarks: "Auto-marked absent (no record)",
      autoGenerated: true,
    });
  });
  return finalMap;
};

const calculateStats = (records = [], holidayDays = 0) => {
  let presentDays = 0;
  let absentDays = 0;
  let leaveDays = 0;
  let casualLeaves = 0;
  let sickLeaves = 0;
  let specialLeaves = 0;

  records.forEach((record) => {
    // Skip unverified pending records from student statistics calculation,
    // UNLESS it was a correction raised on an existing verified absent record (Requirement 6)
    if (record?.verificationStatus === "PENDING") {
      if (record?.remarks?.includes("[CORRECTION_REQUEST]")) {
        absentDays += 1;
      }
      return;
    }

    const st = record.attendanceStatus ? record.attendanceStatus.toLowerCase() : record.status;
    const lt = String(record.leaveType || "").toUpperCase();
    if (st === "present" || st === "p") {
      presentDays += 1;
    } else if (st === "leave" || lt) {
      leaveDays += 1;
      if (lt === "CASUAL") casualLeaves += 1;
      else if (lt === "SICK") sickLeaves += 1;
      else if (lt === "SPECIAL") specialLeaves += 1;
    } else if (st === "absent" || st === "a") {
      absentDays += 1;
    }
  });

  const totalDays = presentDays + absentDays;
  return {
    totalDays,
    presentDays,
    absentDays,
    leaveDays,
    casualLeaves,
    sickLeaves,
    specialLeaves,
    holidayDays,
    attendancePercentage:
      totalDays > 0 ? Number(((presentDays / totalDays) * 100).toFixed(2)) : 0,
  };
};

const toMinutes = (time, fallback) => {
  const [h, m] = String(time || fallback)
    .split(":")
    .map((v) => Number(v || 0));
  return h * 60 + m;
};

export const useStudentAttendance = (profile) => {
  const activeBatchId = useSelector(selectActiveBatchId);
  const resolvedBatchId = activeBatchId;
  const isResolvingBatch = !activeBatchId && !!profile?.userId;

  // batchData already lives in Redux (activeBatchSlice fetches it on init)
  // — reading it here costs zero extra network calls
  const batchData = useSelector(selectActiveBatchData);
  const tradeId = batchData?.tradeId?.$id || batchData?.tradeId;
  const { data: tradeData = null } = useGetTradeQuery(tradeId, { skip: !tradeId });

  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const [isLoadingOverallStats, setIsLoadingOverallStats] = useState(false);
  const [rawMonthlyRecords, setRawMonthlyRecords] = useState([]);
  const [holidays, setHolidays] = useState(new Map());
  const [invalidRecords, setInvalidRecords] = useState([]);
  const [currentMonth, setCurrentMonth] = useState(
    format(new Date(), "MMMM yyyy"),
  );
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [lastUpdatedDate, setLastUpdatedDate] = useState(null);
  const [monthlyStatsRows, setMonthlyStatsRows] = useState(null);
  const [fallbackOverallStats, setFallbackOverallStats] = useState(null);
  const [todayMonthLiveStats, setTodayMonthLiveStats] = useState(null);

  const monthCacheRef = useRef(new Map());
  const monthlyReqIdRef = useRef(0);
  const overallReqIdRef = useRef(0);
  const annualReqIdRef = useRef(0);
  const lastUpdatedTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (lastUpdatedTimerRef.current) {
        clearTimeout(lastUpdatedTimerRef.current);
      }
    };
  }, []);

  // Reset per-month cache when batch or user changes
  useEffect(() => {
    monthCacheRef.current.clear();
    setMonthlyStatsRows(null);
    setFallbackOverallStats(null);
    setTodayMonthLiveStats(null);
  }, [resolvedBatchId, profile?.userId]);

  const viewedMonthDate = useMemo(
    () => parse(currentMonth, "MMMM yyyy", new Date()),
    [currentMonth],
  );
  const viewedYearMonth = useMemo(
    () => format(viewedMonthDate, "yyyy-MM"),
    [viewedMonthDate],
  );
  const todayYearMonth = useMemo(() => format(new Date(), "yyyy-MM"), []);
  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);

  // ── Per-student enrollment date from Redux activeBatchData (with DB fallback) ──
  // activeBatchSlice already fetches batchStudents on init and attaches enrollmentDate.
  // Only fall back to batchStudentService.getStudentRecord if the property is missing.
  const hasReduxEnrollmentField = Boolean(
    batchData && Object.prototype.hasOwnProperty.call(batchData, "enrollmentDate"),
  );
  const reduxEnrollmentDate = useMemo(
    () => (batchData?.enrollmentDate ? normalizeDate(batchData.enrollmentDate) : null),
    [batchData?.enrollmentDate],
  );

  const [fetchedEnrollmentDate, setFetchedEnrollmentDate] = useState(null);
  const [isLoadingEnrollment, setIsLoadingEnrollment] = useState(false);
  const [enrollmentResolved, setEnrollmentResolved] = useState(hasReduxEnrollmentField);

  useEffect(() => {
    if (!resolvedBatchId || !profile?.userId) {
      setEnrollmentResolved(false);
      return;
    }
    if (hasReduxEnrollmentField) {
      setFetchedEnrollmentDate(reduxEnrollmentDate);
      setIsLoadingEnrollment(false);
      setEnrollmentResolved(true);
      return;
    }

    let cancelled = false;
    setIsLoadingEnrollment(true);
    setEnrollmentResolved(false);
    batchStudentService
      .getStudentRecord(resolvedBatchId, profile.userId)
      .then((record) => {
        if (cancelled) return;
        const raw = record?.enrollmentDate ?? record?.joinedAt ?? null;
        setFetchedEnrollmentDate(raw ? normalizeDate(raw) : null);
      })
      .catch(() => {
        if (!cancelled) setFetchedEnrollmentDate(null);
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingEnrollment(false);
          setEnrollmentResolved(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [resolvedBatchId, profile?.userId, hasReduxEnrollmentField, reduxEnrollmentDate]);

  const enrollmentDate = hasReduxEnrollmentField ? reduxEnrollmentDate : fetchedEnrollmentDate;

  // Effective start date: student's enrollment date (or batch start as fallback)
  const effectiveStartDate = useMemo(
    () => enrollmentDate ?? normalizeDate(batchData?.start_date) ?? null,
    [enrollmentDate, batchData?.start_date],
  );

  // ── Annual Leave Quotas (CL max 12/yr, SL max 15d/yr) & Pending Count ───
  const currentYear = useMemo(() => new Date().getFullYear(), []);
  const [annualLeaveRecords, setAnnualLeaveRecords] = useState([]);

  const fetchAnnualLeaves = useCallback(async () => {
    if (!profile?.userId || !resolvedBatchId) return;
    const reqId = ++annualReqIdRef.current;
    try {
      const startOfYear = `${currentYear}-01-01`;
      const endOfYear = `${currentYear}-12-31`;
      const res = await newAttendanceService.getStudentAttendanceByDateRange(
        profile.userId,
        resolvedBatchId,
        startOfYear,
        endOfYear,
        [
          Query.select([
            "$id",
            "date",
            "status",
            "attendanceStatus",
            "leaveType",
            "verificationStatus",
          ]),
        ],
      );
      if (reqId !== annualReqIdRef.current) return;
      setAnnualLeaveRecords(res?.documents || (Array.isArray(res) ? res : []));
    } catch (err) {
      if (reqId !== annualReqIdRef.current) return;
      console.error("Error fetching annual leaves:", err);
      setAnnualLeaveRecords([]);
    }
  }, [profile?.userId, resolvedBatchId, currentYear]);

  useEffect(() => {
    fetchAnnualLeaves();
  }, [fetchAnnualLeaves]);

  const annualRecordsByDate = useMemo(() => {
    const map = new Map();
    const records = Array.isArray(annualLeaveRecords)
      ? annualLeaveRecords
      : annualLeaveRecords?.documents || [];
    records.forEach((r) => {
      const d = normalizeDate(r?.date);
      if (d) map.set(d, r);
    });
    return map;
  }, [annualLeaveRecords]);

  const leaveQuota = useMemo(() => {
    let clUsed = 0;
    let clPending = 0;
    let slDaysUsed = 0;
    let slDaysPending = 0;
    let splUsed = 0;
    const sickDates = [];

    const records = Array.isArray(annualLeaveRecords)
      ? annualLeaveRecords
      : (annualLeaveRecords?.documents || []);

    records.forEach((r) => {
      const statusLower = String(r.status || "").toLowerCase();
      const attLower = String(r.attendanceStatus || "").toLowerCase();
      const lt = String(r.leaveType || "").toUpperCase();
      const isLeave = attLower === "leave" || ["casual", "cl", "sick", "sl", "special", "spl"].includes(statusLower);
      if (!isLeave) return;

      const isPending = r.verificationStatus === "PENDING";
      const isRejected = r.verificationStatus === "REJECTED";
      if (isRejected) return;

      const isCasual = lt === "CASUAL" || ["casual", "cl"].includes(statusLower);
      const isSick = lt === "SICK" || ["sick", "sl"].includes(statusLower);
      const isSpecial = lt === "SPECIAL" || ["special", "spl"].includes(statusLower);

      if (isCasual) {
        if (isPending) clPending += 1;
        else clUsed += 1;
      } else if (isSick) {
        if (isPending) {
          slDaysPending += 1;
        } else {
          slDaysUsed += 1;
          if (r.date) sickDates.push(r.date);
        }
      } else if (isSpecial) {
        splUsed += 1;
      }
    });

    const clRemaining = Math.max(0, 12 - (clUsed + clPending));
    const slDaysRemaining = Math.max(0, 15 - (slDaysUsed + slDaysPending));

    return {
      clTotal: 12,
      clUsed,
      clPending,
      clRemaining,
      slTotalDays: 15,
      slDaysUsed,
      slDaysPending,
      slDaysRemaining,
      slMaxSpells: 999,
      slSpellsUsed: 0,
      slSpellsRemaining: 999,
      splUsed,
      isClExceeded: (clUsed + clPending) >= 12,
      isSlDaysExceeded: (slDaysUsed + slDaysPending) >= 15,
      isSlSpellsExceeded: false,
    };
  }, [annualLeaveRecords]);

  // Count pending past attendance requests from previous months
  const pendingPreviousCount = useMemo(() => {
    const currentMonthStartStr = format(startOfMonth(viewedMonthDate), "yyyy-MM-dd");

    const records = Array.isArray(annualLeaveRecords)
      ? annualLeaveRecords
      : (annualLeaveRecords?.documents || []);

    return records.filter((r) => {
      const d = normalizeDate(r?.date);
      return d && d < currentMonthStartStr && r?.verificationStatus === "PENDING";
    }).length;
  }, [annualLeaveRecords, viewedMonthDate]);

  const getMonthRange = useCallback((monthLabel) => {
    const parsedDate = parse(monthLabel, "MMMM yyyy", new Date());
    return { start: startOfMonth(parsedDate), end: endOfMonth(parsedDate) };
  }, []);

  const currentMonthCacheKey = useMemo(
    () => `${resolvedBatchId || ""}::${viewedYearMonth}::${effectiveStartDate || "none"}`,
    [resolvedBatchId, viewedYearMonth, effectiveStartDate],
  );

  const updateCurrentMonthCache = useCallback(
    (nextRecords, nextHolidays = null) => {
      if (!resolvedBatchId) return;
      const existing = monthCacheRef.current.get(currentMonthCacheKey);
      monthCacheRef.current.set(currentMonthCacheKey, {
        records: nextRecords,
        holidays: nextHolidays ?? existing?.holidays ?? new Map(),
      });
    },
    [resolvedBatchId, currentMonthCacheKey],
  );

  const invalidateMonthCacheForDates = useCallback(
    (dates = []) => {
      const affectedYearMonths = new Set(
        dates
          .map((d) => normalizeDate(d))
          .filter(Boolean)
          .map((d) => d.substring(0, 7)),
      );
      if (affectedYearMonths.size === 0) return;
      for (const key of monthCacheRef.current.keys()) {
        for (const ym of affectedYearMonths) {
          if (key.includes(`::${ym}::`) && key !== currentMonthCacheKey) {
            monthCacheRef.current.delete(key);
          }
        }
      }
    },
    [currentMonthCacheKey],
  );

  const fetchMonthlyAttendance = useCallback(async () => {
    if (!resolvedBatchId || !profile?.userId || !enrollmentResolved) return;

    const cached = monthCacheRef.current.get(currentMonthCacheKey);
    if (cached) {
      setRawMonthlyRecords(cached.records);
      setHolidays(cached.holidays);
      setIsLoadingAttendance(false);
      return;
    }

    const reqId = ++monthlyReqIdRef.current;
    setIsLoadingAttendance(true);
    try {
      const { start, end } = getMonthRange(currentMonth);

      // Use enrollment date as the lower bound, not batch start_date
      const effectiveStartObj = effectiveStartDate
        ? startOfDay(parseLocalDate(effectiveStartDate))
        : (batchData?.start_date ? startOfDay(parseLocalDate(batchData.start_date)) : start);

      const batchEndObj = batchData?.end_date
        ? endOfDay(parseLocalDate(batchData.end_date))
        : endOfDay(end);

      const rangeStart = new Date(
        Math.max(start.getTime(), (effectiveStartObj || start).getTime()),
      );
      const rangeEnd = new Date(
        Math.min(endOfDay(end).getTime(), (batchEndObj || endOfDay(end)).getTime()),
      );

      if (rangeStart > rangeEnd) {
        if (reqId !== monthlyReqIdRef.current) return;
        const emptyHolidays = new Map();
        monthCacheRef.current.set(currentMonthCacheKey, {
          records: [],
          holidays: emptyHolidays,
        });
        setRawMonthlyRecords([]);
        setHolidays(emptyHolidays);
        return;
      }

      const startDate = format(rangeStart, "yyyy-MM-dd");
      const endDate = format(rangeEnd, "yyyy-MM-dd");

      const [attendanceRes, holidayRes] = await Promise.all([
        newAttendanceService.getStudentAttendanceByDateRange(
          profile.userId,
          resolvedBatchId,
          startDate,
          endDate,
        ),
        holidayService.getBatchHolidaysByDateRange(
          resolvedBatchId,
          startDate,
          endDate,
        ),
      ]);

      if (reqId !== monthlyReqIdRef.current) return;

      const records = attendanceRes?.documents || [];
      const holidayMap = new Map();
      (holidayRes || []).forEach((item) => {
        const date = normalizeDate(item?.date);
        if (!date) return;
        if (date > endDate || date < startDate) return;
        holidayMap.set(date, String(item?.holidayText || "Holiday").trim());
      });

      monthCacheRef.current.set(currentMonthCacheKey, {
        records,
        holidays: holidayMap,
      });

      setRawMonthlyRecords(records);
      setHolidays(holidayMap);
    } catch (error) {
      if (reqId !== monthlyReqIdRef.current) return;
      console.error("Failed to fetch monthly attendance:", error);
      toast.error("Failed to fetch attendance.");
    } finally {
      if (reqId === monthlyReqIdRef.current) {
        setIsLoadingAttendance(false);
      }
    }
  }, [
    profile?.userId,
    currentMonth,
    getMonthRange,
    batchData?.start_date,
    batchData?.end_date,
    resolvedBatchId,
    effectiveStartDate,
    enrollmentResolved,
    currentMonthCacheKey,
  ]);

  useEffect(() => {
    fetchMonthlyAttendance();
  }, [fetchMonthlyAttendance]);

  // Fetch all per-month pre-aggregated stats rows ONCE per batch/enrollment (not on every month change).
  const fetchOverallStats = useCallback(async () => {
    if (!profile?.userId || !resolvedBatchId || !enrollmentResolved) return;
    const reqId = ++overallReqIdRef.current;
    setIsLoadingOverallStats(true);
    try {
      const effectiveStart = effectiveStartDate ?? (normalizeDate(batchData?.start_date) || null);
      const rows = await newAttendanceService.getStudentMonthlyStatsRows(
        profile.userId,
        resolvedBatchId,
        effectiveStart,
        todayYearMonth,
      );

      if (reqId !== overallReqIdRef.current) return;

      if (rows.length > 0) {
        setMonthlyStatsRows(rows);
        setFallbackOverallStats(null);
      } else {
        // Legacy fallback when monthlyAttendanceStats has not been populated yet
        const prevMonthEndOfToday = format(
          endOfMonth(subMonths(new Date(), 1)),
          "yyyy-MM-dd",
        );
        const fallback = await newAttendanceService.getStudentAttendanceStats(
          profile.userId,
          resolvedBatchId,
          effectiveStart,
          prevMonthEndOfToday,
        );
        if (reqId !== overallReqIdRef.current) return;
        setMonthlyStatsRows([]);
        setFallbackOverallStats({
          totalDays: fallback.total,
          presentDays: fallback.presentDays,
          absentDays: fallback.absentDays,
          attendancePercentage: fallback.percentage,
          leaveDays: fallback.leaveDays || 0,
          workingDays: fallback.total,
        });
      }
    } catch (error) {
      if (reqId !== overallReqIdRef.current) return;
      console.error("Error fetching overall stats:", error);
    } finally {
      if (reqId === overallReqIdRef.current) {
        setIsLoadingOverallStats(false);
      }
    }
  }, [
    profile?.userId,
    resolvedBatchId,
    effectiveStartDate,
    batchData?.start_date,
    enrollmentResolved,
    todayYearMonth,
  ]);

  useEffect(() => {
    fetchOverallStats();
  }, [fetchOverallStats]);

  const normalized = useMemo(
    () => normalizeAttendanceData(rawMonthlyRecords),
    [rawMonthlyRecords],
  );

  useEffect(() => {
    setInvalidRecords(normalized.invalid);
  }, [normalized.invalid]);

  const workingDaysList = useMemo(() => {
    // Use student's enrollment date as lower bound (not batch start_date)
    if (!effectiveStartDate) return [];

    const { start: monthStart, end: monthEnd } = getMonthRange(currentMonth);
    const enrollStart = startOfDay(parseLocalDate(effectiveStartDate));
    const batchEnd = batchData?.end_date
      ? endOfDay(parseLocalDate(batchData.end_date))
      : monthEnd;

    const rangeStart = new Date(
      Math.max(monthStart.getTime(), enrollStart.getTime()),
    );
    const rangeEnd = new Date(
      Math.min(monthEnd.getTime(), batchEnd.getTime()),
    );

    return generateWorkingDays({
      startDate: rangeStart,
      endDate: rangeEnd,
      holidaysMap: holidays,
    });
  }, [effectiveStartDate, batchData?.end_date, currentMonth, getMonthRange, holidays]);

  const finalAttendanceMap = useMemo(
    () =>
      buildAttendanceMap({
        workingDaysList,
        attendanceByDate: normalized.byDate,
        profile,
        batchId: resolvedBatchId,
      }),
    [workingDaysList, normalized.byDate, profile, resolvedBatchId],
  );

  const finalAttendanceRecords = useMemo(
    () =>
      Array.from(finalAttendanceMap.values()).sort((a, b) =>
        String(b.date || "").localeCompare(String(a.date || "")),
      ),
    [finalAttendanceMap],
  );

  const stats = useMemo(() => {
    const recordsUpToToday = finalAttendanceRecords.filter((r) => r.date <= todayStr);
    return calculateStats(recordsUpToToday, holidays.size);
  }, [finalAttendanceRecords, holidays.size, todayStr]);

  // Keep a snapshot of the current calendar month's live stats so browsing past months
  // never alters the cumulative "Enrollment → Today" performance ring.
  useEffect(() => {
    if (viewedYearMonth === todayYearMonth && !isLoadingAttendance) {
      setTodayMonthLiveStats(stats);
    }
  }, [viewedYearMonth, todayYearMonth, isLoadingAttendance, stats]);

  // Historical stats BEFORE the currently viewed month (used by "Overall Breakdown" card)
  const overallStats = useMemo(() => {
    if (Array.isArray(monthlyStatsRows) && monthlyStatsRows.length > 0) {
      const priorRows = monthlyStatsRows.filter(
        (row) => row.yearMonth && row.yearMonth < viewedYearMonth,
      );
      return aggregateMonthlyStatsRows(priorRows);
    }
    if (fallbackOverallStats) {
      return viewedYearMonth === todayYearMonth
        ? fallbackOverallStats
        : {
            totalDays: 0,
            presentDays: 0,
            absentDays: 0,
            leaveDays: 0,
            workingDays: 0,
            attendancePercentage: 0,
          };
    }
    return null;
  }, [monthlyStatsRows, fallbackOverallStats, viewedYearMonth, todayYearMonth]);

  // Cumulative stats from Enrollment → Today (stays invariant when browsing past months)
  const overallToTodayStats = useMemo(() => {
    const activeThisMonth =
      viewedYearMonth === todayYearMonth
        ? stats
        : todayMonthLiveStats;

    let priorPresent = 0;
    let priorAbsent = 0;
    let priorLeave = 0;

    if (Array.isArray(monthlyStatsRows) && monthlyStatsRows.length > 0) {
      const priorRows = monthlyStatsRows.filter(
        (row) => row.yearMonth && row.yearMonth < todayYearMonth,
      );
      const priorAgg = aggregateMonthlyStatsRows(priorRows);
      priorPresent = priorAgg.presentDays;
      priorAbsent = priorAgg.absentDays;
      priorLeave = priorAgg.leaveDays;

      if (!activeThisMonth) {
        const thisMonthRow = monthlyStatsRows.find(
          (row) => row.yearMonth === todayYearMonth,
        );
        if (thisMonthRow) {
          const curAgg = aggregateMonthlyStatsRows([thisMonthRow]);
          priorPresent += curAgg.presentDays;
          priorAbsent += curAgg.absentDays;
          priorLeave += curAgg.leaveDays;
        }
      }
    } else if (fallbackOverallStats) {
      priorPresent = fallbackOverallStats.presentDays || 0;
      priorAbsent = fallbackOverallStats.absentDays || 0;
      priorLeave = fallbackOverallStats.leaveDays || 0;
    }

    const totalPresent = priorPresent + (activeThisMonth?.presentDays || 0);
    const totalAbsent = priorAbsent + (activeThisMonth?.absentDays || 0);
    const totalLeave = priorLeave + (activeThisMonth?.leaveDays || 0);
    const totalWorking = totalPresent + totalAbsent;
    const attendancePercentage =
      totalWorking > 0
        ? Number(((totalPresent / totalWorking) * 100).toFixed(1))
        : 0;

    return {
      totalDays: totalWorking,
      workingDays: totalWorking,
      presentDays: totalPresent,
      absentDays: totalAbsent,
      leaveDays: totalLeave,
      attendancePercentage,
    };
  }, [
    monthlyStatsRows,
    fallbackOverallStats,
    todayYearMonth,
    viewedYearMonth,
    stats,
    todayMonthLiveStats,
  ]);

  // Persistent today attendance lookup even while browsing past months
  const todayAttendanceRecord = useMemo(() => {
    if (viewedYearMonth === todayYearMonth) {
      return normalized.byDate.get(todayStr) || finalAttendanceMap.get(todayStr) || null;
    }
    return annualRecordsByDate.get(todayStr) || null;
  }, [viewedYearMonth, todayYearMonth, normalized.byDate, finalAttendanceMap, annualRecordsByDate, todayStr]);

  const studentAttendance = useMemo(
    () => ({
      ...profile,
      attendanceRecords: finalAttendanceRecords,
      batchId: resolvedBatchId,
    }),
    [profile, finalAttendanceRecords, resolvedBatchId],
  );

  const markAttendance = async (
    dateStr,
    status = "present",
    remarks = "",
    options = {},
  ) => {
    try {
      if (!batchData?.canMarkAttendance) {
        toast.warn("Attendance marking is disabled for this batch.");
        return null;
      }
      const normalizedDate = normalizeDate(dateStr);
      if (!normalizedDate) {
        toast.error("Invalid date.");
        return null;
      }

      const today = format(new Date(), "yyyy-MM-dd");
      if (normalizedDate > today) {
        toast.warn("Future dates cannot be marked.");
        return null;
      }
      if (normalizedDate < today && !batchData?.canMarkPrevious) {
        toast.warn("Past attendance marking is disabled.");
        return null;
      }
      if (holidays.has(normalizedDate)) {
        toast.warn("Cannot mark attendance on a holiday.");
        return null;
      }

      // Block attendance before student's own enrollment date (not just batch start)
      if (effectiveStartDate && normalizedDate < effectiveStartDate) {
        toast.warn("Cannot mark attendance before your enrollment date.");
        return null;
      }

      if (
        batchData?.end_date &&
        normalizedDate > normalizeDate(batchData.end_date)
      ) {
        toast.warn("Date is after batch end.");
        return null;
      }

      const nowMins = new Date().getHours() * 60 + new Date().getMinutes();
      const startMins = toMinutes(batchData?.attendanceTime?.start, "09:00");
      const endMins = toMinutes(batchData?.attendanceTime?.end, "18:00");
      if (
        normalizedDate === today &&
        (nowMins < startMins || nowMins > endMins)
      ) {
        toast.warn("Attendance can only be marked within attendance time.");
        return null;
      }

      const rawS = String(status || "").trim().toLowerCase();
      let statusToSave = "present";
      let attendanceStatusToSave = "PRESENT";
      let leaveTypeToSave = null;

      if (["cl", "casual"].includes(rawS)) {
        statusToSave = "casual";
        attendanceStatusToSave = "LEAVE";
        leaveTypeToSave = "CASUAL";
      } else if (["sl", "sick"].includes(rawS)) {
        statusToSave = "sick";
        attendanceStatusToSave = "LEAVE";
        leaveTypeToSave = "SICK";
      } else if (["spl", "special"].includes(rawS)) {
        statusToSave = "special";
        attendanceStatusToSave = "LEAVE";
        leaveTypeToSave = "SPECIAL";
      } else if (["absent", "a"].includes(rawS)) {
        statusToSave = "absent";
        attendanceStatusToSave = "ABSENT";
        leaveTypeToSave = null;
      }

      // Enforce annual leave quota limits (CL max 12, SL max 15 days)
      if (leaveTypeToSave === "CASUAL" && leaveQuota.clRemaining < 1) {
        toast.error(
          `Casual Leave quota exceeded. You have already used or requested all 12 days of CL for ${currentYear}.`,
        );
        return null;
      }
      if (leaveTypeToSave === "SICK" && leaveQuota.slDaysRemaining < 1) {
        toast.error(
          `Sick Leave quota exceeded. You have already used or requested all 15 days of SL for ${currentYear}.`,
        );
        return null;
      }

      let existing =
        normalized.byDate.get(normalizedDate) ||
        annualRecordsByDate.get(normalizedDate) ||
        null;
      // Query DB if not in local state to respect unique index idx_user_batch_date
      if (!existing) {
        try {
          existing = await newAttendanceService.getAttendanceByDate(
            profile?.userId,
            resolvedBatchId,
            normalizedDate,
          );
        } catch {
          existing = null;
        }
      }
      const isPastDate = normalizedDate < today;

      // Check if existing record is already PENDING, REJECTED, or VERIFIED
      let isCorrectionRequest = false;
      if (existing && !existing.autoGenerated) {
        if (existing.verificationStatus === "PENDING") {
          toast.info(
            "A past attendance request for this date is already pending instructor verification. You can edit or cancel it.",
          );
          return null;
        }
        if (existing.verificationStatus === "REJECTED" && !options?.allowResubmit) {
          toast.error(
            `Your attendance request for this date was rejected: "${existing.rejectionReason || "No reason provided"}". Use Re-submit or contact your instructor.`,
          );
          return null;
        }
        if (existing.verificationStatus === "VERIFIED") {
          // If already verified Present or Leave, student CANNOT update (Requirement 2 & 3)
          if (existing.status !== "absent") {
            toast.warn("Verified attendance cannot be updated.");
            return null;
          }
          // If verified Absent, student can raise issue for update (Requirement 6)
          isCorrectionRequest = true;
        }
      }

      const finalRemarks = isCorrectionRequest
        ? `[CORRECTION_REQUEST] ${remarks || "Dispute on absent record"}`
        : remarks;

      const targetVerificationStatus = isPastDate ? "PENDING" : "VERIFIED";

      let result;
      if (existing?.$id) {
        result = await newAttendanceService.updateAttendance(existing.$id, {
          status: statusToSave,
          attendanceStatus: attendanceStatusToSave,
          leaveType: leaveTypeToSave,
          remarks: finalRemarks,
          markedBy: profile?.userId,
          verificationStatus: targetVerificationStatus,
          rejectionReason: null,
        });
      } else {
        result = await newAttendanceService.createAttendance({
          userId: profile?.userId,
          batchId: resolvedBatchId,
          tradeId: profile?.tradeId || null,
          date: normalizedDate,
          status: statusToSave,
          attendanceStatus: attendanceStatusToSave,
          leaveType: leaveTypeToSave,
          remarks: finalRemarks,
          markedBy: profile?.userId,
          verificationStatus: targetVerificationStatus,
          rejectionReason: null,
        });
      }

      // Update local month records only if this date belongs to the currently viewed month
      if (normalizedDate.substring(0, 7) === viewedYearMonth) {
        setRawMonthlyRecords((prev) => {
          const next = Array.isArray(prev) ? [...prev] : [];
          const idx = next.findIndex(
            (r) => normalizeDate(r?.date) === normalizedDate,
          );
          const merged = {
            ...(idx >= 0 ? next[idx] : {}),
            ...(result || {}),
            date: normalizedDate,
            status: statusToSave,
            attendanceStatus: attendanceStatusToSave,
            leaveType: leaveTypeToSave,
            remarks: finalRemarks,
            markedBy: profile?.userId,
            verificationStatus: targetVerificationStatus,
            rejectionReason: null,
            markedAt: result?.markedAt || new Date().toISOString(),
          };
          if (idx >= 0) next[idx] = merged;
          else next.push(merged);
          updateCurrentMonthCache(next);
          return next;
        });
      } else {
        invalidateMonthCacheForDates([normalizedDate]);
      }

      setLastUpdatedDate(normalizedDate);
      if (lastUpdatedTimerRef.current) {
        clearTimeout(lastUpdatedTimerRef.current);
      }
      lastUpdatedTimerRef.current = setTimeout(
        () => setLastUpdatedDate(null),
        2200,
      );

      // Persist attendance marked status locally & to SW cache for background notification silencing
      try {
        if (normalizedDate === today) {
          localStorage.setItem(
            `att_marked_${today}_${profile?.userId}`,
            "true",
          );
          if ("caches" in window) {
            caches.open("iti-sw-state").then((c) => {
              c.put(`att-marked-${today}`, new Response("true")).catch(() => {});
            });
          }
        }
      } catch {
        // Safe ignore
      }

      fetchAnnualLeaves();
      if (isPastDate) {
        toast.success(
          "Past attendance request submitted! It will count in your stats once verified by your instructor.",
        );
      } else {
        toast.success("Today's attendance marked successfully!");
      }
      return result;
    } catch (error) {
      console.error("Error marking attendance:", error);
      toast.error("Failed to mark attendance.");
      throw error;
    }
  };

  const markMultipleAttendance = async ({
    dates = [],
    status = "present",
    remarks = "",
  }) => {
    try {
      if (!Array.isArray(dates) || dates.length === 0) {
        toast.warn("No dates provided to mark.");
        return null;
      }
      if (!batchData?.canMarkPrevious) {
        toast.warn("Past attendance marking is disabled for this batch.");
        return null;
      }

      const today = format(new Date(), "yyyy-MM-dd");
      const rawS = String(status || "").trim().toLowerCase();
      let statusToSave = "present";
      let attendanceStatusToSave = "PRESENT";
      let leaveTypeToSave = null;

      if (["cl", "casual"].includes(rawS)) {
        statusToSave = "casual";
        attendanceStatusToSave = "LEAVE";
        leaveTypeToSave = "CASUAL";
      } else if (["sl", "sick"].includes(rawS)) {
        statusToSave = "sick";
        attendanceStatusToSave = "LEAVE";
        leaveTypeToSave = "SICK";
      } else if (["spl", "special"].includes(rawS)) {
        statusToSave = "special";
        attendanceStatusToSave = "LEAVE";
        leaveTypeToSave = "SPECIAL";
      } else if (["absent", "a"].includes(rawS)) {
        statusToSave = "absent";
        attendanceStatusToSave = "ABSENT";
        leaveTypeToSave = null;
      }

      const recordsToCreate = [];
      const skippedDates = [];
      const seenDates = new Set();

      for (const d of dates) {
        const normalizedDate = normalizeDate(d);
        if (!normalizedDate || seenDates.has(normalizedDate) || normalizedDate > today) {
          skippedDates.push(d);
          continue;
        }
        seenDates.add(normalizedDate);

        if (holidays.has(normalizedDate)) {
          skippedDates.push(d);
          continue;
        }
        if (effectiveStartDate && normalizedDate < effectiveStartDate) {
          skippedDates.push(d);
          continue;
        }

        const existing =
          normalized.byDate.get(normalizedDate) ||
          annualRecordsByDate.get(normalizedDate) ||
          null;
        if (existing && !existing.autoGenerated) {
          if (
            existing.verificationStatus === "PENDING" ||
            existing.verificationStatus === "REJECTED"
          ) {
            skippedDates.push(d);
            continue;
          }
          if (existing.verificationStatus === "VERIFIED" && existing.status !== "absent") {
            skippedDates.push(d);
            continue;
          }
        }

        const isPastDate = normalizedDate < today;
        const targetVerificationStatus = isPastDate ? "PENDING" : "VERIFIED";
        const isCorrection =
          existing &&
          !existing.autoGenerated &&
          existing.verificationStatus === "VERIFIED" &&
          existing.status === "absent";
        const finalRemarks = isCorrection
          ? `[CORRECTION_REQUEST] ${remarks || "Dispute on absent record"}`
          : remarks;

        recordsToCreate.push({
          userId: profile?.userId,
          batchId: resolvedBatchId,
          tradeId: profile?.tradeId || null,
          date: normalizedDate,
          status: statusToSave,
          attendanceStatus: attendanceStatusToSave,
          leaveType: leaveTypeToSave,
          remarks: finalRemarks,
          markedBy: profile?.userId,
          verificationStatus: targetVerificationStatus,
          rejectionReason: null,
        });
      }

      // Enforce annual leave quota limits against the actual eligible dates count
      if (leaveTypeToSave === "CASUAL" && recordsToCreate.length > leaveQuota.clRemaining) {
        toast.error(
          `Cannot request ${recordsToCreate.length} day(s) of Casual Leave. You only have ${leaveQuota.clRemaining} day(s) remaining of your 12-day annual quota.`,
        );
        return null;
      }
      if (leaveTypeToSave === "SICK" && recordsToCreate.length > leaveQuota.slDaysRemaining) {
        toast.error(
          `Cannot request ${recordsToCreate.length} day(s) of Sick Leave. You only have ${leaveQuota.slDaysRemaining} day(s) remaining of your 15-day annual quota.`,
        );
        return null;
      }

      if (recordsToCreate.length === 0) {
        if (skippedDates.length > 0) {
          toast.info(
            "Selected dates were skipped (already pending/verified, or on a holiday).",
          );
        }
        return [];
      }

      // Single bulk Cloud Function execution instead of N sequential calls
      const bulkResult = await newAttendanceService.createMultipleAttendance(
        recordsToCreate,
      );
      const savedList = Array.isArray(bulkResult?.success)
        ? bulkResult.success
        : [];
      const savedByDate = new Map(
        savedList
          .map((doc) => [normalizeDate(doc?.date), doc])
          .filter(([dk]) => Boolean(dk)),
      );

      const nowIso = new Date().toISOString();
      const successfulRecords =
        savedList.length > 0
          ? recordsToCreate
              .filter((r) => savedByDate.has(r.date))
              .map((r) => ({
                ...r,
                ...(savedByDate.get(r.date) || {}),
                date: r.date,
                markedAt: savedByDate.get(r.date)?.markedAt || nowIso,
              }))
          : [];

      if (successfulRecords.length > 0) {
        const currentMonthItems = successfulRecords.filter(
          (item) => item.date.substring(0, 7) === viewedYearMonth,
        );
        if (currentMonthItems.length > 0) {
          setRawMonthlyRecords((prev) => {
            const next = Array.isArray(prev) ? [...prev] : [];
            currentMonthItems.forEach((item) => {
              const idx = next.findIndex(
                (r) => normalizeDate(r?.date) === item.date,
              );
              if (idx >= 0) next[idx] = { ...next[idx], ...item };
              else next.push(item);
            });
            updateCurrentMonthCache(next);
            return next;
          });
        }

        invalidateMonthCacheForDates(successfulRecords.map((item) => item.date));

        toast.success(
          `Submitted ${successfulRecords.length} past attendance request(s) for instructor verification!`,
        );
        fetchAnnualLeaves();
      } else {
        toast.info(
          "Selected dates were skipped (already pending/verified, or on a holiday).",
        );
      }

      return successfulRecords;
    } catch (error) {
      console.error("Error in markMultipleAttendance:", error);
      toast.error("Failed to submit past attendance requests.");
      throw error;
    }
  };

  const handleMonthChange = useCallback((dateOrStr) => {
    const month =
      typeof dateOrStr === "string"
        ? dateOrStr
        : format(dateOrStr, "MMMM yyyy");
    setCurrentMonth(month);
    if (typeof dateOrStr !== "string") setSelectedDate(dateOrStr);
  }, []);

  const cancelAttendanceRequest = useCallback(
    async (record) => {
      try {
        if (!record?.$id) return;
        if (record.verificationStatus !== "PENDING") {
          toast.warn("Only pending requests can be cancelled.");
          return;
        }

        const recordDate = normalizeDate(record.date);
        const isCorrection = record.remarks?.includes("[CORRECTION_REQUEST]");
        if (isCorrection) {
          // Revert back to original verified absent record
          await newAttendanceService.updateAttendance(record.$id, {
            status: "absent",
            attendanceStatus: "ABSENT",
            leaveType: null,
            verificationStatus: "VERIFIED",
            remarks: "Correction request cancelled by student",
          });

          setRawMonthlyRecords((prev) => {
            const next = Array.isArray(prev) ? [...prev] : [];
            const idx = next.findIndex((r) => r.$id === record.$id);
            if (idx >= 0) {
              next[idx] = {
                ...next[idx],
                status: "absent",
                attendanceStatus: "ABSENT",
                leaveType: null,
                verificationStatus: "VERIFIED",
                remarks: "Correction request cancelled by student",
              };
            }
            updateCurrentMonthCache(next);
            return next;
          });
        } else {
          // Delete pending request
          await newAttendanceService.deleteAttendance(record.$id);

          setRawMonthlyRecords((prev) => {
            const next = Array.isArray(prev) ? [...prev] : [];
            const filtered = next.filter((r) => r.$id !== record.$id);
            updateCurrentMonthCache(filtered);
            return filtered;
          });
        }

        if (recordDate) invalidateMonthCacheForDates([recordDate]);
        fetchAnnualLeaves();
        toast.success("Attendance request cancelled successfully.");
      } catch (err) {
        console.error("Error cancelling attendance request:", err);
        toast.error("Failed to cancel attendance request.");
        throw err;
      }
    },
    [fetchAnnualLeaves, updateCurrentMonthCache, invalidateMonthCacheForDates],
  );

  const updateAttendanceRequest = useCallback(
    async (record, { status, remarks }) => {
      try {
        if (!record?.$id) return;
        if (record.verificationStatus !== "PENDING") {
          toast.warn("Only pending requests can be modified.");
          return;
        }

        const rawS = String(status || "present").trim().toLowerCase();
        let statusToSave = "present";
        let attendanceStatusToSave = "PRESENT";
        let leaveTypeToSave = null;

        if (["cl", "casual"].includes(rawS)) {
          statusToSave = "casual";
          attendanceStatusToSave = "LEAVE";
          leaveTypeToSave = "CASUAL";
        } else if (["sl", "sick"].includes(rawS)) {
          statusToSave = "sick";
          attendanceStatusToSave = "LEAVE";
          leaveTypeToSave = "SICK";
        } else if (["spl", "special"].includes(rawS)) {
          statusToSave = "special";
          attendanceStatusToSave = "LEAVE";
          leaveTypeToSave = "SPECIAL";
        } else if (["absent", "a"].includes(rawS)) {
          statusToSave = "absent";
          attendanceStatusToSave = "ABSENT";
          leaveTypeToSave = null;
        }

        const isCorrection = record.remarks?.includes("[CORRECTION_REQUEST]");
        const cleanRemarks = String(remarks || "")
          .replace("[CORRECTION_REQUEST]", "")
          .trim();
        const finalRemarks = isCorrection
          ? `[CORRECTION_REQUEST] ${cleanRemarks}`
          : cleanRemarks;

        const updated = await newAttendanceService.updateAttendance(record.$id, {
          status: statusToSave,
          attendanceStatus: attendanceStatusToSave,
          leaveType: leaveTypeToSave,
          remarks: finalRemarks,
          verificationStatus: "PENDING",
        });

        const recordDate = normalizeDate(record.date);
        setRawMonthlyRecords((prev) => {
          const next = Array.isArray(prev) ? [...prev] : [];
          const idx = next.findIndex((r) => r.$id === record.$id);
          if (idx >= 0) {
            next[idx] = {
              ...next[idx],
              status: statusToSave,
              attendanceStatus: attendanceStatusToSave,
              leaveType: leaveTypeToSave,
              remarks: finalRemarks,
              verificationStatus: "PENDING",
            };
          }
          updateCurrentMonthCache(next);
          return next;
        });

        if (recordDate) invalidateMonthCacheForDates([recordDate]);
        fetchAnnualLeaves();
        toast.success("Attendance request updated successfully!");
        return updated;
      } catch (err) {
        console.error("Error updating attendance request:", err);
        toast.error("Failed to update attendance request.");
        throw err;
      }
    },
    [fetchAnnualLeaves, updateCurrentMonthCache, invalidateMonthCacheForDates],
  );

  return {
    isLoadingAttendance:
      isLoadingAttendance || isResolvingBatch || isLoadingEnrollment,
    isLoadingOverallStats,
    batchData,
    tradeData,
    studentAttendance,
    holidays,
    workingDays: finalAttendanceMap,
    finalAttendanceMap,
    finalAttendanceRecords,
    workingDaysList,
    attendanceByDate: finalAttendanceMap,
    // Raw DB records keyed by date — includes Sundays, 2nd/4th Saturdays etc.
    // Used by the calendar to display records on non-working days without
    // affecting stats which are calculated from finalAttendanceMap only.
    rawAttendanceByDate: normalized.byDate,
    todayAttendanceRecord,
    attendanceStats: stats,
    monthlyStats: stats,
    overallStats,
    overallToTodayStats,
    leaveQuota,
    currentMonth,
    selectedDate,
    setSelectedDate,
    handleMonthChange,
    markAttendance,
    markMultipleAttendance,
    cancelAttendanceRequest,
    updateAttendanceRequest,
    pendingPreviousCount,
    lastUpdatedDate,
    invalidRecords,
    enrollmentDate,
    effectiveStartDate,
  };
};


