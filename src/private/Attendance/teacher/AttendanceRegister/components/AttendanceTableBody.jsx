/* eslint-disable react/prop-types */
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { LoaderCircle, Clock, ExternalLink, Flag, X } from "lucide-react";
import AttendanceStatusBadge from "@/components/components/AttendanceStatusBadge";
import { formatAttendanceTime } from "@/services/attendance/attendanceTrackingService";

const StatSkeleton = ({ width = "w-4" }) => (
  <span className={`inline-block h-2.5 ${width} rounded-xs bg-slate-300/80 dark:bg-slate-700/80 animate-pulse align-middle`} />
);

const getStatusInfo = (st) => {
  const s = String(st || "").toLowerCase();
  if (["present", "p"].includes(s)) return { label: "Present", colorCls: "text-emerald-400 bg-emerald-950/80 border-emerald-800" };
  if (["absent", "a"].includes(s)) return { label: "Absent", colorCls: "text-rose-400 bg-rose-950/80 border-rose-800" };
  if (["casual", "cl"].includes(s)) return { label: "Casual Leave", colorCls: "text-amber-400 bg-amber-950/80 border-amber-800" };
  if (["sick", "sl"].includes(s)) return { label: "Sick Leave", colorCls: "text-sky-400 bg-sky-950/80 border-sky-800" };
  if (["special", "spl"].includes(s)) return { label: "Special Leave", colorCls: "text-purple-400 bg-purple-950/80 border-purple-800" };
  if (["on_duty", "od"].includes(s)) return { label: "On Duty", colorCls: "text-teal-400 bg-teal-950/80 border-teal-800" };
  if (["half_day", "hd"].includes(s)) return { label: "Half Day", colorCls: "text-yellow-400 bg-yellow-950/80 border-yellow-800" };
  if (["late", "l"].includes(s)) return { label: "Late", colorCls: "text-indigo-400 bg-indigo-950/80 border-indigo-800" };
  return { label: "Not Marked", colorCls: "text-slate-400 bg-slate-800/80 border-slate-700" };
};

const pctColorClass = (pct, selected) => {
  const n = Number(pct);
  if (n >= 80) return selected ? "text-emerald-700 dark:text-emerald-300" : "text-emerald-700 dark:text-emerald-400";
  if (n >= 50) return selected ? "text-amber-700 dark:text-amber-300" : "text-amber-700 dark:text-amber-400";
  return selected ? "text-rose-700 dark:text-rose-300" : "text-rose-700 dark:text-rose-400";
};

