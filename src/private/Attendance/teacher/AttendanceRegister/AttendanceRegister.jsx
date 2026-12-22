import {
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import { useSearchParams } from "react-router-dom";
import { useSelector } from "react-redux";
import batchService from "@/services/batch/batchService";
import batchStudentService from "@/services/batch/batchStudentService";
import { Query } from "appwrite";
import { selectProfile } from "@/store/profileSlice";
import { selectUser } from "@/store/userSlice";
import {
  selectActiveBatchId,
  selectActiveBatchInitialized,
  selectUserBatches,
} from "@/store/activeBatchSlice";
import userProfileService from "@/services/auth/userProfileService";
import AttendanceHeader from "./components/AttendanceHeader";
import AttendanceTable from "./components/AttendanceTable";
import LoadingSpinner from "./components/LoadingSpinner";
import NoBatchTeacherView from "@/components/components/NoBatchTeacherView";
import {
  format,
  getDaysInMonth,
  addMonths,
  subMonths,
  endOfMonth,
} from "date-fns";
import DailyBatchAttendanceModal from "./components/DailyBatchAttendanceModal";
import StudentMonthlyAttendanceModal from "./components/StudentMonthlyAttendanceModal";
import StudentManagementModal from "@/private/teacher/batch/view-batch/tabs/profiles/components/StudentManagementModal";
import StatsDiscrepancyModal from "./components/StatsDiscrepancyModal";
import VerifyAttendanceModal from "./components/VerifyAttendanceModal";
import { AlertTriangle, Flag, X } from "lucide-react";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import holidayService from "@/services/attendance/holidaysService";
import { attendanceTrackingService } from "@/services/attendance/attendanceTrackingService";

import { useAttendanceRealtime } from "./hooks/useAttendanceRealtime";
import { toast } from "react-toastify";
import { DEFAULT_VISIBILITY } from "./components/ColumnGroupConfig";


// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Build a local-midnight Date from a "yyyy-MM-dd" or ISO string. */
const toLocalDate = (iso) => {
  const d = new Date(iso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
};

/** Return the first-of-month local Date for any date value. */
const toMonthStart = (d) => new Date(d.getFullYear(), d.getMonth(), 1);

/** Parse a "yyyy-MM" query parameter into a first-of-month local Date, or null if invalid. */
const parseMonthParam = (value) => {
  if (!value || !/^\d{4}-\d{2}$/.test(value)) return null;
  const [year, month] = value.split("-").map(Number);
  if (month < 1 || month > 12) return null;
  const parsed = new Date(year, month - 1, 1);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1
  ) {
    return null;
  }
  return parsed;
};

/** Empty cumulative stats shape shared by register table & student modal. */
const EMPTY_PREV_STATS = {
  workingDays: 0,
  presentDays: 0,
  rawPresentDays: 0,
  totalPresent: 0,
  absentDays: 0,
  casualLeaves: 0,
  sickLeaves: 0,
  specialLeaves: 0,
  onDutyLeaves: 0,
  percentage: 0,
};

/** Stable cache key for batch+month combinations. */
const cacheKey = (batchId, month) =>
  `${batchId}-${month.getFullYear()}-${month.getMonth()}`;

/** Compute a student's monthlyAttendanceStats shape locally from current-month rows. */
const computeUserMonthStats = ({
  records = [],
  userId,
  batchId,
  yearMonth,
  holidaysMap = new Map(),
  enrollmentDate = null,
}) => {
  let presentDays = 0;
  let absentDays = 0;
  let casualLeaves = 0;
  let sickLeaves = 0;
  let specialLeaves = 0;
  let onDutyLeaves = 0;
  let halfDays = 0;
  let lateDays = 0;

  const enrollStr = enrollmentDate ? String(enrollmentDate).substring(0, 10) : null;

  (records || []).forEach((r) => {
    if (!r || r.userId !== userId || !r.date) return;
    const dateStr = String(r.date).substring(0, 10);
    if (!dateStr.startsWith(yearMonth)) return;
    if (enrollStr && dateStr < enrollStr) return;
    if (holidaysMap instanceof Map && holidaysMap.has(dateStr)) return;
    if (r.verificationStatus === "PENDING") return;

    const lt = String(r.leaveType || "").toUpperCase();
    const s = String(r.status || r.attendanceStatus || "").toLowerCase();
    if (s === "present" || s === "p") presentDays++;
    else if (s === "absent" || s === "a") absentDays++;
    else if (s === "casual" || s === "cl" || s === "leave" || lt === "CASUAL") casualLeaves++;
    else if (s === "sick" || s === "sl" || lt === "SICK") sickLeaves++;
    else if (s === "special" || s === "spl" || lt === "SPECIAL") specialLeaves++;
    else if (s === "on_duty" || s === "od" || lt === "ON_DUTY") onDutyLeaves++;
    else if (s === "half_day" || s === "hd") halfDays++;
    else if (s === "late" || s === "l") lateDays++;
  });

  const totalPresent = presentDays + casualLeaves + sickLeaves + specialLeaves + onDutyLeaves;
  const workingDays = totalPresent + absentDays + halfDays + lateDays;
  const attendancePercentage =
    workingDays > 0 ? parseFloat(((totalPresent / workingDays) * 100).toFixed(1)) : 0;

  return {
    userId,
    batchId,
    yearMonth,
    workingDays,
    presentDays,
    absentDays,
    casualLeaves,
    sickLeaves,
    specialLeaves,
    onDutyLeaves,
    halfDays,
    lateDays,
    totalPresent,
    attendancePercentage,
  };
};

// ─────────────────────────────────────────────────────────────────────────────
// Initial loading state
// ─────────────────────────────────────────────────────────────────────────────
const INITIAL_LOADING = {
  initial: true,
  students: false,
  attendance: false,
  stats: false,
  holiday: false, // FIX: was missing — caused string-key bug in original code
};

// ─────────────────────────────────────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────────────────────────────────────
const AttendanceRegister = () => {
  const profile = useSelector(selectProfile);
  const user    = useSelector(selectUser);
  const activeBatchId = useSelector(selectActiveBatchId);
  const reduxUserBatches = useSelector(selectUserBatches);
  const isActiveBatchInitialized = useSelector(selectActiveBatchInitialized);

  // ── Refs ────────────────────────────────────────────────────────────────
  // FIX: Don't reset in cleanup — that caused double-fetch in React StrictMode.
  const batchFetchedRef        = useRef(false);
  const abortControllerRef     = useRef(null);
  // FIX: Store cache keys in a single ref object to avoid stale-closure issues.
  const fetchCacheRef          = useRef({ attendance: null, stats: null });

  // ── Core state ───────────────────────────────────────────────────────────
  const [columnVisibility, setColumnVisibility] = useState(DEFAULT_VISIBILITY);
  const [compactView, setCompactView] = useState(true);
  const [lowAttendanceOnly, setLowAttendanceOnly] = useState(false);
  const [batches,          setBatches]          = useState(new Map());
  const [selectedBatch,    setSelectedBatch]    = useState("");
  const [students,         setStudents]         = useState(null);
  const [searchParams,     setSearchParams]     = useSearchParams();
  const monthParam = searchParams.get("month");
  const selectedMonth = useMemo(
    () => parseMonthParam(monthParam) || toMonthStart(new Date()),
    [monthParam],
  );
  const [holidays,         setHolidays]         = useState(new Map());
  const [newAttendance,    setNewAttendance]    = useState([]);
  const [studentStatsMap,  setStudentStatsMap]  = useState(new Map());
  const [currentMonthlyStatsMap, setCurrentMonthlyStatsMap] = useState(new Map());
  const [loading,          setLoading]          = useState(INITIAL_LOADING);

  const newAttendanceRef = useRef([]);
  useEffect(() => {
    newAttendanceRef.current = newAttendance;
  }, [newAttendance]);

  // ── Modal state ──────────────────────────────────────────────────────────
  const [isModalOpen,          setIsModalOpen]          = useState(false);
  const [selectedDate,         setSelectedDate]         = useState(null);
  const [selectedStudent,      setSelectedStudent]      = useState(null);
  const [selectedStudentDate,  setSelectedStudentDate]  = useState(null);
  const [activeStudentId,      setActiveStudentId]      = useState(null);
  const [updatingAttendance,   setUpdatingAttendance]   = useState(new Map());

  // ── Student Profile Modal State ──────────────────────────────────────────
  const [viewProfileUserId,    setViewProfileUserId]    = useState(null);
  const [profileTab,           setProfileTab]           = useState("profile");
  const [selectedProfileStudent, setSelectedProfileStudent] = useState(null);

  // ── Stats Discrepancy Modal State ────────────────────────────────────────
  const [discrepancyData, setDiscrepancyData] = useState({ hasDiscrepancies: false, mismatches: [] });
  const [isFixModalOpen,  setIsFixModalOpen]  = useState(false);
  const [isVerifyingStats, setIsVerifyingStats] = useState(false);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [isVerifyModalOpen, setIsVerifyModalOpen] = useState(false);

  const handleManualVerifyStats = useCallback(async () => {
    if (!selectedBatch || !students?.length) return;
    setIsVerifyingStats(true);
    try {
      const yearMonthStr = `${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, "0")}`;
      const res = await newAttendanceService.verifyBatchMonthlyStats(selectedBatch, yearMonthStr, students);
      if (!res?.hasDiscrepancies) {
        setDiscrepancyData({ hasDiscrepancies: false, mismatches: [] });
        toast.success("✅ All monthly attendance stats are verified and match daily records!");
      } else {
        setDiscrepancyData(res);
        setIsFixModalOpen(true);
      }
    } catch (error) {
      console.error("Error verifying stats:", error);
      toast.error("Failed to verify monthly stats.");
    } finally {
      setIsVerifyingStats(false);
    }
  }, [selectedBatch, selectedMonth, students]);

  const fetchPendingRequests = useCallback(async () => {
    if (!selectedBatch) {
      setPendingRequests([]);
      return;
    }
    try {
      const p = await newAttendanceService.getPendingAttendanceRequests(selectedBatch);
      setPendingRequests(p || []);
    } catch (err) {
      console.error("Error fetching pending requests:", err);
      setPendingRequests([]);
    }
  }, [selectedBatch]);

  useEffect(() => {
    fetchPendingRequests();
  }, [fetchPendingRequests]);



  const handleOpenStudentProfile = useCallback((student) => {
    if (!student || student.isTeacher) return;
    setActiveStudentId(student.userId);
    setSelectedProfileStudent(student);
    setViewProfileUserId(student.userId);
    setProfileTab("profile");
  }, []);

  // ── Realtime sync ────────────────────────────────────────────────────────
  useAttendanceRealtime(selectedBatch, selectedMonth, setNewAttendance);

  // ── Loading helper ───────────────────────────────────────────────────────
  // FIX: Accepts a string key; original code called setLoading("holiday", true)
  //      which passed a string to the reducer instead of calling updateLoading.
  const updateLoading = useCallback((key, value) => {
    setLoading((prev) => ({ ...prev, [key]: value }));
  }, []);

  // ── Derived: attendance map (userId → dateStr → status) ─────────────────
  const newAttendanceMap = useMemo(() => {
    const map = new Map();
    (newAttendance || []).forEach((att) => {
      let inner = map.get(att.userId);
      if (!inner) {
        inner = new Map();
        map.set(att.userId, inner);
      }
      let rawStatus = att.attendanceStatus ? att.attendanceStatus.toLowerCase() : (att.status || "");
      if (rawStatus === "leave") {
        const lt = String(att.leaveType || "").toLowerCase();
        rawStatus = lt ? (lt === "casual" ? "casual" : lt === "sick" ? "sick" : lt === "special" ? "special" : lt === "on_duty" ? "on_duty" : "casual") : "casual";
      }
      inner.set(att.date, rawStatus);
    });
    return map;
  }, [newAttendance]);

  // ── Derived: raw attendance documents map (userId → dateStr → rawRecord) ──
  const rawAttendanceMap = useMemo(() => {
    const map = new Map();
    (newAttendance || []).forEach((att) => {
      let inner = map.get(att.userId);
      if (!inner) {
        inner = new Map();
        map.set(att.userId, inner);
      }
      inner.set(att.date, att);
    });
    return map;
  }, [newAttendance]);

  // ── Derived: duplicate & holiday entry flags for quick correction ────────
  const attendanceFlagData = useMemo(() => {
    const docsByUserDate = new Map();
    const studentFlags = new Map();
    const holidayFlagCounts = new Map();
    const studentLookup = new Map((students || []).map((s) => [s.userId, s]));

    (newAttendance || []).forEach((att) => {
      if (!att?.userId || !att?.date) return;
      let userMap = docsByUserDate.get(att.userId);
      if (!userMap) {
        userMap = new Map();
        docsByUserDate.set(att.userId, userMap);
      }
      const list = userMap.get(att.date) || [];
      list.push(att);
      userMap.set(att.date, list);
    });

    docsByUserDate.forEach((dateMap, userId) => {
      const stu = studentLookup.get(userId);
      if (!stu) return;
      const isTeacher = Boolean(stu.isTeacher);
      const duplicateDates = new Set();
      const holidayDates = new Set();

      dateMap.forEach((docs, dateStr) => {
        const isDuplicate = docs.length > 1;
        const isHolidayEntry = !isTeacher && holidays.has(dateStr);

        if (isDuplicate) duplicateDates.add(dateStr);
        if (isHolidayEntry) {
          holidayDates.add(dateStr);
          holidayFlagCounts.set(
            dateStr,
            (holidayFlagCounts.get(dateStr) || 0) + docs.length,
          );
        }
      });

      if (duplicateDates.size > 0 || holidayDates.size > 0) {
        const allFlagDates = [...new Set([...holidayDates, ...duplicateDates])].sort();
        studentFlags.set(userId, {
          userId,
          student: stu,
          duplicateDates,
          holidayDates,
          duplicateCount: duplicateDates.size,
          holidayCount: holidayDates.size,
          totalFlagDates: allFlagDates.length,
          firstFlagDate: allFlagDates[0] || null,
        });
      }
    });

    let totalDuplicates = 0;
    let totalHolidayEntries = 0;
    studentFlags.forEach((f) => {
      totalDuplicates += f.duplicateCount;
      totalHolidayEntries += f.holidayCount;
    });

    return {
      docsByUserDate,
      studentFlags,
      holidayFlagCounts,
      flaggedStudents: [...studentFlags.values()],
      totalDuplicates,
      totalHolidayEntries,
      hasFlags: studentFlags.size > 0,
    };
  }, [newAttendance, holidays, students]);

  // ── Derived: stable batch dates ──────────────────────────────────────────
  const { batchStartDate, rawBatchStartDate, batchEndDate, rawBatchEndDate } = useMemo(() => {
    const data = batches.get(selectedBatch);
    if (!data?.start_date) return { batchStartDate: null, rawBatchStartDate: null, batchEndDate: null, rawBatchEndDate: null };
    const rawStart = toLocalDate(data.start_date);
    const rawEnd   = data.end_date ? toLocalDate(data.end_date) : null;

    return {
      batchStartDate:    toMonthStart(rawStart), // first-of-month, used for nav clamping
      rawBatchStartDate: rawStart,               // exact day, used for column filtering
      batchEndDate:      rawEnd ? toMonthStart(rawEnd) : null,
      rawBatchEndDate:   rawEnd,                 // exact day
    };
  }, [batches, selectedBatch]);

  // ── Check whether a student row has a pending update ────────────────────
  const isStudentUpdating = useCallback(
    (studentId) => {
      for (const key of updatingAttendance.keys()) {
        if (key.startsWith(`${studentId}-`)) return true;
      }
      return false;
    },
    [updatingAttendance],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch: batches (once per mount)
  // ─────────────────────────────────────────────────────────────────────────
  const fetchBatches = useCallback(async () => {
    if (!profile?.userId || batchFetchedRef.current) return;
    batchFetchedRef.current = true; // guard before await to prevent race

    try {
      let docs = [];
      // Reuse teacher batches already fetched by Redux initializeActiveBatch (avoids duplicate listBatches call)
      if (isActiveBatchInitialized && Array.isArray(reduxUserBatches)) {
        docs = reduxUserBatches.filter((b) => b && b.isActive !== false);
      } else {
        const response = await batchService.listBatches([
          Query.equal("teacherId", profile.userId),
          Query.equal("isActive", true),
          Query.select(["$id", "BatchName", "start_date", "end_date", "tradeId"]),
        ]);
        docs = response.documents || response.rows || [];
      }

      const newMap = new Map();
      docs.forEach((batch) => newMap.set(batch.$id, batch));
      setBatches(newMap);

      // Auto-select: prefer URL ?batchId=, then globally active batch, fall back to last in list
      if (docs.length > 0) {
        const batchIdParam = searchParams.get("batchId");
        const preferredId =
          batchIdParam && newMap.has(batchIdParam)
            ? batchIdParam
            : activeBatchId && newMap.has(activeBatchId)
            ? activeBatchId
            : docs[docs.length - 1].$id;
        setSelectedBatch(preferredId);
      }
    } catch (error) {
      console.error("Error fetching batches:", error);
      batchFetchedRef.current = false; // allow retry on error
    } finally {
      updateLoading("initial", false);
    }
  }, [profile?.userId, activeBatchId, searchParams, updateLoading, isActiveBatchInitialized, reduxUserBatches]);

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch: students + holidays (runs when selectedBatch changes)
  // ─────────────────────────────────────────────────────────────────────────
  const fetchStudentsAndHolidays = useCallback(async () => {
    if (!selectedBatch || !batches.has(selectedBatch)) return;

    // Cancel any in-flight request from a previous batch selection
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const signal = controller.signal;

    // Reset per-batch state
    setStudents(null);
    setHolidays(new Map());
    setNewAttendance([]);        // use empty array, not null, for safer downstream code
    setStudentStatsMap(new Map());
    setUpdatingAttendance(new Map());
    fetchCacheRef.current = { attendance: null, stats: null }; // invalidate cache

    updateLoading("students", true);
    updateLoading("holiday", true);

    try {
      const [holidaysData, studentsData] = await Promise.all([
        holidayService.getBatchHolidays(selectedBatch).catch((err) => {
          console.error("Error fetching holidays:", err);
          return [];
        }),
        (async () => {
          const batchStudents = await batchStudentService.getBatchStudents(selectedBatch);
          const userIds = batchStudents.map((doc) => doc.studentId).filter(Boolean);
          if (userIds.length === 0) return [];
          const profilesMap = await userProfileService.getProfilesByUserIds(userIds);

          const batchStudentMap = new Map();
          batchStudents.forEach((bs) => {
            if (bs.studentId) batchStudentMap.set(bs.studentId, bs);
          });

          return userIds
            .map((uid) => {
              const p = profilesMap.get(uid);
              const bs = batchStudentMap.get(uid);
              if (!p && !bs) return null;

              const rollNo =
                bs?.rollNumber ||
                bs?.registerId ||
                p?.rollNumber ||
                p?.registerId ||
                p?.rollNo ||
                "N/A";

              return {
                userId: uid,
                userName: p?.userName || p?.name || "Student",
                studentId: rollNo,
                rollNo: rollNo,
                rollNumber: bs?.rollNumber || p?.rollNumber || rollNo,
                registerId: bs?.registerId || p?.registerId || null,
                profileImage: p?.profileImage || "",
                // Per-student enrollment date: used to compute working days for the enrollment month
                enrollmentDate: bs?.enrollmentDate || bs?.joinedAt || null,
              };
            })
            .filter(Boolean);

        })(),
      ]);

      if (signal.aborted) return;

      const holidayMap = new Map();
      holidaysData.forEach((h) => holidayMap.set(h.date, h));
      setHolidays(holidayMap);

      const sortedStudentsData = [...studentsData].sort((a, b) => {
        const rollA = String(a.studentId || a.rollNo || "").trim();
        const rollB = String(b.studentId || b.rollNo || "").trim();
        if (!rollA && !rollB) {
          return String(a.userName || "").localeCompare(String(b.userName || ""));
        }
        if (!rollA) return 1;
        if (!rollB) return -1;
        return rollA.localeCompare(rollB, undefined, { numeric: true, sensitivity: "base" });
      });

      let finalStudents = sortedStudentsData;
      if (profile?.userId) {
        finalStudents = [
          {
            $id: profile.$id || profile.userId,
            userId: profile.userId,
            userName: `${profile.userName || profile.name || "Instructor"} - Teacher`,
            studentId: "Teacher",
            profileImage: profile.profileImage || "",
            isTeacher: true,
          },
          ...sortedStudentsData.filter((s) => s.userId !== profile.userId),
        ];
      }
      setStudents(finalStudents);
    } catch (error) {
      if (error.name !== "AbortError" && !signal.aborted) {
        console.error("Error fetching students and holidays:", error);
        setStudents([]);
      }
    } finally {
      if (!signal.aborted) {
        updateLoading("students", false);
        updateLoading("holiday", false);
      }
    }
  }, [selectedBatch, batches, updateLoading, profile]);

  // ─────────────────────────────────────────────────────────────────────────
  // Fetch: attendance + stats
  // FIX: cache keys are now read/written via a single ref (fetchCacheRef) so
  //      they are never stale inside useCallback closures.
  // FIX: stats are fetched via a single multi-student call instead of N serial
  //      calls (depends on newAttendanceService supporting it; falls back to
  //      parallel Promise.all to avoid the original serial pattern).
  // ─────────────────────────────────────────────────────────────────────────
  const fetchAttendanceAndStats = useCallback(
    async (signal) => {
      if (!selectedBatch || !students?.length) return;

      const batch = batches.get(selectedBatch);
      if (!batch?.start_date) return;

      const currentKey   = cacheKey(selectedBatch, selectedMonth);
      const needsAttendance =
        fetchCacheRef.current.attendance !== currentKey;
      const needsStats   =
        fetchCacheRef.current.stats !== currentKey;

      if (!needsAttendance && !needsStats) return;

      try {
        if (needsAttendance) updateLoading("attendance", true);
        if (needsStats)      updateLoading("stats",      true);

        const studentIds = students.map((s) => s.userId);
        const selYear = selectedMonth.getFullYear();
        const selMonth = selectedMonth.getMonth();
        const yearMonthStr = `${selYear}-${String(selMonth + 1).padStart(2, "0")}`;
        const rawStart = batch.start_date ? toLocalDate(batch.start_date) : null;
        const batchStartYear = rawStart ? rawStart.getFullYear() : null;
        const batchStartMonth = rawStart ? rawStart.getMonth() : null;
        const isBeforeOrEqualBatchStartMonth =
          batchStartYear !== null &&
          (selYear < batchStartYear ||
            (selYear === batchStartYear && selMonth <= batchStartMonth));
        const batchStartYearMonth = rawStart
          ? `${batchStartYear}-${String(batchStartMonth + 1).padStart(2, "0")}`
          : null;

        // Run attendance, current-month stats, and cumulative past stats in parallel
        const [attPair, prevStatsMap] = await Promise.all([
          needsAttendance
            ? Promise.all([
                newAttendanceService.getMonthlyAttendance(
                  studentIds,
                  selectedBatch,
                  selYear,
                  selMonth + 1,
                ),
                newAttendanceService.getBatchMonthlyStats(
                  selectedBatch,
                  yearMonthStr,
                ),
              ])
            : Promise.resolve(null),
          needsStats
            ? isBeforeOrEqualBatchStartMonth
              ? Promise.resolve(null)
              : newAttendanceService.getBatchCumulativeMonthlyStats(
                  selectedBatch,
                  yearMonthStr,
                  batchStartYearMonth,
                )
            : Promise.resolve(undefined),
        ]);

        if (signal?.aborted) return;

        if (needsAttendance && attPair) {
          const [result, currentStats] = attPair;
          setNewAttendance(result.documents);
          setCurrentMonthlyStatsMap(currentStats || new Map());
          fetchCacheRef.current.attendance = currentKey;
        }

        if (needsStats) {
          if (isBeforeOrEqualBatchStartMonth) {
            const zeroMap = new Map();
            studentIds.forEach((uid) =>
              zeroMap.set(uid, { ...EMPTY_PREV_STATS }),
            );
            setStudentStatsMap(zeroMap);
            fetchCacheRef.current.stats = currentKey;
          } else {
            let statsMap = prevStatsMap;
            if (!statsMap || statsMap.size === 0) {
              const startDateStr = rawStart
                ? format(rawStart, "yyyy-MM-dd")
                : null;
              const endDateStr = format(
                endOfMonth(subMonths(selectedMonth, 1)),
                "yyyy-MM-dd",
              );
              statsMap =
                await newAttendanceService.getBatchCumulativeStudentStats(
                  studentIds,
                  selectedBatch,
                  startDateStr,
                  endDateStr,
                );
              if (signal?.aborted) return;
            }

            const normalizedMap = new Map(statsMap || []);
            studentIds.forEach((uid) => {
              if (!normalizedMap.has(uid)) {
                normalizedMap.set(uid, { ...EMPTY_PREV_STATS });
              }
            });

            setStudentStatsMap(normalizedMap);
            fetchCacheRef.current.stats = currentKey;
          }
        }
      } catch (error) {
        if (!signal?.aborted) {
          console.error("Error fetching attendance and stats:", error);
          if (needsAttendance) setNewAttendance([]);
        }
      } finally {
        if (!signal?.aborted) {
          if (needsAttendance) updateLoading("attendance", false);
          if (needsStats)      updateLoading("stats",      false);
        }
      }
    },
    [selectedBatch, students, selectedMonth, batches, updateLoading],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Helper: refresh single student's cumulative stats OR sync current month stats
  // ─────────────────────────────────────────────────────────────────────────
  const handleFetchSingleStudentStats = useCallback(
    async (userId) => {
      if (!selectedBatch || !batches.has(selectedBatch)) return;
      const batch = batches.get(selectedBatch);

      const rawStart = batch?.start_date ? toLocalDate(batch.start_date) : null;
      const batchStartYear = rawStart ? rawStart.getFullYear() : null;
      const batchStartMonth = rawStart ? rawStart.getMonth() : null;
      const selYear = selectedMonth.getFullYear();
      const selMonth = selectedMonth.getMonth();
      const isBeforeOrEqualBatchStartMonth =
        batchStartYear !== null &&
        (selYear < batchStartYear || (selYear === batchStartYear && selMonth <= batchStartMonth));

      if (isBeforeOrEqualBatchStartMonth) {
        setStudentStatsMap((prev) => new Map(prev).set(userId, { ...EMPTY_PREV_STATS }));
        return;
      }

      updateLoading("stats", true);
      try {
        const startDateStr = rawStart ? format(rawStart, "yyyy-MM-dd") : null;
        const endDateStr = format(endOfMonth(subMonths(selectedMonth, 1)), "yyyy-MM-dd");
        const stats = await newAttendanceService.getStudentAttendanceStats(
          userId,
          selectedBatch,
          startDateStr,
          endDateStr,
        );
        setStudentStatsMap((prev) => new Map(prev).set(userId, stats));
      } catch (error) {
        console.error("Error fetching single student stats:", error);
        toast.error("Failed to fetch statistics");
      } finally {
        updateLoading("stats", false);
      }
    },
    [selectedBatch, batches, selectedMonth, updateLoading],
  );

  const syncCurrentMonthStatsForUsers = useCallback(
    (attendanceList, targetUserIds, holidaysOverride = holidays) => {
      if (!selectedBatch || !selectedMonth) return;
      const ids = Array.from(new Set(Array.isArray(targetUserIds) ? targetUserIds : [targetUserIds])).filter(Boolean);
      if (ids.length === 0) return;

      const yearMonthStr = format(selectedMonth, "yyyy-MM");
      const studentLookup = new Map((students || []).map((s) => [s.userId, s]));

      setCurrentMonthlyStatsMap((prev) => {
        const next = new Map(prev);
        ids.forEach((uid) => {
          const stu = studentLookup.get(uid);
          const enrollmentDate = !stu?.isTeacher ? stu?.enrollmentDate : null;
          next.set(
            uid,
            computeUserMonthStats({
              records: attendanceList,
              userId: uid,
              batchId: selectedBatch,
              yearMonth: yearMonthStr,
              holidaysMap: holidaysOverride,
              enrollmentDate,
            }),
          );
        });
        return next;
      });
    },
    [selectedBatch, selectedMonth, students, holidays],
  );

  const applyAttendanceMutationResult = useCallback(
    async ({ updatedDocs = [], deletedIds = [], verifiedMeta = null } = {}) => {
      const yearMonthStr = format(selectedMonth, "yyyy-MM");
      const deletedSet = new Set(deletedIds);
      const updatedMap = new Map(
        (updatedDocs || []).filter((d) => d?.$id).map((d) => [d.$id, d]),
      );

      let nextAttendance = (newAttendanceRef.current || []).filter(
        (att) => !deletedSet.has(att.$id) && !updatedMap.has(att.$id),
      );
      updatedDocs.forEach((doc) => {
        if (doc?.$id && String(doc.date || "").startsWith(yearMonthStr)) {
          nextAttendance.push(doc);
        }
      });
      newAttendanceRef.current = nextAttendance;
      setNewAttendance(nextAttendance);

      if (deletedSet.size > 0 || updatedMap.size > 0) {
        setPendingRequests((prev) =>
          (prev || []).filter(
            (req) => !deletedSet.has(req.$id) && !updatedMap.has(req.$id),
          ),
        );
      }

      const inMonthUsers = new Set();
      const pastMonthUsers = new Set();

      updatedDocs.forEach((doc) => {
        if (!doc?.userId || !doc?.date) return;
        const ym = String(doc.date).substring(0, 7);
        if (ym === yearMonthStr) inMonthUsers.add(doc.userId);
        else if (ym < yearMonthStr) pastMonthUsers.add(doc.userId);
      });

      (verifiedMeta || []).forEach((meta) => {
        if (!meta?.userId || !meta?.date) return;
        const ym = String(meta.date).substring(0, 7);
        if (ym === yearMonthStr) inMonthUsers.add(meta.userId);
        else if (ym < yearMonthStr) pastMonthUsers.add(meta.userId);
      });

      if (inMonthUsers.size > 0) {
        syncCurrentMonthStatsForUsers(nextAttendance, Array.from(inMonthUsers));
      }

      if (pastMonthUsers.size === 1) {
        await handleFetchSingleStudentStats(Array.from(pastMonthUsers)[0]);
      } else if (pastMonthUsers.size > 1) {
        fetchCacheRef.current.stats = null;
        await fetchAttendanceAndStats(new AbortController().signal);
      }
    },
    [selectedMonth, syncCurrentMonthStatsForUsers, handleFetchSingleStudentStats, fetchAttendanceAndStats],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Action: toggle a single attendance cell
  // ─────────────────────────────────────────────────────────────────────────
  const onAttendanceStatusChange = useCallback(
    async (userId, date, newStatus) => {
      const isClearAction =
        newStatus === "clear" || newStatus === "undo" || newStatus === "none" || !newStatus;
      const todayStr = format(new Date(), "yyyy-MM-dd");
      if (!isClearAction && date > todayStr) {
        toast.error("Cannot mark attendance for future dates");
        return;
      }

      const key = `${userId}-${date}`;
      setUpdatingAttendance((prev) => new Map(prev).set(key, true));

      try {
        const currentYearMonth = format(selectedMonth, "yyyy-MM");
        const isCurrentMonthDate = String(date || "").startsWith(currentYearMonth);
        const matchingRecords = (newAttendanceRef.current || []).filter(
          (att) => att.userId === userId && att.date === date,
        );
        const existingRecord = matchingRecords[0];

        if (isClearAction) {
          if (matchingRecords.length > 0) {
            const idsToDelete = matchingRecords.map((r) => r.$id).filter(Boolean);
            if (idsToDelete.length === 1) {
              await newAttendanceService.deleteAttendance(idsToDelete[0]);
            } else if (idsToDelete.length > 1) {
              await newAttendanceService.deleteMultipleAttendance(idsToDelete);
            }
            const deletedSet = new Set(idsToDelete);
            const nextAttendance = (newAttendanceRef.current || []).filter(
              (att) => !deletedSet.has(att.$id),
            );
            newAttendanceRef.current = nextAttendance;
            setNewAttendance(nextAttendance);
            setPendingRequests((prev) =>
              (prev || []).filter(
                (req) => !deletedSet.has(req.$id) && !(req.userId === userId && req.date === date),
              ),
            );
            if (isCurrentMonthDate) {
              syncCurrentMonthStatsForUsers(nextAttendance, userId);
            } else if (String(date).substring(0, 7) < currentYearMonth) {
              await handleFetchSingleStudentStats(userId);
            }
            toast.success("Attendance cleared successfully");
          }
          return;
        }

        const payload = attendanceTrackingService.createAttendancePayload({
          userId,
          batchId: selectedBatch,
          tradeId: batches.get(selectedBatch)?.tradeId ?? null,
          date,
          status: newStatus,
          verificationStatus: "VERIFIED",
          verifiedBy: user?.$id,
          verifiedAt: new Date().toISOString(),
          rejectionReason: null,
        });

        const attendanceResponse = existingRecord
          ? await newAttendanceService.updateAttendance(existingRecord.$id, payload)
          : await newAttendanceService.createAttendance(payload);

        // Merge updated record & update monthly summary locally (zero extra GET refetches)
        let nextAttendance = newAttendanceRef.current || [];
        if (isCurrentMonthDate && attendanceResponse?.$id) {
          nextAttendance = [
            ...nextAttendance.filter((att) => att.$id !== attendanceResponse.$id),
            attendanceResponse,
          ];
          newAttendanceRef.current = nextAttendance;
          setNewAttendance(nextAttendance);
          syncCurrentMonthStatsForUsers(nextAttendance, userId);
        } else if (String(date).substring(0, 7) < currentYearMonth) {
          await handleFetchSingleStudentStats(userId);
        }

        setPendingRequests((prev) =>
          (prev || []).filter(
            (req) =>
              req.$id !== attendanceResponse?.$id &&
              !(req.userId === userId && req.date === date),
          ),
        );
      } catch (error) {
        console.error("Error updating attendance:", error);
        toast.error("Failed to update attendance");
      } finally {
        setUpdatingAttendance((prev) => {
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [selectedBatch, batches, selectedMonth, user?.$id, syncCurrentMonthStatsForUsers, handleFetchSingleStudentStats],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Action: bulk save from modal
  // ─────────────────────────────────────────────────────────────────────────
  const handleCloseModal = useCallback(() => {
    setIsModalOpen(false);
    setSelectedDate(null);
  }, []);

  const handleSaveAttendance = useCallback(
    async (statuses) => {
      const mergeSavedAttendance = (docs = [], extraUserIds = []) => {
        const docIds = new Set(docs.map((r) => r.$id));
        const nextAttendance = [
          ...(newAttendanceRef.current || []).filter((att) => !docIds.has(att.$id)),
          ...docs,
        ];
        newAttendanceRef.current = nextAttendance;
        setNewAttendance(nextAttendance);

        const savedUserIds = Array.from(
          new Set([
            ...extraUserIds,
            ...docs.map((r) => r.userId).filter(Boolean),
          ]),
        );
        const savedUserSet = new Set(savedUserIds);
        setPendingRequests((prev) =>
          (prev || []).filter(
            (req) => !(req.date === selectedDate && savedUserSet.has(req.userId)),
          ),
        );
        syncCurrentMonthStatsForUsers(nextAttendance, savedUserIds);
      };

      try {
        const batch = batches.get(selectedBatch);
        const isHoliday = holidays.has(selectedDate);
        const dayType = isHoliday ? "HOLIDAY" : "WORKING";

        const records = Object.entries(statuses).map(([userId, statusVal]) => {
          const payload = attendanceTrackingService.createAttendancePayload({
            userId,
            batchId: selectedBatch,
            tradeId: batch?.tradeId ?? null,
            date: selectedDate,
            status: String(statusVal || "").toLowerCase(),
            verificationStatus: "VERIFIED",
            verifiedBy: user?.$id,
            verifiedAt: new Date().toISOString(),
            rejectionReason: null,
          });
          return {
            ...payload,
            dayType,
            isHoliday,
            source: "MANUAL",
            verificationStatus: "VERIFIED",
            verifiedBy: user?.$id,
            verifiedAt: new Date().toISOString(),
            rejectionReason: null,
          };
        });

        const response = await newAttendanceService.markBatchAttendance(
          selectedBatch,
          selectedDate,
          records,
        );

        const successDocs = response?.success || [];
        mergeSavedAttendance(successDocs, Object.keys(statuses));

        handleCloseModal();
      } catch (error) {
        console.error("Error saving attendance:", error);
        try {
          let reconciledDocs = error?.reconciledDocs;
          if (!Array.isArray(reconciledDocs)) {
            const latest = await newAttendanceService.getBatchAttendanceByDate(
              selectedBatch,
              selectedDate,
            );
            reconciledDocs = latest?.documents || [];
          }
          if (reconciledDocs.length > 0) {
            mergeSavedAttendance(reconciledDocs);
          }
        } catch (reconcileError) {
          console.warn(
            "Failed to reconcile saved attendance after error:",
            reconcileError,
          );
        }
        toast.error(error?.message || "Failed to save attendance");
        throw error;
      }
    },
    [batches, selectedBatch, selectedDate, user?.$id, holidays, syncCurrentMonthStatsForUsers, handleCloseModal],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Action: holiday management
  // FIX: was calling setLoading("holiday", true) — a string, not a valid
  //      dispatch — replaced with updateLoading("holiday", ...).
  // ─────────────────────────────────────────────────────────────────────────
  const handleRemoveHoliday = useCallback(
    async (date) => {
      updateLoading("holiday", true);
      try {
        const holiday = holidays.get(date);
        const hId = holiday?.$id || holiday?.id || null;
        await holidayService.removeHoliday(hId, selectedBatch, date);
        const nextHolidays = new Map(holidays);
        nextHolidays.delete(date);
        setHolidays(nextHolidays);

        const affectedUsers = Array.from(
          new Set((newAttendanceRef.current || []).map((a) => a.userId).filter(Boolean)),
        );
        syncCurrentMonthStatsForUsers(newAttendanceRef.current || [], affectedUsers, nextHolidays);

        toast.success("Holiday removed successfully");
      } catch (error) {
        console.error("Error removing holiday:", error);
        toast.error("Failed to remove holiday");
      } finally {
        updateLoading("holiday", false);
      }
    },
    [holidays, selectedBatch, syncCurrentMonthStatsForUsers, updateLoading],
  );

  const handleAddHoliday = useCallback(
    async (date, holidayText) => {
      updateLoading("holiday", true);
      try {
        const holidayRes = await holidayService.addHoliday({
          date,
          batchId: selectedBatch,
          holidayText,
        });

        // Filter out local attendance records for this date since backend cleared them
        const affectedUsers = Array.from(
          new Set(
            (newAttendanceRef.current || [])
              .filter((att) => att.date === date)
              .map((att) => att.userId)
              .filter(Boolean),
          ),
        );
        const nextAttendance = (newAttendanceRef.current || []).filter(
          (att) => att.date !== date,
        );
        newAttendanceRef.current = nextAttendance;
        setNewAttendance(nextAttendance);
        setPendingRequests((prev) => (prev || []).filter((req) => req.date !== date));

        const nextHolidays = new Map(holidays).set(date, holidayRes);
        setHolidays(nextHolidays);
        syncCurrentMonthStatsForUsers(nextAttendance, affectedUsers, nextHolidays);

        toast.success("Holiday added and attendance cleared successfully");
      } catch (error) {
        console.error("Add Holiday Error:", error);
        toast.error("Error adding holiday");
      } finally {
        updateLoading("holiday", false);
      }
    },
    [selectedBatch, holidays, syncCurrentMonthStatsForUsers, updateLoading],
  );

  const handleClearDayAttendance = useCallback(
    async (date) => {
      if (!selectedBatch || !date) return;
      updateLoading("attendance", true);
      try {
        await newAttendanceService.clearDayAttendance(selectedBatch, date);

        const affectedUsers = Array.from(
          new Set(
            (newAttendanceRef.current || [])
              .filter((att) => att.date === date)
              .map((att) => att.userId)
              .filter(Boolean),
          ),
        );
        const nextAttendance = (newAttendanceRef.current || []).filter(
          (att) => att.date !== date,
        );
        newAttendanceRef.current = nextAttendance;
        setNewAttendance(nextAttendance);
        setPendingRequests((prev) => (prev || []).filter((req) => req.date !== date));
        syncCurrentMonthStatsForUsers(nextAttendance, affectedUsers);

        toast.success(`Attendance cleared successfully for ${date}`);
      } catch (error) {
        console.error("Error clearing day attendance:", error);
        toast.error("Failed to clear attendance records");
      } finally {
        updateLoading("attendance", false);
      }
    },
    [selectedBatch, syncCurrentMonthStatsForUsers, updateLoading],
  );

  const handleDeleteAttendanceDoc = useCallback(
    async (doc) => {
      if (!doc?.$id) return;
      const key = `${doc.userId}-${doc.date}`;
      setUpdatingAttendance((prev) => new Map(prev).set(key, true));
      try {
        await newAttendanceService.deleteAttendance(doc.$id);
        await applyAttendanceMutationResult({
          deletedIds: [doc.$id],
          verifiedMeta: [{ userId: doc.userId, date: doc.date }],
        });
        toast.success(`Removed attendance record for ${doc.date}`);
      } catch (error) {
        console.error("Error removing attendance record:", error);
        toast.error("Failed to remove attendance record");
      } finally {
        setUpdatingAttendance((prev) => {
          const next = new Map(prev);
          next.delete(key);
          return next;
        });
      }
    },
    [applyAttendanceMutationResult],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Modal helpers
  // ─────────────────────────────────────────────────────────────────────────
  const handleOpenModal         = useCallback((date)    => { setSelectedDate(date);    setIsModalOpen(true);  }, []);
  const handleOpenStudentModal  = useCallback((student, date = null) => {
    if (student?.userId) {
      setActiveStudentId(student.userId);
    }
    setSelectedStudent(student);
    setSelectedStudentDate(date || null);
  }, []);
  const handleCloseStudentModal = useCallback(() => {
    setSelectedStudent(null);
    setSelectedStudentDate(null);
  }, []);
  const handleToggleSelectStudent = useCallback((userId) => {
    setActiveStudentId((prev) => (prev === userId ? null : userId));
  }, []);
  const handleClearSelectedStudent = useCallback(() => {
    setActiveStudentId(null);
  }, []);
  const handleOpenVerifyModal = useCallback(() => {
    setIsVerifyModalOpen(true);
  }, []);
  const handleToggleLowAttendance = useCallback(() => {
    setLowAttendanceOnly((prev) => !prev);
  }, []);
  const lowAttendanceCount = useMemo(() => {
    if (!students?.length) return 0;
    const yearMonthStr = format(selectedMonth, "yyyy-MM");
    let count = 0;
    students.forEach((stu) => {
      if (!stu || stu.isTeacher) return;
      const preStat = currentMonthlyStatsMap?.get(stu.userId);
      const stat =
        preStat && preStat.workingDays !== undefined
          ? preStat
          : computeUserMonthStats({
              records: newAttendance,
              userId: stu.userId,
              batchId: selectedBatch,
              yearMonth: yearMonthStr,
              holidaysMap: holidays,
              enrollmentDate: stu.enrollmentDate,
            });
      if ((stat.workingDays || 0) > 0 && Number(stat.attendancePercentage) < 80) {
        count += 1;
      }
    });
    return count;
  }, [students, currentMonthlyStatsMap, newAttendance, selectedBatch, selectedMonth, holidays]);
  const batchesArray = useMemo(() => [...batches.values()], [batches]);
  const selectedStudentName = useMemo(() => {
    if (!activeStudentId || !students?.length) return null;
    const match = students.find((s) => s.userId === activeStudentId);
    return match?.userName || match?.name || null;
  }, [activeStudentId, students]);

  // ─────────────────────────────────────────────────────────────────────────
  // Month navigation
  // ─────────────────────────────────────────────────────────────────────────
  const maxMonth = useMemo(() => {
    const today = toMonthStart(new Date());
    return batchEndDate || today;
  }, [batchEndDate]);

  const updateMonthParam = useCallback(
    (nextMonth, { replace = false } = {}) => {
      const monthStr = format(toMonthStart(nextMonth), "yyyy-MM");
      if (searchParams.get("month") === monthStr) return;
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set("month", monthStr);
          return next;
        },
        { replace },
      );
    },
    [searchParams, setSearchParams],
  );

  const handlePrevMonth = useCallback(() => {
    const next = toMonthStart(subMonths(selectedMonth, 1));
    if (batchStartDate && next < batchStartDate) return;
    updateMonthParam(next);
  }, [selectedMonth, batchStartDate, updateMonthParam]);

  const handleNextMonth = useCallback(() => {
    const next = toMonthStart(addMonths(selectedMonth, 1));
    if (next > maxMonth) return;
    updateMonthParam(next);
  }, [selectedMonth, maxMonth, updateMonthParam]);

  const handleMonthChange = useCallback(
    (event) => {
      const next = parseMonthParam(event?.target?.value);
      if (!next) return;
      if (batchStartDate && next < batchStartDate) return;
      if (next > maxMonth) return;
      updateMonthParam(next);
    },
    [batchStartDate, maxMonth, updateMonthParam],
  );

  // ─────────────────────────────────────────────────────────────────────────
  // Effects
  // ─────────────────────────────────────────────────────────────────────────

  // 1. Hydrate batches once Redux activeBatch initializes (avoids duplicate listBatches call)
  useEffect(() => {
    if (profile?.userId && isActiveBatchInitialized) {
      fetchBatches();
    }
  }, [profile?.userId, isActiveBatchInitialized, fetchBatches]);

  // 2. Clean up invalid ?month= param or clamp selected month to batch bounds
  useEffect(() => {
    if (monthParam !== null && !parseMonthParam(monthParam)) {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("month");
          return next;
        },
        { replace: true },
      );
    }
  }, [monthParam, setSearchParams]);

  useEffect(() => {
    if (!batchStartDate) return;
    if (batchStartDate > maxMonth) {
      if (selectedMonth.getTime() !== batchStartDate.getTime()) {
        updateMonthParam(batchStartDate, { replace: true });
      }
      return;
    }
    if (selectedMonth < batchStartDate) {
      updateMonthParam(batchStartDate, { replace: true });
    } else if (selectedMonth > maxMonth) {
      updateMonthParam(maxMonth, { replace: true });
    }
  }, [batchStartDate, maxMonth, selectedMonth, updateMonthParam]);

  // 3. Fetch students + holidays when batch selection changes
  useEffect(() => {
    if (!selectedBatch) return;
    setActiveStudentId(null);
    setLowAttendanceOnly(false);
    fetchStudentsAndHolidays();
    return () => abortControllerRef.current?.abort();
  }, [selectedBatch, fetchStudentsAndHolidays]);

  // 4. Fetch attendance + stats when students or month changes
  // FIX: use AbortSignal pattern instead of isMounted object.
  useEffect(() => {
    if (!students?.length) return;
    const controller = new AbortController();
    fetchAttendanceAndStats(controller.signal);
    return () => controller.abort();
  }, [students, selectedMonth, fetchAttendanceAndStats]);

  // ─────────────────────────────────────────────────────────────────────────
  // Render guards
  // ─────────────────────────────────────────────────────────────────────────
  if (loading.initial) return <LoadingSpinner />;

  if (batches.size === 0) {
    const isTeacher =
      user?.labels?.includes("Teacher") || user?.labels?.includes("admin");
    return (
      <div className="flex h-[calc(100dvh-3rem)] min-h-0 items-center justify-center overflow-hidden bg-slate-50 p-4 dark:bg-slate-950 md:p-6">
        <NoBatchTeacherView isTeacher={isTeacher} />
      </div>
    );
  }

  // ─────────────────────────────────────────────────────────────────────────
  // Render
  // ─────────────────────────────────────────────────────────────────────────
  return (
      <div className="flex h-[calc(100dvh-3rem)] min-h-0 min-w-0 flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="mx-auto flex h-full min-h-0 min-w-0 w-full max-w-full flex-col">
        <AttendanceHeader
          selectedBatch={selectedBatch}
          setSelectedBatch={setSelectedBatch}
          batches={batchesArray}
          selectedMonth={selectedMonth}
          handlePrevMonth={handlePrevMonth}
          handleNextMonth={handleNextMonth}
          handleMonthChange={handleMonthChange}
          loading={loading}
          batchStartDate={batchStartDate}
          batchEndDate={batchEndDate}
          onVerifyStats={handleManualVerifyStats}
          isVerifyingStats={isVerifyingStats}
          columnVisibility={columnVisibility}
          setColumnVisibility={setColumnVisibility}
          compactView={compactView}
          setCompactView={setCompactView}
          pendingCount={pendingRequests?.length || 0}
          onOpenVerifyModal={handleOpenVerifyModal}
          selectedStudentName={selectedStudentName}
          onClearSelectedStudent={handleClearSelectedStudent}
          lowAttendanceOnly={lowAttendanceOnly}
          onToggleLowAttendance={handleToggleLowAttendance}
          lowAttendanceCount={lowAttendanceCount}
        />


        {/* Monthly Stats Discrepancy Banner */}
        {discrepancyData.hasDiscrepancies && (
          <div className="mx-4 mt-3 flex shrink-0 items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-3 shadow-xs animate-in fade-in dark:border-amber-700/60 dark:bg-amber-950/40">
            <div className="flex items-center gap-2.5 text-xs font-bold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                Found {discrepancyData.mismatches.length} student monthly stats discrepancy record(s) for this month.
              </span>
            </div>
            <button
              onClick={() => setIsFixModalOpen(true)}
              className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center gap-1.5 shrink-0"
            >
              Review & Fix Stats
            </button>
          </div>
        )}

        {/* Duplicate / Holiday Attendance Flag Banner */}
        {attendanceFlagData.hasFlags && (
          <div className="mx-3 sm:mx-4 mt-2 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-300 bg-rose-50/90 px-3 py-2 shadow-xs dark:border-rose-800/80 dark:bg-rose-950/40">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-900 dark:text-rose-200 flex-wrap">
              <Flag className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
              <span>
                Flagged Entries in {format(selectedMonth, "MMM yyyy")}:
              </span>
              {attendanceFlagData.totalDuplicates > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-rose-200/80 text-rose-950 border border-rose-300 dark:bg-rose-900 dark:text-rose-100 dark:border-rose-700">
                  {attendanceFlagData.totalDuplicates} Duplicate {attendanceFlagData.totalDuplicates === 1 ? "Entry" : "Entries"}
                </span>
              )}
              {attendanceFlagData.totalHolidayEntries > 0 && (
                <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-amber-200/80 text-amber-950 border border-amber-300 dark:bg-amber-900 dark:text-amber-100 dark:border-amber-700">
                  {attendanceFlagData.totalHolidayEntries} Holiday {attendanceFlagData.totalHolidayEntries === 1 ? "Entry" : "Entries"}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {attendanceFlagData.flaggedStudents.slice(0, 6).map((item) => {
                const labelParts = [];
                if (item.duplicateCount > 0) labelParts.push(`${item.duplicateCount} dup`);
                if (item.holidayCount > 0) labelParts.push(`${item.holidayCount} hol`);
                return (
                  <button
                    key={item.userId}
                    type="button"
                    onClick={() => handleOpenStudentModal(item.student, item.firstFlagDate)}
                    className="px-2 py-1 rounded-lg bg-white hover:bg-rose-100 text-rose-900 border border-rose-300 dark:bg-slate-900 dark:hover:bg-rose-950 dark:text-rose-200 dark:border-rose-800 text-[11px] font-bold transition cursor-pointer flex items-center gap-1 shadow-2xs"
                    title={`Open ${item.student?.userName || "student"} on flagged date ${item.firstFlagDate}`}
                  >
                    <Flag className="w-3 h-3 text-rose-600 dark:text-rose-400" />
                    <span className="truncate max-w-[130px]">
                      {item.student?.userName || "Student"}
                    </span>
                    <span className="text-[10px] font-mono opacity-80">
                      ({labelParts.join(", ")})
                    </span>
                  </button>
                );
              })}
              {attendanceFlagData.flaggedStudents.length > 6 && (
                <span className="text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                  +{attendanceFlagData.flaggedStudents.length - 6} more
                </span>
              )}
              {activeStudentId && (
                <button
                  type="button"
                  onClick={() => setActiveStudentId(null)}
                  className="ml-1 px-2 py-1 rounded-lg bg-slate-800 text-white text-[10px] font-bold hover:bg-slate-700 cursor-pointer flex items-center gap-1"
                  title="Clear selected row highlight"
                >
                  <X className="w-3 h-3" /> Clear Row
                </button>
              )}
            </div>
          </div>
        )}

        <AttendanceTable
          students={students}
          selectedMonth={selectedMonth}
          holidays={holidays}
          attendanceMap={newAttendanceMap}
          rawAttendanceMap={rawAttendanceMap}
          attendanceFlagData={attendanceFlagData}
          selectedStudentId={activeStudentId}
          onToggleSelectStudent={handleToggleSelectStudent}
          currentMonthlyStatsMap={currentMonthlyStatsMap}
          calculatePreviousMonthsData={studentStatsMap}
          formatDate={format}
          getDaysInMonth={getDaysInMonth}
          onMarkAttendance={handleOpenModal}
          onAttendanceStatusChange={onAttendanceStatusChange}
          updatingAttendance={updatingAttendance}
          isStudentUpdating={isStudentUpdating}
          loading={loading}
          selectedBatch={selectedBatch}
          batchStartDate={rawBatchStartDate}
          batchEndDate={rawBatchEndDate}
          onOpenStudentAttendanceModal={handleOpenStudentModal}
          onOpenStudentProfile={handleOpenStudentProfile}
          lowAttendanceOnly={lowAttendanceOnly}
          columnVisibility={columnVisibility}
          setColumnVisibility={setColumnVisibility}
          compactView={compactView}
          setCompactView={setCompactView}
          handleClearDayAttendance={handleClearDayAttendance}
        />

        <StudentMonthlyAttendanceModal
          isOpen={!!selectedStudent}
          onClose={handleCloseStudentModal}
          student={selectedStudent}
          initialDate={selectedStudentDate}
          selectedMonth={selectedMonth}
          attendanceMap={
            newAttendanceMap.get(selectedStudent?.userId) || new Map()
          }
          holidays={holidays}
          onAttendanceStatusChange={onAttendanceStatusChange}
          onDeleteAttendanceDoc={handleDeleteAttendanceDoc}
          updatingAttendance={updatingAttendance}
          studentStats={studentStatsMap.get(selectedStudent?.userId)}
          onFetchStats={handleFetchSingleStudentStats}
          loadingStats={loading.stats}
          batchStartDate={rawBatchStartDate}
          batchEndDate={rawBatchEndDate}
          existingAttendance={newAttendance}
          selectedBatch={selectedBatch}
          teacherId={user?.$id}
          onRefreshData={async (verifyResult = null) => {
            if (Array.isArray(verifyResult?.records)) {
              await applyAttendanceMutationResult({ updatedDocs: verifyResult.records });
              return;
            }
            fetchCacheRef.current.attendance = null;
            fetchCacheRef.current.stats = null;
            if (abortControllerRef.current) {
              await fetchAttendanceAndStats(abortControllerRef.current.signal);
            }
            fetchPendingRequests();
          }}
        />

        <DailyBatchAttendanceModal
          isOpen={isModalOpen}
          onClose={handleCloseModal}
          students={students}
          date={selectedDate}
          batchId={selectedBatch}
          onSave={handleSaveAttendance}
          existingAttendance={newAttendance}
          holidays={holidays}
          handleAddHoliday={handleAddHoliday}
          handleRemoveHoliday={handleRemoveHoliday}
          handleClearDayAttendance={handleClearDayAttendance}
        />

        <StudentManagementModal
          viewProfileUserId={viewProfileUserId}
          setViewProfileUserId={setViewProfileUserId}
          activeProfileTab={profileTab}
          setActiveProfileTab={setProfileTab}
          selectedStudent={selectedProfileStudent}
          effectiveBatchId={selectedBatch}
        />

        <StatsDiscrepancyModal
          isOpen={isFixModalOpen}
          onClose={() => setIsFixModalOpen(false)}
          batchId={selectedBatch}
          yearMonth={`${selectedMonth.getFullYear()}-${String(selectedMonth.getMonth() + 1).padStart(2, "0")}`}
          mismatches={discrepancyData.mismatches}
          onFixed={async () => {
            setDiscrepancyData({ hasDiscrepancies: false, mismatches: [] });
            fetchCacheRef.current.stats = null;
            if (abortControllerRef.current) {
              await fetchAttendanceAndStats(abortControllerRef.current.signal);
            }
          }}
        />

        <VerifyAttendanceModal
          isOpen={isVerifyModalOpen}
          onClose={() => setIsVerifyModalOpen(false)}
          batchId={selectedBatch}
          teacherId={user?.$id}
          pendingRequests={pendingRequests}
          students={students}
          holidays={holidays}
          currentMonth={selectedMonth}
          onSuccess={async (verifyResult = null) => {
            if (Array.isArray(verifyResult?.records)) {
              await applyAttendanceMutationResult({ updatedDocs: verifyResult.records });
              return;
            }
            fetchCacheRef.current.attendance = null;
            fetchCacheRef.current.stats = null;
            if (abortControllerRef.current) {
              await fetchAttendanceAndStats(abortControllerRef.current.signal);
            }
            const p = await newAttendanceService.getPendingAttendanceRequests(selectedBatch);
            setPendingRequests(p || []);
          }}
        />


      </div>
    </div>
  );
};

export default AttendanceRegister;
