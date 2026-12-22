/* eslint-disable react/prop-types */
import { memo, useCallback, useEffect, useMemo, useState } from "react";
import AttendanceTableHead from "./AttendanceTableHead";
import AttendanceTableBody from "./AttendanceTableBody";
import AttendanceTableFooter from "./AttendanceTableFooter";
import AttendanceTableSkeleton from "./AttendanceTableSkeleton";
import EmptyState from "./EmptyState";
import { useAttendanceMatrix } from "../hooks/useAttendanceMatrix";

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false,
  );
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(max-width: 639px)");
    const onChange = (e) => setIsMobile(e.matches);
    setIsMobile(mq.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);
  return isMobile;
}

const AttendanceTable = memo(function AttendanceTable({
  students,
  selectedMonth,
  holidays,
  attendanceMap,
  rawAttendanceMap,
  attendanceFlagData,
  selectedStudentId = null,
  onToggleSelectStudent = null,
  currentMonthlyStatsMap,
  calculatePreviousMonthsData,
  formatDate,
  getDaysInMonth,
  onMarkAttendance,
  updatingAttendance,
  isStudentUpdating,
  loading,
  selectedBatch,
  batchStartDate,
  batchEndDate,
  onOpenStudentAttendanceModal,
  onOpenStudentProfile,
  columnVisibility,
  compactView: compactViewProp,
  lowAttendanceOnly = false,
}) {
  const compactView = compactViewProp !== undefined ? compactViewProp : true;
  const isMobile = useIsMobile();

  const monthDates = useMemo(() => {
    const daysInMonth = getDaysInMonth(selectedMonth);
    let start = 1;
    let end = daysInMonth;

    const sy = selectedMonth.getFullYear();
    const sm = selectedMonth.getMonth();

    if (
      batchStartDate &&
      sy === batchStartDate.getFullYear() &&
      sm === batchStartDate.getMonth()
    ) {
      start = batchStartDate.getDate();
    }

    if (
      batchEndDate &&
      sy === batchEndDate.getFullYear() &&
      sm === batchEndDate.getMonth()
    ) {
      end = batchEndDate.getDate();
    }

    const dates = [];
    for (let d = start; d <= end; d++) dates.push(d);
    return dates;
  }, [selectedMonth, getDaysInMonth, batchStartDate, batchEndDate]);

  // Pre-compute matrix once for head, body, and footer
  const matrixData = useAttendanceMatrix({
    students,
    monthDates,
    selectedMonth,
    holidays,
    attendanceMap,
    rawAttendanceMap,
    calculatePreviousMonthsData,
    currentMonthlyStatsMap,
    formatDate,
  });

  // Dynamic Student Name Column Resizing
  const [customNameWidth, setCustomNameWidth] = useState(null);
  const defaultNameWidth = compactView
    ? isMobile
      ? 145
      : 180
    : isMobile
      ? 160
      : 210;
  const nameWidth = customNameWidth !== null ? customNameWidth : defaultNameWidth;

  const handleResizeNameWidth = useCallback((newW) => {
    setCustomNameWidth(Math.max(90, Math.min(450, newW)));
  }, []);

  const handleResetNameWidth = useCallback(() => {
    setCustomNameWidth(null);
  }, []);

  const loadingStudents = loading?.students;
  const loadingAttendance = loading?.attendance;
  const loadingStats = loading?.stats;
  const isFetching = Boolean(loadingStudents || loadingAttendance || loadingStats);

  const getLoadingMessage = () => {
    if (loadingStudents) return "Syncing Students";
    if (loadingAttendance) return "Loading Attendance";
    if (loadingStats) return "Updating Statistics";
    return "Updating";
  };

  if (!selectedBatch) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <EmptyState message="Please select a batch to view attendance." />
      </div>
    );
  }

  if (loadingStudents && (!students || students.length === 0)) {
    return (
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="attendance-scroll relative min-h-0 min-w-0 flex-1 overflow-auto border-t border-slate-300 bg-white dark:border-slate-800 dark:bg-slate-900">
          <div className="sticky top-0 left-0 right-0 z-50 h-0.5 w-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-indigo-500 via-sky-400 to-indigo-500 animate-pulse" />
          </div>
          <AttendanceTableSkeleton
            columnVisibility={columnVisibility}
            compactView={compactView}
            nameWidthProp={nameWidth}
            daysCount={monthDates.length || 30}
          />
        </div>
      </div>
    );
  }

  if (!loadingStudents && (!students || students.length === 0)) {
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center p-8">
        <EmptyState message="No students found in this batch." />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 min-w-0 flex-1 flex-col">
      <div className="attendance-scroll relative min-h-0 min-w-0 flex-1 overflow-auto border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {isFetching && (
          <div className="sticky top-0 left-0 right-0 z-50 h-0.5 w-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-indigo-500 via-sky-400 to-indigo-500 animate-pulse" />
          </div>
        )}

        {isFetching && (
          <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3 py-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 bg-white/95 dark:bg-slate-800/95 backdrop-blur-md rounded-full shadow-lg border border-slate-200 dark:border-slate-700">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500" />
            </span>
            <span>{getLoadingMessage()}...</span>
          </div>
        )}

        {students && students.length > 0 && (
          <div
            className={`transition-opacity duration-150 ${
              isFetching ? "opacity-85" : "opacity-100"
            }`}
          >
            <table className="min-w-full dark:bg-slate-900 text-xs border-separate border-spacing-0">
              <AttendanceTableHead
                dayMeta={matrixData.dayMeta}
                monthDates={monthDates}
                selectedMonth={selectedMonth}
                holidays={holidays}
                attendanceMap={attendanceMap}
                markedDatesSet={matrixData.markedDatesSet}
                formatDate={formatDate}
                onMarkAttendance={onMarkAttendance}
                loadingAttendance={loadingAttendance}
                columnVisibility={columnVisibility}
                compactView={compactView}
                nameWidthProp={nameWidth}
                onResizeNameWidth={handleResizeNameWidth}
                onResetNameWidth={handleResetNameWidth}
              />
              <AttendanceTableBody
                dayMeta={matrixData.dayMeta}
                attendanceFlagData={attendanceFlagData}
                selectedStudentId={selectedStudentId}
                onToggleSelectStudent={onToggleSelectStudent}
                currentMonthlyStatsMap={currentMonthlyStatsMap}
                updatingAttendance={updatingAttendance}
                isStudentUpdating={isStudentUpdating}
                loadingAttendance={loadingAttendance}
                loadingStats={loadingStats}
                columnVisibility={columnVisibility}
                compactView={compactView}
                nameWidthProp={nameWidth}
                onOpenStudentAttendanceModal={onOpenStudentAttendanceModal}
                onOpenStudentProfile={onOpenStudentProfile}
                matrixData={matrixData}
                selectedBatch={selectedBatch}
                lowAttendanceOnly={lowAttendanceOnly}
              />
              <AttendanceTableFooter
                students={students}
                dayMeta={matrixData.dayMeta}
                monthDates={monthDates}
                selectedMonth={selectedMonth}
                holidays={holidays}
                attendanceMap={attendanceMap}
                formatDate={formatDate}
                dailyColumnTotals={matrixData.dailyColumnTotals}
                groupColumnTotals={matrixData.groupColumnTotals}
                columnVisibility={columnVisibility}
                compactView={compactView}
                nameWidthProp={nameWidth}
              />
            </table>
          </div>
        )}
      </div>
    </div>
  );
});

export default AttendanceTable;
