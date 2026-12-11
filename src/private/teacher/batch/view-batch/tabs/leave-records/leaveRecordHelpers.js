import { format } from "date-fns";

/**
 * Parse a "YYYY-MM-DD" (or ISO) string into a local midnight Date without
 * UTC timezone day-shift bugs.
 */
export function parseLocalIsoDate(rawDate) {
  if (!rawDate) return null;
  if (rawDate instanceof Date) {
    return Number.isNaN(rawDate.getTime())
      ? null
      : new Date(rawDate.getFullYear(), rawDate.getMonth(), rawDate.getDate());
  }
  const match = String(rawDate).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const parsed = new Date(year, month - 1, day);
    if (
      parsed.getFullYear() === year &&
      parsed.getMonth() === month - 1 &&
      parsed.getDate() === day
    ) {
      return parsed;
    }
    return null;
  }
  const fallback = new Date(rawDate);
  return Number.isNaN(fallback.getTime()) ? null : fallback;
}

export function normalizeIsoDateKey(rawDate) {
  const d = parseLocalIsoDate(rawDate);
  return d ? format(d, "yyyy-MM-dd") : "";
}

/**
 * Normalize an enrollment date string (ignoring placeholders like "N/A").
 */
export function normalizeEnrollmentDate(rawEnroll) {
  if (!rawEnroll || rawEnroll === "N/A") return null;
  return normalizeIsoDateKey(rawEnroll) || null;
}

/**
 * Deduplicate raw attendance rows per YYYY-MM-DD date, preferring verified/non-pending
 * and most recently updated entries so duplicate records never inflate leave dates.
 */
export function dedupeAttendanceRecordsByDate(records = []) {
  const byDate = new Map();

  const scoreRecord = (rec) => {
    const vStatus = String(rec?.verificationStatus || "VERIFIED").toUpperCase();
    const statusScore =
      vStatus === "VERIFIED" ? 2 : vStatus === "PENDING" ? 1 : 0;
    const rev = Number(rec?.revision) || 0;
    const ts = Date.parse(
      rec?.markedAt || rec?.$updatedAt || rec?.$createdAt || ""
    ) || 0;
    return { statusScore, rev, ts };
  };

  (records || []).forEach((rec) => {
    if (!rec || !rec.date) return;
    const dateKey = normalizeIsoDateKey(rec.date);
    if (!dateKey) return;

    const existing = byDate.get(dateKey);
    if (!existing) {
      byDate.set(dateKey, { ...rec, _dateKey: dateKey });
      return;
    }

    const prevScore = scoreRecord(existing);
    const nextScore = scoreRecord(rec);
    if (
      nextScore.statusScore > prevScore.statusScore ||
      (nextScore.statusScore === prevScore.statusScore &&
        (nextScore.rev > prevScore.rev ||
          (nextScore.rev === prevScore.rev && nextScore.ts >= prevScore.ts)))
    ) {
      byDate.set(dateKey, { ...rec, _dateKey: dateKey });
    }
  });

  return Array.from(byDate.values()).sort((a, b) =>
    a._dateKey.localeCompare(b._dateKey)
  );
}

/**
 * Classify a single attendance record identically to AttendanceRegister & statsHelper:
 *   Returns "PRESENT" | "CASUAL" | "SICK" | "SPECIAL" | "ON_DUTY" | "ABSENT" | "HALF_DAY" | "LATE" | null
 */
export function classifyLeaveOrAttendanceStatus(rec) {
  if (!rec) return null;

  const lt = String(rec.leaveType || "").trim().toUpperCase();
  const s = String(rec.status || rec.attendanceStatus || "").trim().toLowerCase();
  const attStatus = String(rec.attendanceStatus || "").trim().toUpperCase();

  if (s === "sick" || s === "sl" || lt === "SICK") return "SICK";
  if (s === "special" || s === "spl" || lt === "SPECIAL") return "SPECIAL";
  if (s === "on_duty" || s === "od" || lt === "ON_DUTY") return "ON_DUTY";
  if (
    s === "casual" ||
    s === "cl" ||
    lt === "CASUAL" ||
    s === "leave" ||
    attStatus === "LEAVE"
  ) {
    return "CASUAL";
  }
  if (s === "present" || s === "p" || attStatus === "PRESENT") return "PRESENT";
  if (s === "half_day" || s === "hd" || attStatus === "HALF_DAY") return "HALF_DAY";
  if (s === "late" || s === "l" || attStatus === "LATE") return "LATE";
  if (s === "absent" || s === "a" || attStatus === "ABSENT") return "ABSENT";

  return null;
}

/**
 * Compute monthly stats + CL date list + SL spell list matching the Attendance Register.
 */
