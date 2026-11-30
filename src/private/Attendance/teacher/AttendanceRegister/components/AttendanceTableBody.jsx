import React from "react";
import { Link } from "react-router-dom";
import { LoaderCircle, Clock, ExternalLink, Flag, X } from "lucide-react";
import AttendanceStatusBadge from "@/components/components/AttendanceStatusBadge";
import { formatAttendanceTime } from "@/services/attendance/attendanceTrackingService";
import { useAttendanceMatrix } from "../hooks/useAttendanceMatrix";

const StatSkeleton = ({ width = "w-4" }) => (
  <span className={`inline-block h-2.5 ${width} rounded-xs bg-slate-300/80 dark:bg-slate-700/80 animate-pulse align-middle`} />
);

const AttendanceTableBody = ({
  students,
  monthDates,
  selectedMonth,
  holidays,
  attendanceMap,
  rawAttendanceMap,
  attendanceFlagData = null,
  selectedStudentId = null,
  onToggleSelectStudent = null,
  currentMonthlyStatsMap,
  calculatePreviousMonthsData,
  formatDate,
  onAttendanceStatusChange,
  updatingAttendance,
  isStudentUpdating,
  loadingAttendance = false,
  loadingStats = false,
  columnVisibility = { previous: true, daily: true, summary: true },
  compactView = false,
  nameWidthProp,
  onOpenStudentAttendanceModal,
  onOpenStudentProfile,
  matrixData, // Optional pre-calculated matrix from parent
  selectedBatch = "",
}) => {
  const cell = compactView ? "py-1 px-1 text-[11px]" : "py-1.5 px-2 text-xs";
  const stickyCell = compactView ? "py-1.5 px-1.5 text-xs" : "py-1.5 px-2 text-xs sm:text-sm";

  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const defaultNameWidth = compactView ? (isMobile ? 120 : 140) : (isMobile ? 140 : 180);
  const nameWidth = nameWidthProp !== undefined ? nameWidthProp : defaultNameWidth;

  const nameColStyle = {
    width: `${nameWidth}px`,
    minWidth: `${nameWidth}px`,
    maxWidth: `${nameWidth}px`,
  };

  // Compute or reuse formatted attendance matrix
  const internalMatrix = useAttendanceMatrix({
    students,
    monthDates,
    selectedMonth,
    holidays,
    attendanceMap,
    rawAttendanceMap,
    calculatePreviousMonthsData,
    formatDate,
  });

  const {
    teacherRows,
    studentRows,
    nonTeacherCount,
    hasAnyHolidaysInMonth,
  } = matrixData || internalMatrix;

  const docsByUserDate = attendanceFlagData?.docsByUserDate;
  const studentFlags = attendanceFlagData?.studentFlags;
  const holidayFlagCounts = attendanceFlagData?.holidayFlagCounts;

  return (
    <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-sans">
      {/* ── 1. TEACHER ROW(S) ── */}
      {teacherRows.map(({ student, idx, days, stats }) => {
        const studentUpdating = isStudentUpdating(student.userId);
        const teacherFlag = studentFlags?.get(student.userId);
        const teacherUserDocs = docsByUserDate?.get(student.userId);
        const isTeacherSelected = selectedStudentId === student.userId;

        return (
          <tr
            key={student.userId || idx}
            className={`transition-colors duration-150 cursor-pointer ${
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
                <td title="Work Days" className={`${cell} border text-center font-semibold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-slate-900 dark:text-slate-100" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-200"}`}>
                  {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthWorkingDays}
                </td>
                <td title="Physical Present Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-emerald-700 dark:text-emerald-300" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"}`}>
                  {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthRawPresent}
                </td>
                <td title="Absent Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-rose-700 dark:text-rose-300" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-rose-700 dark:text-rose-400"}`}>
                  {loadingStats ? <StatSkeleton width="w-4" /> : stats.prevMonthAbsentDays}
                </td>
                <td title="Casual Leaves (CL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-amber-700 dark:text-amber-300" : "border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400"}`}>
                  {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthCasual}
                </td>
                <td title="Sick Leaves (SL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-sky-700 dark:text-sky-300" : "border-slate-200 dark:border-slate-800 bg-sky-50/40 dark:bg-sky-950/30 text-sky-700 dark:text-sky-400"}`}>
                  {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthSick}
                </td>
                <td title="Special Leaves (SPL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-purple-800 dark:text-purple-300" : "border-slate-200 dark:border-slate-800 bg-purple-50/40 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400"}`}>
                  {loadingStats ? <StatSkeleton width="w-3" /> : stats.prevMonthSpecial}
                </td>
                <td title="Previous Percentage" className={`${cell} border text-center font-black text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-6" />
                  ) : (
                    <span className={
                      isTeacherSelected
                        ? (Number(stats.prevMonthPercentage) >= 75 ? "text-emerald-700 dark:text-emerald-300" : Number(stats.prevMonthPercentage) >= 50 ? "text-amber-700 dark:text-amber-300" : "text-rose-700 dark:text-rose-300")
                        : (Number(stats.prevMonthPercentage) >= 75 ? "text-emerald-700 dark:text-emerald-400" : Number(stats.prevMonthPercentage) >= 50 ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400")
                    }>
                      {stats.prevMonthPercentage}%
                    </span>
                  )}
                </td>
              </>
            )}

            <td style={nameColStyle} className={`${stickyCell} border sticky left-0 z-20 font-semibold box-border ${isTeacherSelected ? "bg-purple-300/90 dark:bg-purple-900/90 text-purple-950 dark:text-white border-purple-300 dark:border-purple-700 border-l-4 border-l-purple-600 border-y-purple-500" : "border-slate-200 dark:border-slate-800 bg-purple-100 dark:bg-purple-950 text-slate-900 dark:text-white"}`}>
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className={`font-bold text-xs truncate leading-snug ${isTeacherSelected ? "text-purple-950 dark:text-white" : "text-slate-900 dark:text-white"}`}>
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
                const cellDocs = teacherUserDocs?.get(day.fullDate) || [];
                const isDuplicateCell = cellDocs.length > 1;

                if (day.isHoliday) {
                  return (
                    <td
                      key={day.date}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenStudentAttendanceModal(student, day.fullDate);
                      }}
                      title={`Date: ${day.dateTitleFmt}\nHoliday: ${day.holidayText}${day.status ? `\nStatus: ${day.status}` : ""}${isDuplicateCell ? `\n⚠ Duplicate: ${cellDocs.length} records on this date` : ""}\nCampus Holiday • Double-click to inspect`}
                      className={`${cell} border text-center relative select-none p-0.5 cursor-pointer ${
                        isTeacherSelected
                          ? "bg-purple-200/80 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500"
                          : "border-rose-200 dark:border-rose-900/60 bg-rose-50/85 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300"
                      } ${isDuplicateCell ? "ring-1 ring-inset ring-rose-500" : ""}`}
                    >
                      {cellUpdating && (
                        <div className="absolute inset-0 flex items-center justify-center bg-indigo-100/80 dark:bg-indigo-900/60 z-10">
                          <LoaderCircle className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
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
                    title={isDuplicateCell ? `Duplicate: ${cellDocs.length} records on ${day.dateTitleFmt} — double-click to remove extra` : "Click row to highlight • Double-click to edit date"}
                    className={`${cell} border text-center relative cursor-pointer ${
                      isTeacherSelected
                        ? "bg-purple-200/85 dark:bg-purple-900/55 hover:bg-purple-300/70 dark:hover:bg-purple-800/70 border-purple-300 dark:border-purple-700 border-y-purple-500"
                        : "border-slate-200 dark:border-slate-800 hover:bg-purple-200/50 dark:hover:bg-purple-900/50"
                    } ${isDuplicateCell ? "ring-1 ring-inset ring-rose-500 bg-rose-100/60 dark:bg-rose-950/60" : ""}`}
                  >
                    {cellUpdating && (
                      <div className="absolute inset-0 flex items-center justify-center bg-indigo-100/80 dark:bg-indigo-900/60 z-10">
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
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
                  <td title="Work Days" className={`${cell} border text-center font-semibold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-slate-900 dark:text-slate-100" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200"}`}>
                    {displayWorkingDays}
                  </td>
                  <td title="Physical Present Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-emerald-700 dark:text-emerald-300" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 text-emerald-700 dark:text-emerald-400"}`}>
                    {displayRawPresent}
                  </td>
                  <td title="Absent Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-rose-700 dark:text-rose-300" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 text-rose-700 dark:text-rose-400"}`}>
                    {displayAbsentDays}
                  </td>
                  <td title="Casual Leaves (CL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-amber-700 dark:text-amber-300" : "border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400"}`}>
                    {displayCasualLeaves}
                  </td>
                  <td title="Sick Leaves (SL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-sky-700 dark:text-sky-300" : "border-slate-200 dark:border-slate-800 bg-sky-50/40 dark:bg-sky-950/20 text-sky-700 dark:text-sky-400"}`}>
                    {displaySickLeaves}
                  </td>
                  <td title="Special Leaves (SPL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500 text-purple-800 dark:text-purple-300" : "border-slate-200 dark:border-slate-800 bg-purple-50/40 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"}`}>
                    {displaySpecialLeaves}
                  </td>
                  <td title="This Month Percentage" className={`${cell} border text-center font-black text-[10px] px-0.5 ${isTeacherSelected ? "bg-purple-200/85 dark:bg-purple-900/55 border-purple-300 dark:border-purple-700 border-y-purple-500" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20"}`}>
                    <span className={
                      isTeacherSelected
                        ? (Number(displayPercentage) >= 75 ? "text-emerald-700 dark:text-emerald-300" : Number(displayPercentage) >= 50 ? "text-amber-700 dark:text-amber-300" : "text-rose-700 dark:text-rose-300")
                        : (Number(displayPercentage) >= 75 ? "text-emerald-700 dark:text-emerald-400" : Number(displayPercentage) >= 50 ? "text-amber-700 dark:text-amber-400" : "text-rose-700 dark:text-rose-400")
                    }>
                      {displayPercentage}%
                    </span>
                  </td>
                </>
              );
            })()}
          </tr>
        );
      })}

      {/* ── VISUAL SEPARATOR BETWEEN TEACHER & STUDENTS ATTENDANCE ── */}
      {teacherRows.length > 0 && studentRows.length > 0 && (
        <tr className="select-none" aria-hidden="true">
          {columnVisibility.previous && (
            <td
              colSpan={7}
              className="h-4 bg-slate-200/80 dark:bg-slate-950 border-y border-slate-300 dark:border-slate-800 p-0"
            />
          )}
          <td
            style={nameColStyle}
            className="h-4 sticky left-0 z-20 bg-slate-200 dark:bg-slate-950 border-y border-slate-300 dark:border-slate-800 px-2 py-1 text-[9px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400"
          >
            Students ({nonTeacherCount})
          </td>
          {columnVisibility.daily && monthDates.length > 0 && (
            <td
              colSpan={monthDates.length}
              className="h-4 bg-slate-200/80 dark:bg-slate-950 border-y border-slate-300 dark:border-slate-800 p-0"
            />
          )}
          {columnVisibility.summary && (
            <td
              colSpan={7}
              className="h-4 bg-slate-200/80 dark:bg-slate-950 border-y border-slate-300 dark:border-slate-800 p-0"
            />
          )}
        </tr>
      )}

      {/* ── 2. DEDICATED HOLIDAY ANCHOR ROW (Holds vertical 180° holiday text spanned across all students) ── */}
      {hasAnyHolidaysInMonth && nonTeacherCount > 0 && (
        <tr
          className="h-0 p-0 m-0 border-0 leading-none"
          style={{ height: 0, padding: 0, margin: 0, border: 0 }}
        >
          {columnVisibility.previous && (
            <>
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
            </>
          )}

          {/* Invisible Name Cell for table alignment */}
          <td
            style={{ ...nameColStyle, height: 0, padding: 0 }}
            className="p-0 h-0 border-0 border-transparent leading-none text-[0px] sticky left-0 z-20"
          />

          {/* Daily Date Columns */}
          {columnVisibility.daily &&
            monthDates.map((date) => {
              const sy = selectedMonth.getFullYear();
              const sm = selectedMonth.getMonth();
              const dateObj = new Date(sy, sm, date);
              const fullDate = formatDate(dateObj, "yyyy-MM-dd");
              const dateTitleFmt = formatDate(dateObj, "dd MMM yyyy (EEE)");
              const isHoliday = holidays?.has(fullDate);
              const holidayData = isHoliday ? holidays.get(fullDate) : null;
              const holidayText = holidayData?.holidayText || "Holiday";
              const holidayExtraCount = holidayFlagCounts?.get(fullDate) || 0;

              if (isHoliday) {
                return (
                  <td
                    key={`holiday-anchor-${date}`}
                    rowSpan={nonTeacherCount + 1}
                    title={`Date: ${dateTitleFmt}\nHoliday: ${holidayText}\nCampus Holiday • All Students Exempted${
                      holidayExtraCount > 0
                        ? `\n⚠ ${holidayExtraCount} extra student attendance record(s) found on this holiday`
                        : ""
                    }`}
                    className={`${cell} border text-center relative select-none transition-colors p-0 align-middle ${
                      holidayExtraCount > 0
                        ? "border-rose-400 dark:border-rose-700 bg-rose-100/90 dark:bg-rose-950/70 text-rose-800 dark:text-rose-200 hover:bg-rose-200/80"
                        : "border-rose-200 dark:border-rose-900/60 bg-rose-50/90 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-100/90 dark:hover:bg-rose-900/60"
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
                        className="[writing-mode:vertical-rl] rotate-180 select-none whitespace-nowrap tracking-widest font-black text-[11px] sm:text-xs text-rose-700 dark:text-rose-300 uppercase inline-block drop-shadow-2xs"
                        title={holidayText}
                      >
                        {holidayText || "HOLIDAY"}
                      </span>
                    </div>
                  </td>
                );
              }

              return (
                <td
                  key={`empty-anchor-${date}`}
                  className="p-0 h-0 border-0 border-transparent leading-none text-[0px]"
                  style={{ height: 0, padding: 0 }}
                />
              );
            })}

          {columnVisibility.summary && (
            <>
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
              <td className="p-0 h-0 border-0 border-transparent leading-none text-[0px]" style={{ height: 0, padding: 0 }} />
            </>
          )}
        </tr>
      )}

      {/* ── 3. STUDENT ROWS (Uniform logic for every single student) ── */}
      {studentRows.map(({ student, days, stats }, studentIdx) => {
        const studentUpdating = isStudentUpdating(student.userId);
        const isRowEven = studentIdx % 2 === 0;
        const isRowSelected = selectedStudentId === student.userId;
        const stuFlag = studentFlags?.get(student.userId);
        const stuDocsMap = docsByUserDate?.get(student.userId);

        const rowBgClass = isRowSelected
          ? "bg-indigo-100/95 dark:bg-indigo-900/50 hover:bg-indigo-200/75 dark:hover:bg-indigo-800/60"
          : isRowEven
          ? "bg-white dark:bg-slate-900 hover:bg-indigo-50/70 dark:hover:bg-slate-800/80"
          : "bg-slate-100/60 dark:bg-slate-950 hover:bg-indigo-50/70 dark:hover:bg-slate-800/80";

        const stickyBgClass = isRowSelected
          ? "bg-indigo-200/95 dark:bg-indigo-900/85 text-indigo-950 dark:text-white border-l-4 border-l-indigo-600"
          : isRowEven
          ? "bg-white dark:bg-slate-900 text-slate-900 dark:text-white"
          : "bg-slate-100 dark:bg-slate-950 text-slate-900 dark:text-white";

        const stuFlagTooltip = stuFlag
          ? [
              stuFlag.duplicateCount > 0
                ? `${stuFlag.duplicateCount} duplicate date(s)`
                : null,
              stuFlag.holidayCount > 0
                ? `${stuFlag.holidayCount} holiday entry(s)`
                : null,
            ]
              .filter(Boolean)
              .join(", ") + " — Click to inspect & remove"
          : "";

        return (
          <tr
            key={student.userId || studentIdx}
            className={`transition-colors duration-150 cursor-pointer ${rowBgClass} ${
              studentUpdating ? "opacity-60" : ""
            }`}
            onClick={() => onToggleSelectStudent?.(student.userId)}
            onDoubleClick={() => onOpenStudentAttendanceModal(student)}
            title="Click to highlight row • Double-click to open monthly attendance"
          >
            {/* ── PREVIOUS MONTH STATS ── */}
            {columnVisibility.previous && (
              <>
                <td title="Work Days" className={`${cell} border text-center font-semibold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-slate-900 dark:text-slate-100" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-slate-800 dark:text-slate-200"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-4" />
                  ) : (
                    stats.prevMonthWorkingDays
                  )}
                </td>
                <td title="Physical Present Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-emerald-700 dark:text-emerald-300" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-4" />
                  ) : (
                    stats.prevMonthRawPresent
                  )}
                </td>
                <td title="Absent Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-rose-700 dark:text-rose-300" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30 text-rose-700 dark:text-rose-400"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-4" />
                  ) : (
                    stats.prevMonthAbsentDays
                  )}
                </td>
                <td title="Casual Leaves (CL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-amber-700 dark:text-amber-300" : "border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-3" />
                  ) : (
                    stats.prevMonthCasual
                  )}
                </td>
                <td title="Sick Leaves (SL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-sky-700 dark:text-sky-300" : "border-slate-200 dark:border-slate-800 bg-sky-50/40 dark:bg-sky-950/30 text-sky-700 dark:text-sky-400"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-3" />
                  ) : (
                    stats.prevMonthSick
                  )}
                </td>
                <td title="Special Leaves (SPL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-purple-700 dark:text-purple-300" : "border-slate-200 dark:border-slate-800 bg-purple-50/40 dark:bg-purple-950/30 text-purple-700 dark:text-purple-400"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-3" />
                  ) : (
                    stats.prevMonthSpecial
                  )}
                </td>
                <td title="Previous Percentage" className={`${cell} border text-center font-black text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500" : "border-slate-200 dark:border-slate-800 bg-emerald-50/40 dark:bg-emerald-950/30"}`}>
                  {loadingStats ? (
                    <StatSkeleton width="w-6" />
                  ) : (
                    <span
                      className={
                        isRowSelected
                          ? (Number(stats.prevMonthPercentage) >= 75
                              ? "text-emerald-700 dark:text-emerald-300"
                              : Number(stats.prevMonthPercentage) >= 50
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-rose-700 dark:text-rose-300")
                          : (Number(stats.prevMonthPercentage) >= 75
                              ? "text-emerald-700 dark:text-emerald-400"
                              : Number(stats.prevMonthPercentage) >= 50
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-rose-700 dark:text-rose-400")
                      }
                    >
                      {stats.prevMonthPercentage}%
                    </span>
                  )}
                </td>
              </>
            )}

            {/* ── STUDENT NAME CELL (Sticky) ── */}
            <td style={nameColStyle} className={`${stickyCell} border sticky left-0 z-20 ${stickyBgClass} font-semibold box-border ${isRowSelected ? "border-indigo-300 dark:border-indigo-700 border-y-indigo-500" : "border-slate-200 dark:border-slate-800"}`}>
              <div className="flex items-center gap-1 min-w-0">
                {onToggleSelectStudent && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelectStudent(student.userId);
                    }}
                    title={isRowSelected ? "Unselect row highlight" : "Highlight student row for easy reading"}
                    className={`w-2.5 h-2.5 rounded-full shrink-0 transition cursor-pointer ${
                      isRowSelected
                        ? "bg-indigo-600 ring-2 ring-indigo-400/70"
                        : "bg-slate-300 hover:bg-indigo-500 dark:bg-slate-700 dark:hover:bg-indigo-400"
                    }`}
                  />
                )}
                <div className="flex flex-col flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (onOpenStudentProfile) {
                          onOpenStudentProfile(student);
                        }
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className={`font-bold text-xs truncate leading-snug text-left transition-colors cursor-pointer group/name flex-1 min-w-0 ${
                        isRowSelected
                          ? "text-indigo-950 hover:text-indigo-700 dark:text-white dark:hover:text-indigo-200"
                          : "text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                      }`}
                      title="Click to view student profile details"
                    >
                      <span className={`font-mono font-bold mr-1.5 shrink-0 ${isRowSelected ? "text-indigo-700 dark:text-indigo-300" : "text-slate-500 dark:text-slate-400"}`}>
                        {student.rollNo || student.studentId || student.rollNumber || (studentIdx + 1)}.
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

                    {isRowSelected && onToggleSelectStudent && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSelectStudent(student.userId);
                        }}
                        title="Clear row highlight"
                        className="p-0.5 rounded bg-indigo-900/10 hover:bg-indigo-900/20 text-indigo-800 dark:bg-white/15 dark:hover:bg-white/25 dark:text-white shrink-0 cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    )}

                    <Link
                      to={`/attendance/register/${student.userId}${selectedBatch ? `?batchId=${selectedBatch}` : ""}`}
                      onClick={(e) => e.stopPropagation()}
                      className={`p-0.5 rounded transition shrink-0 ${
                        isRowSelected
                          ? "text-indigo-700 hover:text-indigo-900 hover:bg-indigo-300/60 dark:text-indigo-200 dark:hover:text-white dark:hover:bg-white/15"
                          : "opacity-50 hover:opacity-100 hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-400 hover:text-indigo-600 dark:hover:text-indigo-400"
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

            {/* ── DAILY ATTENDANCE CELLS ── */}
            {columnVisibility.daily &&
              days.map((day) => {
                const cellUpdating = updatingAttendance.get(`${student.userId}-${day.fullDate}`);
                const cellDocs = stuDocsMap?.get(day.fullDate) || [];
                const isDuplicateCell = cellDocs.length > 1;

                // 1. Holiday Date: Handled by dedicated anchor row spanning across all students
                if (day.isHoliday) {
                  return null;
                }

                // 2. Not Enrolled Date (Render bold 'X')
                if (day.isNotEnrolled) {
                  return (
                    <td
                      key={day.date}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        onOpenStudentAttendanceModal(student, day.fullDate);
                      }}
                      className={`${cell} border text-center relative font-black text-xs select-none cursor-pointer ${
                        isRowSelected
                          ? "bg-indigo-100/80 dark:bg-indigo-900/50 text-indigo-400 dark:text-indigo-300 border-indigo-200 dark:border-indigo-700 border-y-indigo-500"
                          : "border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/80 text-slate-400 dark:text-slate-500"
                      } ${isDuplicateCell ? "ring-1 ring-inset ring-rose-500" : ""}`}
                      title={`Student: ${student.userName || 'Student'}\nDate: ${day.dateTitleFmt}\nStatus: Not Enrolled Yet (Enrollment Date: ${day.enrollDateStr})${isDuplicateCell ? `\n⚠ Duplicate: ${cellDocs.length} records` : ""}`}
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

                // 3. Normal Working Day cell
                const rawRecord = day.rawRecord;
                const markedAtStr = rawRecord ? formatAttendanceTime(rawRecord, "hh:mm a") : null;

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

                const stInfo = getStatusInfo(day.status);
                const nativeTooltip = rawRecord
                  ? `Student: ${student.userName || student.name || 'Student'}\nDate: ${day.dateTitleFmt}\nStatus: ${stInfo.label}\nMarked At: ${markedAtStr || 'N/A'}${rawRecord.remarks ? `\nRemarks: ${rawRecord.remarks}` : ''}${rawRecord.source ? `\nSource: ${rawRecord.source}` : ''}${isDuplicateCell ? `\n⚠ Duplicate: ${cellDocs.length} records on this date` : ''}`
                  : `Student: ${student.userName || student.name || 'Student'}\nDate: ${day.dateTitleFmt}\nStatus: ${stInfo.label}`;

                const isTopRow = studentIdx < 2;
                const tooltipPos = isTopRow ? "top-full mt-1.5" : "bottom-full mb-1.5";
                const arrowPos = isTopRow ? "bottom-full border-b-slate-900 dark:border-b-slate-950" : "top-full border-t-slate-900 dark:border-t-slate-950";

                const isPending = rawRecord?.verificationStatus === "PENDING";
                const isRejected = rawRecord?.verificationStatus === "REJECTED";

                return (
                  <td
                    key={day.date}
                    onDoubleClick={(e) => {
                      e.stopPropagation();
                      onOpenStudentAttendanceModal(student, day.fullDate);
                    }}
                    title={`${nativeTooltip}\nClick to highlight row • Double-click to open monthly attendance`}
                    className={`${cell} border text-center relative group cursor-pointer ${
                      isRowSelected
                        ? `border-indigo-200 dark:border-indigo-700 border-y-indigo-500 hover:bg-indigo-200/75 dark:hover:bg-indigo-800/60 ${
                            isDuplicateCell
                              ? "bg-rose-200/80 dark:bg-rose-950/70 ring-1 ring-inset ring-rose-500"
                              : isPending
                              ? "bg-amber-100/80 dark:bg-amber-950/60"
                              : isRejected
                              ? "bg-rose-100/70 dark:bg-rose-950/50"
                              : "bg-indigo-100/90 dark:bg-indigo-900/55"
                          }`
                        : `border-slate-200 dark:border-slate-800 hover:bg-indigo-50/60 dark:hover:bg-slate-800/60 ${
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
                        <LoaderCircle className="h-3.5 w-3.5 animate-spin text-indigo-600 dark:text-indigo-400" />
                      </div>
                    )}

                    {isDuplicateCell && (
                      <span
                        className="absolute top-0.5 left-0.5 px-1 rounded bg-rose-600 text-white text-[8px] font-black leading-tight pointer-events-none"
                        title={`Duplicate: ${cellDocs.length} entries`}
                      >
                        ×{cellDocs.length}
                      </span>
                    )}

                    {isPending && (
                      <>
                        <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping pointer-events-none" />
                        <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-amber-500 pointer-events-none" />
                      </>
                    )}

                    <AttendanceStatusBadge
                      status={day.status}
                      verificationStatus={rawRecord?.verificationStatus}
                      variant="plain"
                    />

                    {/* Hover Tooltip Card */}
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 ${tooltipPos} hidden group-hover:flex flex-col gap-1 z-40 w-48 p-2.5 bg-slate-900/95 dark:bg-slate-950/95 text-white text-[11px] font-medium rounded-xl shadow-2xl border border-slate-700/60 backdrop-blur-md pointer-events-none transition-all duration-150 animate-in fade-in zoom-in-95`}
                    >
                      <div className="flex items-center justify-between gap-1 pb-1 border-b border-slate-800">
                        <span className="font-bold text-slate-300 text-[10px]">{day.dateTitleFmt}</span>
                        <span className={`font-black px-1.5 py-0.5 rounded border text-[9px] uppercase tracking-wider ${stInfo.colorCls}`}>
                          {stInfo.label}
                        </span>
                      </div>

                      {isDuplicateCell && (
                        <div className="bg-rose-500/20 border border-rose-500/40 rounded p-1 text-[10px] text-rose-300 font-bold flex items-center gap-1">
                          <Flag className="w-3 h-3 shrink-0" />
                          <span>Duplicate: {cellDocs.length} entries — double-click to edit</span>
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
                            <div className="text-slate-200 text-[10px] bg-slate-800/80 p-1.5 rounded border border-slate-700/50 mt-0.5 text-left">
                              <span className="text-slate-400 font-semibold block text-[9px]">Remarks:</span>
                              <p className="line-clamp-2">{rawRecord.remarks}</p>
                            </div>
                          )}

                          {rawRecord.source && (
                            <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5">
                              <span>Source:</span>
                              <span className="font-mono text-slate-300 uppercase font-semibold">{rawRecord.source}</span>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="text-slate-400 italic text-[10px] py-0.5">
                          Not marked
                        </div>
                      )}

                      <div className={`absolute left-1/2 -translate-x-1/2 border-4 border-transparent ${arrowPos}`} />
                    </div>
                  </td>
                );
              })}

            {/* ── MONTHLY SUMMARY STATS (Pre-aggregated monthlyAttendanceStats Collection Row) ── */}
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
                  <td title={`Work Days marked so far: ${displayWorkingDays} (Total Calendar Work Days: ${stats.currentMonthWorkingDays})`} className={`${cell} border text-center font-semibold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-slate-900 dark:text-slate-100" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 text-slate-800 dark:text-slate-200"}`}>
                    {displayWorkingDays}
                  </td>
                  <td title="Physical Present Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-emerald-700 dark:text-emerald-300" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 text-emerald-700 dark:text-emerald-400"}`}>
                    {displayRawPresent}
                  </td>
                  <td title="Absent Days" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-rose-700 dark:text-rose-300" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20 text-rose-700 dark:text-rose-400"}`}>
                    {displayAbsentDays}
                  </td>
                  <td title="Casual Leaves (CL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-amber-700 dark:text-amber-300" : "border-slate-200 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-950/20 text-amber-700 dark:text-amber-400"}`}>
                    {displayCasualLeaves}
                  </td>
                  <td title="Sick Leaves (SL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-sky-700 dark:text-sky-300" : "border-slate-200 dark:border-slate-800 bg-sky-50/40 dark:bg-sky-950/20 text-sky-700 dark:text-sky-400"}`}>
                    {displaySickLeaves}
                  </td>
                  <td title="Special Leaves (SPL)" className={`${cell} border text-center font-extrabold text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500 text-purple-700 dark:text-purple-300" : "border-slate-200 dark:border-slate-800 bg-purple-50/40 dark:bg-purple-950/20 text-purple-700 dark:text-purple-400"}`}>
                    {displaySpecialLeaves}
                  </td>
                  <td title="This Month Percentage" className={`${cell} border text-center font-black text-[10px] px-0.5 ${isRowSelected ? "bg-indigo-100/90 dark:bg-indigo-900/55 border-indigo-200 dark:border-indigo-700 border-y-indigo-500" : "border-slate-200 dark:border-slate-800 bg-blue-50/40 dark:bg-blue-950/20"}`}>
                    <span
                      className={
                        isRowSelected
                          ? (Number(displayPercentage) >= 75
                              ? "text-emerald-700 dark:text-emerald-300"
                              : Number(displayPercentage) >= 50
                              ? "text-amber-700 dark:text-amber-300"
                              : "text-rose-700 dark:text-rose-300")
                          : (Number(displayPercentage) >= 75
                              ? "text-emerald-700 dark:text-emerald-400"
                              : Number(displayPercentage) >= 50
                              ? "text-amber-700 dark:text-amber-400"
                              : "text-rose-700 dark:text-rose-400")
                      }
                    >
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
  );
};

export default AttendanceTableBody;