const AttendanceTableBody = memo(function AttendanceTableBody({
  dayMeta = [],
  attendanceFlagData = null,
  selectedStudentId = null,
  onToggleSelectStudent = null,
  currentMonthlyStatsMap,
  updatingAttendance,
  isStudentUpdating,
  loadingAttendance = false,
  loadingStats = false,
  columnVisibility = { previous: true, daily: true, summary: true },
  compactView = false,
  nameWidthProp,
  onOpenStudentAttendanceModal,
  onOpenStudentProfile,
  matrixData,
  selectedBatch = "",
  lowAttendanceOnly = false,
}) {
  const cell = compactView ? "py-1 px-0.5 text-[11px]" : "py-1.5 px-2 text-xs";
  const stickyCell = compactView ? "py-1 px-1.5 text-xs" : "py-1.5 px-2 text-xs sm:text-sm";

  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const defaultNameWidth = compactView
    ? isMobile
      ? 145
      : 180
    : isMobile
      ? 160
      : 210;
  const nameWidth = nameWidthProp !== undefined ? nameWidthProp : defaultNameWidth;

  const nameColStyle = {
    width: `${nameWidth}px`,
    minWidth: `${nameWidth}px`,
    maxWidth: `${nameWidth}px`,
  };

  const {
    teacherRows = [],
    studentRows = [],
    nonTeacherCount = 0,
    hasAnyHolidaysInMonth = false,
  } = matrixData || {};

  const visibleStudentRows = useMemo(() => {
    if (!lowAttendanceOnly) return studentRows;
    return studentRows.filter(({ student, stats }) => {
      const preStat = currentMonthlyStatsMap?.get(student.userId);
      const wd =
        preStat?.workingDays !== undefined
          ? preStat.workingDays
          : stats.currentMonthWorkingDays;
      const pct =
        preStat?.attendancePercentage !== undefined
          ? preStat.attendancePercentage
          : stats.currentMonthPercentage;
      return wd > 0 && Number(pct) < 80;
    });
  }, [lowAttendanceOnly, studentRows, currentMonthlyStatsMap]);

  const docsByUserDate = attendanceFlagData?.docsByUserDate;
  const studentFlags = attendanceFlagData?.studentFlags;
  const holidayFlagCounts = attendanceFlagData?.holidayFlagCounts;

  // Single shared floating tooltip (eliminates ~10,000 hidden per-cell tooltip DOM nodes)
  const [hoveredTip, setHoveredTip] = useState(null);
  const activeTipKeyRef = useRef(null);

  const cellTooltipLookup = useMemo(() => {
    const map = new Map();
    studentRows.forEach(({ student, days }) => {
      const stuDocsMap = docsByUserDate?.get(student.userId);
      days.forEach((day) => {
        if (day.isHoliday || day.isNotEnrolled) return;
        const cellDocs = stuDocsMap?.get(day.fullDate);
        map.set(`${student.userId}|${day.fullDate}`, {
          studentName: student.userName || student.name || "Student",
          dateTitleFmt: day.dateTitleFmt,
          status: day.status,
          rawRecord: day.rawRecord,
          duplicateCount: cellDocs ? cellDocs.length : 0,
        });
      });
    });
    return map;
  }, [studentRows, docsByUserDate]);

  useEffect(() => {
    const hide = () => {
      if (activeTipKeyRef.current) {
        activeTipKeyRef.current = null;
        setHoveredTip(null);
      }
    };
    window.addEventListener("scroll", hide, true);
    return () => window.removeEventListener("scroll", hide, true);
  }, []);

  const handleMouseOver = useCallback(
    (e) => {
      const td = e.target.closest?.("td[data-tip-key]");
      if (!td) {
        if (activeTipKeyRef.current) {
          activeTipKeyRef.current = null;
          setHoveredTip(null);
        }
        return;
      }
      const tipKey = td.dataset.tipKey;
      if (!tipKey || tipKey === activeTipKeyRef.current) return;
      const data = cellTooltipLookup.get(tipKey);
      if (!data) return;

      const rect = td.getBoundingClientRect();
      const tooltipW = 200;
      const clampedLeft = Math.max(
        tooltipW / 2 + 8,
        Math.min(window.innerWidth - tooltipW / 2 - 8, rect.left + rect.width / 2),
      );
      const placeBelow = rect.top < 150;
      activeTipKeyRef.current = tipKey;
      setHoveredTip({
        data,
        left: clampedLeft,
        top: placeBelow ? rect.bottom + 6 : rect.top - 6,
        placeBelow,
      });
    },
    [cellTooltipLookup],
  );

  const handleMouseLeave = useCallback(() => {
    activeTipKeyRef.current = null;
    setHoveredTip(null);
  }, []);

  const resolvedHolidayDays =
    dayMeta && dayMeta.length > 0 ? dayMeta : [];

  return (
    <>
      <tbody
        className="font-sans"
        onMouseOver={handleMouseOver}
        onMouseLeave={handleMouseLeave}
      >
        {/* ── 1. TEACHER ROW(S) ── */}
        {teacherRows.map(({ student, idx, days, stats }) => {
          const studentUpdating = isStudentUpdating(student.userId);
          const teacherFlag = studentFlags?.get(student.userId);
          const teacherUserDocs = docsByUserDate?.get(student.userId);
          const isTeacherSelected = selectedStudentId === student.userId;
          const tBorder = isTeacherSelected
            ? "border-purple-300 dark:border-purple-700"
            : "border-slate-200 dark:border-slate-800";
          const tSelBg = "bg-purple-200/85 dark:bg-purple-900/55";

          return (
            <tr
              key={student.userId || idx}
              className={`transition-colors duration-100 cursor-pointer ${
                isTeacherSelected
                  ? "bg-purple-200/90 dark:bg-purple-900/60"
                  : "bg-purple-100/70 dark:bg-purple-950/70 hover:bg-purple-200/80 dark:hover:bg-purple-900/80"
              } ${studentUpdating ? "opacity-60" : ""}`}
              onClick={() => onToggleSelectStudent?.(student.userId)}
              onDoubleClick={() => onOpenStudentAttendanceModal(student)}
              title="Click to highlight row • Double-click to open monthly attendance"
            >
              {columnVisibility.previous && (
                <>
                  <td title="Work Days" className={`${cell} border-b border-r text-center font-semibold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-slate-900 dark:text-slate-100` : "bg-emerald-50/40 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-200"}`}>
                    {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthWorkingDays}
                  </td>
                  <td title="Physical Present Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-emerald-700 dark:text-emerald-300` : "bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthRawPresent}
                  </td>
                  <td title="Absent Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-rose-700 dark:text-rose-300` : "bg-emerald-50/40 dark:bg-emerald-950/30 text-rose-700 dark:text-rose-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthAbsentDays}
                  </td>
                  <td title="Casual Leaves (CL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-amber-700 dark:text-amber-300` : "bg-amber-50/40 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthCasual}
                  </td>
                  <td title="Sick Leaves (SL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-sky-700 dark:text-sky-300` : "bg-sky-50/40 dark:bg-sky-950/30 text-sky-700 dark:text-sky-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthSick}
                  </td>
                  <td title="Special Leaves (SPL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-purple-800 dark:text-purple-300` : "bg-purple-50/40 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthSpecial}
                  </td>
                  <td title="Previous Percentage" className={`${cell} border-b border-r text-center font-black text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? tSelBg : "bg-emerald-50/40 dark:bg-emerald-950/30"}`}>
                    {loadingStats ? (
                      <StatSkeleton width="w-6" />
                    ) : (
                      <span className={pctColorClass(stats.prevMonthPercentage, isTeacherSelected)}>
                        {stats.prevMonthPercentage}%
                      </span>
                    )}
                  </td>
                </>
              )}

              <td
                style={nameColStyle}
                className={`${stickyCell} border-b border-r sticky left-0 z-20 font-semibold box-border ${
                  isTeacherSelected
                    ? "bg-purple-300/90 dark:bg-purple-900/90 text-purple-950 dark:text-white border-purple-300 dark:border-purple-700 shadow-[inset_3px_0_0_0_#9333ea,4px_0_8px_-2px_rgba(0,0,0,0.08)]"
                    : "border-slate-200 dark:border-slate-800 bg-purple-100 dark:bg-purple-950 text-slate-900 dark:text-white shadow-[4px_0_8px_-2px_rgba(0,0,0,0.06)]"
                }`}
              >
                <div className="flex items-center justify-between gap-1.5 min-w-0">
                  <span className="font-bold text-xs truncate leading-snug">
                    {student.userName || student.name || "Instructor"}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    {teacherFlag && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenStudentAttendanceModal(student, teacherFlag.firstFlagDate);
                        }}
                        title={`${teacherFlag.duplicateCount} duplicate entry(s) — click to fix`}
                        className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-black flex items-center gap-0.5 cursor-pointer"
                      >
                        <Flag className="w-2.5 h-2.5" />
                        <span>{teacherFlag.totalFlagDates}</span>
                      </button>
                    )}
                    {isTeacherSelected && onToggleSelectStudent && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSelectStudent(student.userId);
                        }}
                        title="Clear selected row highlight"
                        className="p-0.5 rounded bg-purple-900/10 hover:bg-purple-900/20 text-purple-900 dark:bg-white/15 dark:hover:bg-white/25 dark:text-white cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                    {studentUpdating && !loadingAttendance && (
                      <LoaderCircle className="h-3.5 w-3.5 animate-spin text-indigo-500 flex-shrink-0" />
                    )}
                  </div>
                </div>
              </td>

              {columnVisibility.daily &&
                days.map((day) => {
                  const cellUpdating = updatingAttendance.get(`${student.userId}-${day.fullDate}`);
                  const cellDocs = teacherUserDocs?.get(day.fullDate);
                  const isDuplicateCell = cellDocs && cellDocs.length > 1;

                  if (day.isHoliday) {
                    return (
                      <td
                        key={day.date}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          onOpenStudentAttendanceModal(student, day.fullDate);
                        }}
                        title={`Date: ${day.dateTitleFmt}\nHoliday: ${day.holidayText}${day.status ? `\nStatus: ${day.status}` : ""}${isDuplicateCell ? `\n⚠ Duplicate: ${cellDocs.length} records on this date` : ""}\nCampus Holiday • Double-click to inspect`}
                        className={`${cell} border-b border-r text-center relative select-none p-0.5 cursor-pointer ${
                          isTeacherSelected
                            ? "bg-purple-200/80 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700"
                            : "border-rose-200 dark:border-rose-900/60 bg-rose-50/85 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                        } ${isDuplicateCell ? "ring-1 ring-inset ring-rose-500" : ""}`}
                      >
                        {cellUpdating && (
                          <div className="absolute inset-0 flex items-center justify-center bg-indigo-100/80 dark:bg-indigo-900/60 z-10">
                            <LoaderCircle className="h-3 w-3 animate-spin text-indigo-600 dark:text-indigo-400" />
                          </div>
                        )}
                        {isDuplicateCell && (
                          <span className="absolute top-0.5 left-0.5 px-1 rounded bg-rose-600 text-white text-[8px] font-black leading-tight pointer-events-none">
                            ×{cellDocs.length}
                          </span>
                        )}
                        <AttendanceStatusBadge status={day.status || "H"} variant="plain" />
                      </td>
                    );
                  }

                  return (
                    <td
                      key={day.date}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenStudentAttendanceModal(student, day.fullDate);
                      }}
                      title={
                        isDuplicateCell
                          ? `Duplicate: ${cellDocs.length} records on ${day.dateTitleFmt} — double-click to remove extra`
                          : "Click row to highlight • Double-click to edit date"
                      }
                      className={`${cell} border-b border-r text-center relative cursor-pointer ${
                        isTeacherSelected
                          ? `${tSelBg} hover:bg-purple-300/70 dark:hover:bg-purple-800/70 border-purple-300 dark:border-purple-700`
                          : "border-slate-200 dark:border-slate-800 hover:bg-purple-200/50 dark:hover:bg-purple-900/50"
                      } ${isDuplicateCell ? "ring-1 ring-inset ring-rose-500 bg-rose-100/60 dark:bg-rose-950/60" : ""}`}
                    >
                      {cellUpdating && (
                        <div className="absolute inset-0 flex items-center justify-center bg-indigo-100/80 dark:bg-indigo-900/60 z-10">
                          <LoaderCircle className="h-3 w-3 animate-spin text-indigo-600 dark:text-indigo-400" />
                        </div>
                      )}
                      {isDuplicateCell && (
                        <span className="absolute top-0.5 left-0.5 px-1 rounded bg-rose-600 text-white text-[8px] font-black leading-tight pointer-events-none">
                          ×{cellDocs.length}
                        </span>
                      )}
                      <AttendanceStatusBadge status={day.status} variant="plain" />
                    </td>
                  );
                })}

              {columnVisibility.summary && (() => {
                const preStat = currentMonthlyStatsMap?.get(student.userId);
                const displayWorkingDays = preStat?.workingDays !== undefined ? preStat.workingDays : stats.currentMonthWorkingDays;
                const displayRawPresent = preStat?.presentDays !== undefined ? preStat.presentDays : stats.rawPresentDays;
                const displayAbsentDays = preStat?.absentDays !== undefined ? preStat.absentDays : stats.currentMonthAbsentDays;
                const displayCasualLeaves = preStat?.casualLeaves !== undefined ? preStat.casualLeaves : stats.currentMonthCasualLeaves;
                const displaySickLeaves = preStat?.sickLeaves !== undefined ? preStat.sickLeaves : stats.currentMonthSickLeaves;
                const displaySpecialLeaves = preStat?.specialLeaves !== undefined ? preStat.specialLeaves : stats.currentMonthSpecialLeaves;
                const displayPercentage = preStat?.attendancePercentage !== undefined ? preStat.attendancePercentage : stats.currentMonthPercentage;

                return (
                  <>
                    <td title="Work Days" className={`${cell} border-b border-r text-center font-semibold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-slate-900 dark:text-slate-100` : "bg-blue-50/40 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200"}`}>{displayWorkingDays}</td>
                    <td title="Physical Present Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-emerald-700 dark:text-emerald-300` : "bg-blue-50/40 dark:bg-blue-950/20 text-emerald-700 dark:text-emerald-400"}`}>{displayRawPresent}</td>
                    <td title="Absent Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-rose-700 dark:text-rose-300` : "bg-blue-50/40 dark:bg-blue-950/20 text-rose-700 dark:text-rose-400"}`}>{displayAbsentDays}</td>
                    <td title="Casual Leaves (CL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-amber-700 dark:text-amber-300` : "bg-amber-50/40 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400"}`}>{displayCasualLeaves}</td>
                    <td title="Sick Leaves (SL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-sky-700 dark:text-sky-300` : "bg-sky-50/40 dark:bg-sky-950/20 text-sky-700 dark:text-sky-400"}`}>{displaySickLeaves}</td>
                    <td title="Special Leaves (SPL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? `${tSelBg} text-purple-800 dark:text-purple-300` : "bg-purple-50/40 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"}`}>{displaySpecialLeaves}</td>
                    <td title="This Month Percentage" className={`${cell} border-b text-center font-black text-[10px] px-0.5 tabular-nums ${tBorder} ${isTeacherSelected ? tSelBg : "bg-blue-50/40 dark:bg-blue-950/20"}`}>
                      <span className={pctColorClass(displayPercentage, isTeacherSelected)}>
                        {displayPercentage}%
                      </span>
                    </td>
                  </>
                );
              })()}
            </tr>
          );
        })}

        {/* ── VISUAL SEPARATOR BETWEEN TEACHER & STUDENTS ── */}
        {teacherRows.length > 0 && studentRows.length > 0 && (
          <tr className="select-none" aria-hidden="true">
            {columnVisibility.previous && (
              <td colSpan={7} className="h-4 bg-slate-200/80 dark:bg-slate-950 border-b border-r border-slate-300 dark:border-slate-800 p-0" />
            )}
            <td
              style={nameColStyle}
              className="h-4 sticky left-0 z-20 bg-slate-200 dark:bg-slate-950 border-b border-r border-slate-300 dark:border-slate-800 px-2 py-0.5 text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400"
            >
              {lowAttendanceOnly
                ? `Students (${visibleStudentRows.length}/${nonTeacherCount} <80%)`
                : `Students (${nonTeacherCount})`}
            </td>
            {columnVisibility.daily && resolvedHolidayDays.length > 0 && (
              <td colSpan={resolvedHolidayDays.length} className="h-4 bg-slate-200/80 dark:bg-slate-950 border-b border-r border-slate-300 dark:border-slate-800 p-0" />
            )}
            {columnVisibility.summary && (
              <td colSpan={7} className="h-4 bg-slate-200/80 dark:bg-slate-950 border-b border-slate-300 dark:border-slate-800 p-0" />
            )}
          </tr>
        )}

        {/* ── 2. DEDICATED HOLIDAY ANCHOR ROW ── */}
        {hasAnyHolidaysInMonth && visibleStudentRows.length > 0 && (
          <tr className="h-0 p-0 m-0 border-0 leading-none" style={{ height: 0, padding: 0, margin: 0, border: 0 }}>
            {columnVisibility.previous && (
              <>
                <td colSpan={7} className="p-0 h-0 border-0 leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              </>
            )}

            <td
              style={{ ...nameColStyle, height: 0, padding: 0 }}
              className="p-0 h-0 border-0 leading-none text-[0px] sticky left-0 z-20"
            />

            {columnVisibility.daily &&
              resolvedHolidayDays.map((d) => {
                if (d.isHoliday) {
                  const holidayExtraCount = holidayFlagCounts?.get(d.fullDate) || 0;
                  return (
                    <td
                      key={`holiday-anchor-${d.date}`}
                      rowSpan={visibleStudentRows.length + 1}
                      title={`Date: ${d.dateTitleFmt}\nHoliday: ${d.holidayText}\nCampus Holiday • All Students Exempted${
                        holidayExtraCount > 0
                          ? `\n⚠ ${holidayExtraCount} extra student attendance record(s) found on this holiday`
                          : ""
                      }`}
                      className={`${cell} border-b border-r text-center relative select-none transition-colors p-0 align-middle ${
                        holidayExtraCount > 0
                          ? "border-rose-400 dark:border-rose-700 bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200"
                          : "border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300"
                      }`}
                    >
                      {holidayExtraCount > 0 && (
                        <span
                          className="absolute top-1 left-1/2 -translate-x-1/2 px-1 py-0.5 rounded bg-rose-600 text-white text-[8px] font-black leading-none flex items-center gap-0.5 shadow-xs z-10"
                          title={`${holidayExtraCount} extra student attendance record(s) on this holiday`}
                        >
                          <Flag className="w-2 h-2" />
                          <span>{holidayExtraCount}</span>
                        </span>
                      )}
                      <div className="flex items-center justify-center h-full min-h-[60px] w-full py-2 px-0.5">
                        <span
                          className="[writing-mode:vertical-rl] rotate-180 select-none whitespace-nowrap tracking-widest font-black text-[11px] sm:text-xs text-rose-700 dark:text-rose-300 uppercase inline-block"
                          title={d.holidayText}
                        >
                          {d.holidayText || "HOLIDAY"}
                        </span>
                      </div>
                    </td>
                  );
                }

                return (
                  <td
                    key={`empty-anchor-${d.date}`}
                    className="p-0 h-0 border-0 leading-none text-[0px]"
                    style={{ height: 0, padding: 0 }}
                  />
                );
              })}

            {columnVisibility.summary && (
              <td colSpan={7} className="p-0 h-0 border-0 leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
            )}
          </tr>
        )}

        {/* ── 3. STUDENT ROWS ── */}
        {lowAttendanceOnly && visibleStudentRows.length === 0 ? (
          <tr>
            <td
              colSpan={
                (columnVisibility.previous ? 7 : 0) +
                1 +
                (columnVisibility.daily ? resolvedHolidayDays.length : 0) +
                (columnVisibility.summary ? 7 : 0)
              }
              className="py-6 px-4 text-center text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50/40 dark:bg-emerald-950/20 border-b border-slate-200 dark:border-slate-800"
            >
              All students have ≥ 80% attendance for this month.
            </td>
          </tr>
        ) : visibleStudentRows.map(({ student, days, stats }, studentIdx) => {
          const studentUpdating = isStudentUpdating(student.userId);
          const isRowEven = studentIdx % 2 === 0;
          const isRowSelected = selectedStudentId === student.userId;
          const stuFlag = studentFlags?.get(student.userId);
          const stuDocsMap = docsByUserDate?.get(student.userId);

          const rowBgClass = isRowSelected
            ? "bg-indigo-100/95 dark:bg-indigo-900/50 hover:bg-indigo-200/75 dark:hover:bg-indigo-800/60"
            : isRowEven
            ? "bg-white dark:bg-slate-900 hover:bg-indigo-50/70 dark:hover:bg-slate-800/80"
            : "bg-slate-50/90 dark:bg-slate-950/70 hover:bg-indigo-50/70 dark:hover:bg-slate-800/80";

          const cellBorder = isRowSelected
            ? "border-indigo-200 dark:border-indigo-700"
            : "border-slate-200 dark:border-slate-800";

          const selCellBg = "bg-indigo-100/90 dark:bg-indigo-900/55";

          const stickyBgClass = isRowSelected
            ? "bg-indigo-200/95 dark:bg-indigo-900/85 text-indigo-950 dark:text-white shadow-[inset_3px_0_0_0_#4f46e5,4px_0_8px_-2px_rgba(0,0,0,0.08)]"
            : isRowEven
            ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-[4px_0_8px_-2px_rgba(0,0,0,0.05)]"
            : "bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white shadow-[4px_0_8px_-2px_rgba(0,0,0,0.05)]";

          const stuFlagTooltip = stuFlag
            ? [
                stuFlag.duplicateCount > 0 ? `${stuFlag.duplicateCount} duplicate date(s)` : null,
                stuFlag.holidayCount > 0 ? `${stuFlag.holidayCount} holiday entry(s)` : null,
              ]
                .filter(Boolean)
                .join(", ") + " — Click to inspect & remove"
            : "";

          return (
            <tr
              key={student.userId || studentIdx}
              className={`transition-colors duration-100 cursor-pointer ${rowBgClass} ${
                studentUpdating ? "opacity-60" : ""
              }`}
              onClick={() => onToggleSelectStudent?.(student.userId)}
              onDoubleClick={() => onOpenStudentAttendanceModal(student)}
              title="Click to highlight row • Double-click to open monthly attendance"
            >
              {/* PREVIOUS MONTH STATS */}
              {columnVisibility.previous && (
                <>
                  <td title="Work Days" className={`${cell} border-b border-r text-center font-semibold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-slate-900 dark:text-slate-100` : "bg-emerald-50/40 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-200"}`}>
                    {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthWorkingDays}
                  </td>
                  <td title="Physical Present Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-emerald-700 dark:text-emerald-300` : "bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthRawPresent}
                  </td>
                  <td title="Absent Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-rose-700 dark:text-rose-300` : "bg-emerald-50/40 dark:bg-emerald-950/30 text-rose-700 dark:text-rose-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthAbsentDays}
                  </td>
                  <td title="Casual Leaves (CL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-amber-700 dark:text-amber-300` : "bg-amber-50/40 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthCasual}
                  </td>
                  <td title="Sick Leaves (SL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-sky-700 dark:text-sky-300` : "bg-sky-50/40 dark:bg-sky-950/30 text-sky-700 dark:text-sky-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthSick}
                  </td>
                  <td title="Special Leaves (SPL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-purple-700 dark:text-purple-300` : "bg-purple-50/40 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400"}`}>
                    {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthSpecial}
                  </td>
                  <td title="Previous Percentage" className={`${cell} border-b border-r text-center font-black text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? selCellBg : "bg-emerald-50/40 dark:bg-emerald-950/30"}`}>
                    {loadingStats ? (
                      <StatSkeleton width="w-6" />
                    ) : (
                      <span className={pctColorClass(stats.prevMonthPercentage, isRowSelected)}>
                        {stats.prevMonthPercentage}%
                      </span>
                    )}
                  </td>
                </>
              )}

              {/* STUDENT NAME CELL (Sticky) */}
              <td
                style={nameColStyle}
                className={`${stickyCell} border-b border-r sticky left-0 z-20 ${stickyBgClass} font-semibold box-border ${
                  isRowSelected ? "border-indigo-300 dark:border-indigo-700" : "border-slate-200 dark:border-slate-800"
                }`}
              >
              <div className="flex items-center gap-1 min-w-0">
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenStudentProfile?.(student);
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className={`font-bold text-xs truncate leading-snug text-left transition-colors cursor-pointer group/name flex-1 min-w-0 ${
                        isRowSelected
                          ? "text-indigo-950 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-200"
                          : "text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                      }`}
                      title="Click to view student profile details"
                    >
                      <span className={`font-mono font-bold mr-1 shrink-0 ${isRowSelected ? "text-indigo-700 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400"}`}>
                        {student.rollNo || student.studentId || student.rollNumber || studentIdx + 1}.
                      </span>
                      <span className="group-hover/name:underline underline-offset-2">
                        {student.userName || student.name || "Student"}
                      </span>
                    </button>

                    {stuFlag && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenStudentAttendanceModal(student, stuFlag.firstFlagDate);
                        }}
                        title={stuFlagTooltip}
                        className="px-1.5 py-0.5 rounded bg-rose-600 hover:bg-rose-700 text-white text-[9px] font-black flex items-center gap-0.5 shrink-0 cursor-pointer shadow-2xs"
                      >
                        <Flag className="w-2.5 h-2.5" />
                        <span>{stuFlag.totalFlagDates}</span>
                      </button>
                    )}

                    <Link
                      to={`/attendance/register/${student.userId}${selectedBatch ? `?batchId=${selectedBatch}` : ""}`}
                      onClick={(e) => e.stopPropagation()}
                      className={`p-0.5 rounded transition shrink-0 ${
                        isRowSelected
                          ? "text-indigo-700 hover:text-indigo-900 hover:bg-indigo-300/60 dark:text-indigo-200 dark:hover:text-white dark:hover:bg-white/15"
                          : "opacity-45 hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
                      }`}
                      title="Open dedicated student attendance log page"
                    >
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  </div>
                </div>

                {studentUpdating && !loadingAttendance && (
                  <LoaderCircle className="h-3.5 w-3.5 animate-spin text-indigo-500 flex-shrink-0" />
                )}
              </div>
              </td>

              {/* DAILY ATTENDANCE CELLS */}
              {columnVisibility.daily &&
                days.map((day) => {
                  const cellUpdating = updatingAttendance.get(`${student.userId}-${day.fullDate}`);
                  const cellDocs = stuDocsMap?.get(day.fullDate);
                  const isDuplicateCell = cellDocs && cellDocs.length > 1;

                  if (day.isHoliday) return null;

                  if (day.isNotEnrolled) {
                    return (
                      <td
                        key={day.date}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          onOpenStudentAttendanceModal(student, day.fullDate);
                        }}
                        className={`${cell} border-b border-r text-center relative font-black text-[11px] select-none cursor-pointer ${
                          isRowSelected
                            ? "bg-indigo-100/80 dark:bg-indigo-900/50 text-indigo-400 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700"
                            : "border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 text-slate-400 dark:text-slate-500"
                        } ${isDuplicateCell ? "ring-1 ring-inset ring-rose-500" : ""}`}
                        title={`Not Enrolled Yet (Enrollment Date: ${day.enrollDateStr})${isDuplicateCell ? `\n⚠ Duplicate: ${cellDocs.length} records` : ""}`}
                      >
                        {isDuplicateCell && (
                          <span className="absolute top-0.5 left-0.5 px-1 rounded bg-rose-600 text-white text-[8px] font-black leading-tight pointer-events-none">
                            ×{cellDocs.length}
                          </span>
                        )}
                        X
                      </td>
                    );
                  }

                  const rawRecord = day.rawRecord;
                  const isPending = rawRecord?.verificationStatus === "PENDING";
                  const isRejected = rawRecord?.verificationStatus === "REJECTED";
                  const tipKey = `${student.userId}|${day.fullDate}`;

                  return (
                    <td
                      key={day.date}
                      data-tip-key={tipKey}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenStudentAttendanceModal(student, day.fullDate);
                      }}
                      className={`${cell} border-b border-r text-center relative cursor-pointer ${
                        isRowSelected
                          ? `${cellBorder} hover:bg-indigo-200/75 dark:hover:bg-indigo-800/60 ${
                              isDuplicateCell
                                ? "bg-rose-200/80 dark:bg-rose-950/70 ring-1 ring-inset ring-rose-500"
                                : isPending
                                ? "bg-amber-100/80 dark:bg-amber-950/60"
                                : isRejected
                                ? "bg-rose-100/70 dark:bg-rose-950/50"
                                : selCellBg
                            }`
                          : `border-slate-200 dark:border-slate-800 hover:bg-indigo-50/70 dark:hover:bg-slate-800/70 ${
                              isDuplicateCell
                                ? "bg-rose-100/75 dark:bg-rose-950/60 ring-1 ring-inset ring-rose-500"
                                : isPending
                                ? "bg-amber-100/50 dark:bg-amber-950/40"
                                : isRejected
                                ? "bg-rose-100/40 dark:bg-rose-950/30"
                                : ""
                            }`
                      }`}
                    >
                      {cellUpdating && (
                        <div className="absolute inset-0 flex items-center justify-center bg-indigo-100/80 dark:bg-indigo-900/60 z-10">
                          <LoaderCircle className="h-3 w-3 animate-spin text-indigo-600 dark:text-indigo-400" />
                        </div>
                      )}

                      {isDuplicateCell && (
                        <span className="absolute top-0.5 left-0.5 px-1 rounded bg-rose-600 text-white text-[8px] font-black leading-tight pointer-events-none">
                          ×{cellDocs.length}
                        </span>
                      )}

                      {isPending && (
                        <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500 ring-1 ring-amber-300/70 pointer-events-none" />
                      )}

                      <AttendanceStatusBadge
                        status={day.status}
                        verificationStatus={rawRecord?.verificationStatus}
                        variant="plain"
                      />
                    </td>
                  );
                })}

              {/* MONTHLY SUMMARY STATS */}
              {columnVisibility.summary && (() => {
                const preStat = currentMonthlyStatsMap?.get(student.userId);
                const displayWorkingDays = preStat?.workingDays !== undefined ? preStat.workingDays : stats.currentMonthWorkingDays;
                const displayRawPresent = preStat?.presentDays !== undefined ? preStat.presentDays : stats.rawPresentDays;
                const displayAbsentDays = preStat?.absentDays !== undefined ? preStat.absentDays : stats.currentMonthAbsentDays;
                const displayCasualLeaves = preStat?.casualLeaves !== undefined ? preStat.casualLeaves : stats.currentMonthCasualLeaves;
                const displaySickLeaves = preStat?.sickLeaves !== undefined ? preStat.sickLeaves : stats.currentMonthSickLeaves;
                const displaySpecialLeaves = preStat?.specialLeaves !== undefined ? preStat.specialLeaves : stats.currentMonthSpecialLeaves;
                const displayPercentage = preStat?.attendancePercentage !== undefined ? preStat.attendancePercentage : stats.currentMonthPercentage;

                return (
                  <>
                    <td title={`Work Days marked so far: ${displayWorkingDays} (Calendar Work Days: ${stats.currentMonthWorkingDays})`} className={`${cell} border-b border-r text-center font-semibold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-slate-900 dark:text-slate-100` : "bg-blue-50/40 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200"}`}>{displayWorkingDays}</td>
                    <td title="Physical Present Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-emerald-700 dark:text-emerald-300` : "bg-blue-50/40 dark:bg-blue-950/20 text-emerald-700 dark:text-emerald-400"}`}>{displayRawPresent}</td>
                    <td title="Absent Days" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-rose-700 dark:text-rose-300` : "bg-blue-50/40 dark:bg-blue-950/20 text-rose-700 dark:text-rose-400"}`}>{displayAbsentDays}</td>
                    <td title="Casual Leaves (CL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-amber-700 dark:text-amber-300` : "bg-amber-50/40 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400"}`}>{displayCasualLeaves}</td>
                    <td title="Sick Leaves (SL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-sky-700 dark:text-sky-300` : "bg-sky-50/40 dark:bg-sky-950/20 text-sky-700 dark:text-sky-400"}`}>{displaySickLeaves}</td>
                    <td title="Special Leaves (SPL)" className={`${cell} border-b border-r text-center font-extrabold text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? `${selCellBg} text-purple-700 dark:text-purple-300` : "bg-purple-50/40 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"}`}>{displaySpecialLeaves}</td>
                    <td title="This Month Percentage" className={`${cell} border-b text-center font-black text-[10px] px-0.5 tabular-nums ${cellBorder} ${isRowSelected ? selCellBg : "bg-blue-50/40 dark:bg-blue-950/20"}`}>
                      <span className={pctColorClass(displayPercentage, isRowSelected)}>
                        {displayPercentage}%
                      </span>
                    </td>
                  </>
                );
              })()}
            </tr>
          );
        })}
      </tbody>

      {hoveredTip && typeof document !== "undefined" &&
        createPortal(
          (() => {
            const { data, left, top, placeBelow } = hoveredTip;
            const stInfo = getStatusInfo(data.status);
            const rawRecord = data.rawRecord;
            const markedAtStr = rawRecord ? formatAttendanceTime(rawRecord, "hh:mm a") : null;
            const isPending = rawRecord?.verificationStatus === "PENDING";
            const isRejected = rawRecord?.verificationStatus === "REJECTED";
            const isDuplicate = data.duplicateCount > 1;

            return (
              <div
                style={{
                  left,
                  top,
                  transform: placeBelow ? "translate(-50%, 0)" : "translate(-50%, -100%)",
                }}
                className="fixed z-[60] w-52 p-2.5 bg-slate-900 dark:bg-slate-950 text-white text-[11px] font-medium rounded-xl shadow-2xl border border-slate-700 pointer-events-none flex flex-col gap-1"
              >
                <div className="truncate text-[10px] font-semibold text-slate-300">
                  {data.studentName}
                </div>
                <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-800">
                  <span className="font-bold text-slate-200 text-[10px]">{data.dateTitleFmt}</span>
                  <span className={`font-black px-1.5 py-0.5 rounded border text-[9px] uppercase tracking-wider ${stInfo.colorCls}`}>
                    {stInfo.label}
                  </span>
                </div>

                {isDuplicate && (
                  <div className="bg-rose-500/20 border border-rose-500/40 rounded p-1 text-[10px] text-rose-300 font-bold flex items-center gap-1">
                    <Flag className="w-3 h-3 shrink-0" />
                    <span>Duplicate: {data.duplicateCount} entries</span>
                  </div>
                )}

                {isPending && (
                  <div className="bg-amber-500/20 border border-amber-500/40 rounded p-1 text-[10px] text-amber-300 font-bold flex items-center gap-1">
                    <span>⏳</span>
                    <span>Pending Verification</span>
                  </div>
                )}

                {isRejected && (
                  <div className="bg-rose-500/20 border border-rose-500/40 rounded p-1 text-[10px] text-rose-300 font-bold flex items-center gap-1">
                    <span>✕</span>
                    <span>Rejected: {rawRecord?.rejectionReason || "Instructor Rejected"}</span>
                  </div>
                )}

                {rawRecord ? (
                  <>
                    <div className="flex items-center justify-between text-slate-300 pt-0.5">
                      <span className="text-slate-400 flex items-center gap-1 text-[10px]">
                        <Clock className="w-3 h-3 text-emerald-400 shrink-0" />
                        Marked At:
                      </span>
                      <span className="font-bold text-emerald-400 text-[11px]">
                        {markedAtStr || "—"}
                      </span>
                    </div>
                    {rawRecord.remarks && (
                      <div className="text-slate-200 text-[10px] bg-slate-800/80 p-1.5 rounded border border-slate-700/50 text-left">
                        <span className="text-slate-400 font-semibold block text-[9px]">Remarks:</span>
                        <p className="line-clamp-2">{rawRecord.remarks}</p>
                      </div>
                    )}
                    {rawRecord.source && (
                      <div className="flex items-center justify-between text-[9px] text-slate-400">
                        <span>Source:</span>
                        <span className="font-mono text-slate-300 uppercase font-semibold">{rawRecord.source}</span>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-slate-400 italic text-[10px]">Not marked · Double-click to edit</div>
                )}
              </div>
            );
          })(),
          document.body,
        )}
    </>
  );
});

export default AttendanceTableBody;