export function buildStudentLeaveSummary({
  attendanceRecords = [],
  holidays = [],
  enrollmentDate = null,
  isTeacher = false,
}) {
  const holidaySet = new Set();
  if (holidays instanceof Set || holidays instanceof Map) {
    holidays.forEach((val, key) => {
      const k = typeof key === "string" && /^\d{4}-\d{2}-\d{2}/.test(key)
        ? key.slice(0, 10)
        : normalizeIsoDateKey(val?.date || val);
      if (k) holidaySet.add(k);
    });
  } else if (Array.isArray(holidays)) {
    holidays.forEach((h) => {
      const k = normalizeIsoDateKey(typeof h === "string" ? h : h?.date);
      if (k) holidaySet.add(k);
    });
  }

  const enrollStr = !isTeacher ? normalizeEnrollmentDate(enrollmentDate) : null;
  const deduped = dedupeAttendanceRecordsByDate(attendanceRecords);

  const attendanceMap = {};
  const rawCL = [];
  const rawSL = [];

  deduped.forEach((rec) => {
    const dateKey = rec._dateKey;
    if (!dateKey) return;
    if (enrollStr && dateKey < enrollStr) return;

    const vStatus = String(rec.verificationStatus || "VERIFIED").toUpperCase();
    if (vStatus === "PENDING" || vStatus === "REJECTED") return;

    const dayType = String(
      rec.dayType || (rec.isHoliday ? "HOLIDAY" : "WORKING")
    ).toUpperCase();
    if (dayType !== "WORKING") return;
    if (!isTeacher && holidaySet.has(dateKey)) return;

    const dateObj = parseLocalIsoDate(dateKey);
    if (!dateObj) return;

    const monthKey = format(dateObj, "MMM yyyy");
    if (!attendanceMap[monthKey]) {
      attendanceMap[monthKey] = {
        possibleDays: 0,
        presentDays: 0,
        sickLeave: 0,
        casualLeave: 0,
        specialLeave: 0,
        onDutyLeave: 0,
      };
    }

    const category = classifyLeaveOrAttendanceStatus(rec);
    if (!category) return;

    attendanceMap[monthKey].possibleDays += 1;

    if (category === "PRESENT") {
      attendanceMap[monthKey].presentDays += 1;
    } else if (category === "CASUAL") {
      attendanceMap[monthKey].presentDays += 1;
      attendanceMap[monthKey].casualLeave += 1;
      rawCL.push({
        dateObj,
        isoDate: dateKey,
        monthKey,
        date: format(dateObj, "dd/MM/yy"),
        reason: (rec.remarks && String(rec.remarks).trim()) || "Casual Leave",
      });
    } else if (category === "SICK") {
      attendanceMap[monthKey].presentDays += 1;
      attendanceMap[monthKey].sickLeave += 1;
      rawSL.push({
        dateObj,
        isoDate: dateKey,
        monthKey,
        reason: (rec.remarks && String(rec.remarks).trim()) || "",
      });
    } else if (category === "SPECIAL") {
      attendanceMap[monthKey].presentDays += 1;
      attendanceMap[monthKey].specialLeave += 1;
    } else if (category === "ON_DUTY") {
      attendanceMap[monthKey].presentDays += 1;
      attendanceMap[monthKey].onDutyLeave += 1;
    }
  });

  // Sort chronologically ascending
  rawCL.sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  rawSL.sort((a, b) => a.isoDate.localeCompare(b.isoDate));

  // Merge consecutive SL dates into spells (diffDays <= 1)
  const buildSlSpells = (entries) => {
    const spells = [];
    entries.forEach((entry) => {
      if (!spells.length) {
        spells.push([entry]);
        return;
      }
      const lastSpell = spells[spells.length - 1];
      const lastEntry = lastSpell[lastSpell.length - 1];
      const diffDays = Math.round(
        (entry.dateObj.getTime() - lastEntry.dateObj.getTime()) /
          (1000 * 60 * 60 * 24)
      );
      if (diffDays <= 1) {
        lastSpell.push(entry);
      } else {
        spells.push([entry]);
      }
    });

    return spells.map((spell) => ({
      from: format(spell[0].dateObj, "dd/MM/yy"),
      to: format(spell[spell.length - 1].dateObj, "dd/MM/yy"),
      fromIso: spell[0].isoDate,
      toIso: spell[spell.length - 1].isoDate,
      days: spell.length,
      reason: spell.map((s) => s.reason).find(Boolean) || "",
    }));
  };

  return {
    attendanceMap,
    rawCL,
    rawSL,
    clRecords: rawCL.map(({ date, isoDate, monthKey, reason }) => ({
      date,
      isoDate,
      monthKey,
      reason,
    })),
    slRecords: buildSlSpells(rawSL),
    buildSlSpells,
  };
}

/**
 * Split CL (> 12) and SL (> 4) overflow rows onto clean A4 continuation sheets
 * so Page 1 tables never clip off the bottom of the fixed-height print frame.
 */
export function paginateSessionLeaveRecords({
  clRecords = [],
  slRecords = [],
  primaryClLimit = 12,
  primarySlLimit = 4,
  extensionRowBudget = 24,
} = {}) {
  const safeCL = Array.isArray(clRecords) ? clRecords : [];
  const safeSL = Array.isArray(slRecords) ? slRecords : [];

  const primaryCL = safeCL.slice(0, primaryClLimit);
  const primarySL = safeSL.slice(0, primarySlLimit);

  const extensionPages = [];
  let clOffset = primaryClLimit;
  let slOffset = primarySlLimit;

  while (clOffset < safeCL.length || slOffset < safeSL.length) {
    let remainingBudget = extensionRowBudget;
    let clStartSr = clOffset + 1;
    let clEntries = [];
    let slStartSr = slOffset + 1;
    let slEntries = [];

    if (clOffset < safeCL.length) {
      remainingBudget -= 2; // section title + thead
      const maxClRows = Math.max(1, Math.floor(remainingBudget));
      const takeClCount = Math.min(safeCL.length - clOffset, maxClRows * 2);
      clEntries = safeCL.slice(clOffset, clOffset + takeClCount);
      remainingBudget -= Math.ceil(takeClCount / 2);
      clOffset += takeClCount;
    }

    if (slOffset < safeSL.length && remainingBudget >= 3) {
      remainingBudget -= 2; // section title + thead
      const takeSlCount = Math.min(safeSL.length - slOffset, Math.floor(remainingBudget));
      slEntries = safeSL.slice(slOffset, slOffset + takeSlCount);
      slOffset += takeSlCount;
    }

    extensionPages.push({
      clStartSr,
      clEntries,
      slStartSr,
      slEntries,
    });
  }

  return {
    primaryCL,
    primarySL,
    extensionPages,
  };
}
