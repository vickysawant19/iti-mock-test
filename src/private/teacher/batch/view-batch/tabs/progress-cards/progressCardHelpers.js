import { endOfMonth, format, parse, startOfMonth, startOfWeek } from "date-fns";
import { normalizeIsoDateKey, parseLocalIsoDate } from "../leave-records/leaveRecordHelpers.js";

const IGNORED_PRACTICAL_VALUES = new Set([
  "-",
  "--",
  "nil",
  "na",
  "n/a",
  "none",
  "holiday",
  "sunday",
  "absent",
]);

export const DEFAULT_MONTH_LABELS = [
  "AUGUST",
  "SEPTEMBER",
  "OCTOBER",
  "NOVEMBER",
  "DECEMBER",
  "JANUARY",
  "FEBRUARY",
  "MARCH",
  "APRIL",
  "MAY",
  "JUNE",
  "JULY",
];

export const WRITING_GRADES = [
  { range: "70% and above", grade: "E" },
  { range: "60 to 69%", grade: "G" },
  { range: "50 to 59%", grade: "F" },
  { range: "49 to and below", grade: "P" },
];

export const PRACTICAL_GRADES = [
  { range: "80% and above", grade: "A" },
  { range: "70 to 79%", grade: "B" },
  { range: "60 to 69%", grade: "C" },
  { range: "59 to and below", grade: "D" },
];

const STORAGE_PREFIX = "iti_progress_card_v2";

export function getProgressStorageKey(batchId, userId) {
  if (!batchId || !userId) return null;
  return `${STORAGE_PREFIX}_${batchId}_${userId}`;
}

export function loadStoredProgressCard(batchId, userId) {
  const key = getProgressStorageKey(batchId, userId);
  if (!key || typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveStoredProgressCard(batchId, userId, payload) {
  const key = getProgressStorageKey(batchId, userId);
  if (!key || typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch (err) {
    console.warn("Could not save progress card to localStorage:", err);
  }
}

export function formatShortSlashDate(rawDate, blankFallback = "    /    /20") {
  const parsed = parseLocalIsoDate(rawDate);
  if (!parsed) return blankFallback;
  return format(parsed, "dd/MM/yyyy");
}

function toNumberOrNull(val) {
  if (val === "" || val === null || val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

export function computeRowTotal(values = []) {
  let sum = 0;
  let hasAny = false;
  values.forEach((v) => {
    const n = toNumberOrNull(v);
    if (n !== null) {
      sum += n;
      hasAny = true;
    }
  });
  return hasAny ? sum : "";
}

function cleanPracticalText(raw) {
  const text = String(raw || "").trim();
  if (!text) return "";
  if (IGNORED_PRACTICAL_VALUES.has(text.toLowerCase())) return "";
  return text;
}

function normalizePracticalNumbers(raw) {
  if (!raw) return [];
  const rawList = Array.isArray(raw) ? raw : String(raw).split(/[,;]+/);
  const seen = new Set();
  const normalized = [];

  rawList.forEach((item) => {
    const clean = String(item || "").trim();
    if (!clean || IGNORED_PRACTICAL_VALUES.has(clean.toLowerCase())) return;
    let formatted = clean;
    if (/^\d+$/.test(clean)) {
      formatted = `P${clean}`;
    } else {
      const pMatch = clean.match(/^p\s*[-.:]?\s*(\d+)$/i);
      if (pMatch) {
        formatted = `P${pMatch[1]}`;
      }
    }
    if (!seen.has(formatted)) {
      seen.add(formatted);
      normalized.push(formatted);
    }
  });

  return normalized.sort((a, b) => {
    const na = a.match(/^P(\d+)$/i);
    const nb = b.match(/^P(\d+)$/i);
    if (na && nb) return Number(na[1]) - Number(nb[1]);
    if (na) return -1;
    if (nb) return 1;
    return a.localeCompare(b);
  });
}

function formatBucketExercises(bucket) {
  const parts = [];
  bucket.groups.forEach((worksSet, numsKey) => {
    const works = Array.from(worksSet);
    if (numsKey && works.length > 0) {
      parts.push(`${numsKey}: ${works.join(", ")}`);
    } else if (numsKey) {
      parts.push(numsKey);
    } else if (works.length > 0) {
      parts.push(works.join("; "));
    }
  });
  return parts.join("; ").trim();
}

/**
 * Group Daily Diary entries into sequential weekly practical rows (Week 1, Week 2, ...)
 * and pad up to `minRows`.
 */
export function buildWeeklyJobRows({
  diaryEntries = [],
  savedWeeklyRows = [],
  weeklyCustomized = false,
  sessionStartDate = null,
  sessionEndDate = null,
  minRows = 52,
}) {
  const hasSaved = Array.isArray(savedWeeklyRows) && savedWeeklyRows.length > 0;
  let rows = [];

  if (weeklyCustomized && hasSaved) {
    rows = savedWeeklyRows.map((r) => ({
      monthYear: r?.monthYear || "",
      weekNo: r?.weekNo || "",
      jobExercise: r?.jobExercise || "",
      grade: r?.grade || "",
      remark: r?.remark || "",
    }));
  } else if (Array.isArray(diaryEntries) && diaryEntries.length > 0) {
    const startKey = normalizeIsoDateKey(sessionStartDate) || null;
    const endKey = normalizeIsoDateKey(sessionEndDate) || null;

    const scoped = diaryEntries
      .map((entry) => {
        const dKey = normalizeIsoDateKey(entry?.date);
        const d = parseLocalIsoDate(dKey || entry?.date);
        const nums = normalizePracticalNumbers(entry?.practicalNumbers);
        const work = cleanPracticalText(entry?.practicalWork || entry?.practical);
        return { entry, dKey, d, nums, work };
      })
      .filter(({ dKey, d, nums, work }) => {
        if (!d || !dKey) return false;
        if (startKey && dKey < startKey) return false;
        if (endKey && dKey > endKey) return false;
        return nums.length > 0 || Boolean(work);
      })
      .sort((a, b) => a.dKey.localeCompare(b.dKey));

    const weekBuckets = new Map();
    scoped.forEach(({ d, nums, work }) => {
      const weekStart = startOfWeek(d, { weekStartsOn: 0 });
      const bucketKey = format(weekStart, "yyyy-MM-dd");

      if (!weekBuckets.has(bucketKey)) {
        weekBuckets.set(bucketKey, {
          monthYear: format(d, "MMM yyyy").toUpperCase(),
          groups: new Map(),
        });
      }
      const bucket = weekBuckets.get(bucketKey);
      const numsKey = nums.join(", ");
      if (!bucket.groups.has(numsKey)) {
        bucket.groups.set(numsKey, new Set());
      }
      if (work) {
        bucket.groups.get(numsKey).add(work);
      }
    });

    const savedByWeek = new Map();
    if (hasSaved) {
      savedWeeklyRows.forEach((r, idx) => {
        if (!r) return;
        const wkKey = `${String(r.monthYear || "").trim()}|${String(r.weekNo || "").trim()}`;
        savedByWeek.set(wkKey, r);
        savedByWeek.set(`idx:${idx}`, r);
      });
    }

    rows = Array.from(weekBuckets.values()).map((bucket, idx) => {
      const weekNo = `Week ${idx + 1}`;
      const matchedSaved =
        savedByWeek.get(`${bucket.monthYear}|${weekNo}`) ||
        savedByWeek.get(`idx:${idx}`) ||
        {};
      return {
        monthYear: bucket.monthYear,
        weekNo,
        jobExercise: formatBucketExercises(bucket),
        grade: matchedSaved.grade || "",
        remark: matchedSaved.remark || "",
      };
    });
  } else if (hasSaved) {
    rows = savedWeeklyRows.map((r) => ({
      monthYear: r?.monthYear || "",
      weekNo: r?.weekNo || "",
      jobExercise: r?.jobExercise || "",
      grade: r?.grade || "",
      remark: r?.remark || "",
    }));
  }

  const padded = [...rows];
  while (padded.length < minRows) {
    padded.push({
      monthYear: "",
      weekNo: "",
      jobExercise: "",
      grade: "",
      remark: "",
    });
  }
  return padded;
}

/**
 * Build the 12 Monthly Test rows (SR 1..12) matching DVET Progress Card Back Page.
 */
export function buildMonthlyTestRows({
  sessionMonths = [],
  savedMonthlyTests = [],
  legacyMarks = {},
}) {
  const count = Math.max(12, sessionMonths.length || 0);
  const rows = [];

  for (let i = 0; i < count; i++) {
    const fullMonthKey = sessionMonths[i] || "";
    const parsedMonth = fullMonthKey ? new Date(fullMonthKey) : null;
    const shortMonthKey =
      parsedMonth && !Number.isNaN(parsedMonth.getTime())
        ? format(parsedMonth, "MMM yyyy")
        : "";
    const monthLabel =
      parsedMonth && !Number.isNaN(parsedMonth.getTime())
        ? format(parsedMonth, "MMMM").toUpperCase()
        : DEFAULT_MONTH_LABELS[i] || `MONTH ${i + 1}`;

    const saved =
      savedMonthlyTests.find(
        (item) =>
          (fullMonthKey && item?.monthKey === fullMonthKey) ||
          item?.srNo === i + 1
      ) || {};
    const legacy = legacyMarks[fullMonthKey] || legacyMarks[shortMonthKey] || {};

    const pr = saved.pr ?? legacy.practical ?? "";
    const tt = saved.tt ?? legacy.theory ?? "";
    const es = saved.es ?? "";
    const wcal = saved.wcal ?? "";
    const engDrg = saved.engDrg ?? "";
    const total = computeRowTotal([pr, tt, es, wcal, engDrg]);

    rows.push({
      srNo: i + 1,
      monthKey: fullMonthKey || monthLabel,
      monthLabel,
      shortMonthKey,
      pr,
      tt,
      es,
      wcal,
      engDrg,
      total,
      remark: saved.remark ?? legacy.remarks ?? "",
    });
  }

  return rows;
}

function parseSessionMonthDate(rawMonth) {
  if (!rawMonth) return null;
  const trimmed = String(rawMonth).trim();
  const parsedFull = parse(trimmed, "MMMM yyyy", new Date());
  if (!Number.isNaN(parsedFull.getTime())) return startOfMonth(parsedFull);
  const parsedShort = parse(trimmed, "MMM yyyy", new Date());
  if (!Number.isNaN(parsedShort.getTime())) return startOfMonth(parsedShort);
  const fallback = new Date(trimmed);
  return Number.isNaN(fallback.getTime()) ? null : startOfMonth(fallback);
}

function formatQuarterDateRange(qMonths, qIdx, parsedSessionStart, parsedSessionEnd) {
  if (!Array.isArray(qMonths) || qMonths.length === 0) return "";
  const firstMonthDate = parseSessionMonthDate(qMonths[0]);
  const lastMonthDate = parseSessionMonthDate(qMonths[qMonths.length - 1]);
  if (!firstMonthDate || !lastMonthDate) return "";

  let qStart = startOfMonth(firstMonthDate);
  let qEnd = endOfMonth(lastMonthDate);

  if (qIdx === 0 && parsedSessionStart && parsedSessionStart <= qEnd) {
    qStart = parsedSessionStart;
  }
  if (
    qIdx === 3 &&
    parsedSessionEnd &&
    parsedSessionEnd >= qStart &&
    parsedSessionEnd < qEnd
  ) {
    qEnd = parsedSessionEnd;
  }

  return `(${format(qStart, "dd MMM yy")} - ${format(qEnd, "dd MMM yy")})`;
}

/**
 * Build the 4 Quarterly Assessment & Sessional Marks rows (Q1..Q4) using real
 * Attendance Register monthly counts (`attendanceMap`) + instructor sessional marks.
 */
export function buildQuarterlyAssessmentRows({
  sessionMonths = [],
  attendanceMap = {},
  savedQuarterly = [],
  sessionStartDate = null,
  sessionEndDate = null,
}) {
  const parsedSessionStart = parseLocalIsoDate(sessionStartDate);
  const parsedSessionEnd = parseLocalIsoDate(sessionEndDate);

  const quarters = [0, 1, 2, 3].map((qIdx) => {
    const qMonths = sessionMonths.slice(qIdx * 3, qIdx * 3 + 3);
    let possibleDays = 0;
    let presentDays = 0;

    qMonths.forEach((fullMonthKey) => {
      const parsed = parseSessionMonthDate(fullMonthKey);
      const shortKey = parsed ? format(parsed, "MMM yyyy") : fullMonthKey;
      const mStats = attendanceMap[shortKey] || attendanceMap[fullMonthKey];
      if (mStats) {
        possibleDays += Number(mStats.possibleDays) || 0;
        presentDays += Number(mStats.presentDays) || 0;
      }
    });

    const pct =
      possibleDays > 0
        ? `${Math.min(100, (presentDays / possibleDays) * 100).toFixed(1)}%`
        : "";

    const saved = savedQuarterly[qIdx] || {};
    const prt = saved.prt ?? "";
    const tt = saved.tt ?? "";
    const wcal = saved.wcal ?? "";
    const engDrg = saved.engDrg ?? "";
    const total = computeRowTotal([prt, tt, wcal, engDrg]);

    return {
      quarter: `Q ${qIdx + 1}`,
      quarterIndex: qIdx,
      quarterPeriod: formatQuarterDateRange(
        qMonths,
        qIdx,
        parsedSessionStart,
        parsedSessionEnd
      ),
      possibleDays: possibleDays > 0 ? possibleDays : saved.possibleDays ?? "",
      presentDays: possibleDays > 0 ? presentDays : saved.presentDays ?? "",
      percentage: pct || saved.percentage || "",
      lossOfTrainee: saved.lossOfTrainee ?? "",
      extraHours: saved.extraHours ?? "",
      progressLoss: saved.progressLoss ?? "",
      prt,
      tt,
      wcal,
      engDrg,
      total,
      remark: saved.remark ?? "",
    };
  });

  return quarters;
}
