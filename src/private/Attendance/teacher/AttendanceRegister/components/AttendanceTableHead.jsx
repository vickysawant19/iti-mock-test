/* eslint-disable react/prop-types */
import { memo, useEffect, useRef, useState } from "react";

const AttendanceTableHead = memo(function AttendanceTableHead({
  dayMeta = [],
  monthDates = [],
  selectedMonth,
  holidays,
  attendanceMap,
  markedDatesSet = null,
  formatDate,
  onMarkAttendance,
  loadingAttendance,
  columnVisibility = { previous: true, daily: true, summary: true },
  compactView = false,
  nameWidthProp,
  onResizeNameWidth,
  onResetNameWidth,
}) {
  const cell = compactView ? "py-1 px-1 text-[11px]" : "py-2 px-2 text-xs";
  const stickyCell = compactView
    ? "py-1 px-1.5 text-xs"
    : "py-2 px-2 sm:px-3 text-xs sm:text-sm";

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

  // Measure actual sticky row heights so row 2 & row 3 never drift/overlap on zoom or font changes
  const groupRowRef = useRef(null);
  const dateRowRef = useRef(null);
  const rafResizeRef = useRef(null);
  const [stickyOffsets, setStickyOffsets] = useState({
    dateRowTop: compactView ? 26 : 34,
    markRowTop: compactView ? 54 : 80,
  });

  useEffect(() => {
    const fallbackGroup = compactView ? 26 : 34;
    const fallbackDate = compactView ? 28 : 46;

    const measure = () => {
      const gh = groupRowRef.current?.getBoundingClientRect().height || fallbackGroup;
      const dh = dateRowRef.current?.getBoundingClientRect().height || fallbackDate;
      const nextDateTop = Math.round(gh * 10) / 10;
      const nextMarkTop = Math.round((gh + dh) * 10) / 10;
      setStickyOffsets((prev) =>
        prev.dateRowTop === nextDateTop && prev.markRowTop === nextMarkTop
          ? prev
          : { dateRowTop: nextDateTop, markRowTop: nextMarkTop },
      );
    };

    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    if (groupRowRef.current) ro.observe(groupRowRef.current);
    if (dateRowRef.current) ro.observe(dateRowRef.current);
    return () => ro.disconnect();
  }, [compactView, columnVisibility]);

  useEffect(() => {
    return () => {
      if (rafResizeRef.current) cancelAnimationFrame(rafResizeRef.current);
    };
  }, []);

  const scheduleResize = (newW) => {
    if (!onResizeNameWidth) return;
    if (rafResizeRef.current) cancelAnimationFrame(rafResizeRef.current);
    rafResizeRef.current = requestAnimationFrame(() => {
      onResizeNameWidth(newW);
    });
  };

  const handleMouseDown = (e) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startW = nameWidth;

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      scheduleResize(Math.max(90, Math.min(450, startW + deltaX)));
    };

    const onMouseUp = () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };

    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
  };

  const handleTouchStart = (e) => {
    e.stopPropagation();
    if (!e.touches || e.touches.length === 0) return;
    const startX = e.touches[0].clientX;
    const startW = nameWidth;

    const onTouchMove = (moveEvent) => {
      if (!moveEvent.touches || moveEvent.touches.length === 0) return;
      const deltaX = moveEvent.touches[0].clientX - startX;
      scheduleResize(Math.max(90, Math.min(450, startW + deltaX)));
    };

    const onTouchEnd = () => {
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onTouchEnd);
    };

    window.addEventListener("touchmove", onTouchMove);
    window.addEventListener("touchend", onTouchEnd);
  };

  // Use precomputed dayMeta when provided (fallback keeps standalone safety)
  const resolvedDays =
    dayMeta && dayMeta.length > 0
      ? dayMeta
      : monthDates.map((date) => {
          const dateObj = new Date(
            selectedMonth.getFullYear(),
            selectedMonth.getMonth(),
            date,
          );
          const fullDate = formatDate(dateObj, "yyyy-MM-dd");
          return {
            date,
            dateObj,
            fullDate,
            dayShort: formatDate(dateObj, "EEE"),
            isHoliday: holidays?.has(fullDate) || false,
            holidayData: holidays?.get(fullDate) || null,
            holidayText: holidays?.get(fullDate)?.holidayText || "Holiday",
            isSunday: dateObj.getDay() === 0,
            isFuture: fullDate > formatDate(new Date(), "yyyy-MM-dd"),
          };
        });

  const monthLabel = formatDate(
    selectedMonth,
    compactView ? "MMM yy" : "MMMM yyyy",
  );

  const dailyCount = columnVisibility.daily ? resolvedDays.length : 0;
  const prevCount = columnVisibility.previous ? 7 : 0;
  const summaryCount = columnVisibility.summary ? 7 : 0;

  const hasRecordsForDate = (fullDate) => {
    if (markedDatesSet) return markedDatesSet.has(fullDate);
    if (!attendanceMap || attendanceMap.size === 0) return false;
    for (const inner of attendanceMap.values()) {
      if (inner && inner.has(fullDate) && inner.get(fullDate)) return true;
    }
    return false;
  };

  return (
    <thead className="text-white select-none">
      {/* ROW 1 – Column Group Labels */}
      <tr
        ref={groupRowRef}
        className="sticky top-0 z-40 bg-indigo-800 dark:bg-slate-950"
      >
        {columnVisibility.previous && (
          <th
            colSpan={prevCount}
            className={`${cell} border-b border-r border-emerald-600/80 dark:border-emerald-900 bg-emerald-700 dark:bg-emerald-950 text-[11px] font-bold text-center tracking-wide`}
            scope="colgroup"
          >
            {compactView ? "Prev Month" : "Previous Month Stats"}
          </th>
        )}

        <th
          colSpan={1}
          style={nameColStyle}
          className={`${stickyCell} sticky left-0 z-50 border-b border-r border-indigo-600/80 dark:border-slate-800 bg-indigo-800 dark:bg-slate-950 text-[11px] font-bold text-left tracking-wide shadow-[4px_0_10px_-2px_rgba(0,0,0,0.16)] box-border`}
          scope="colgroup"
        >
          {compactView ? "Student Info" : "Student Register Roster"}
        </th>

        {columnVisibility.daily && (
          <th
            colSpan={dailyCount}
            className={`${cell} border-b border-r border-sky-600/80 dark:border-sky-900 bg-sky-700 dark:bg-sky-950 text-[11px] font-bold text-left sm:text-center tracking-wide`}
            scope="colgroup"
          >
            <span
              className="sticky inline-block whitespace-nowrap px-1.5"
              style={{ left: `${nameWidth + 6}px` }}
            >
              {compactView
                ? `Daily · ${monthLabel}`
                : `Daily Attendance — ${monthLabel}`}
            </span>
          </th>
        )}

        {columnVisibility.summary && (
          <th
            colSpan={summaryCount}
            className={`${cell} border-b border-blue-600/80 dark:border-blue-900 bg-blue-700 dark:bg-blue-950 text-[11px] font-bold text-center tracking-wide`}
            scope="colgroup"
          >
            {compactView ? "This Month" : "Monthly Summary"}
          </th>
        )}
      </tr>

      {/* ROW 2 – Date Numbers & Column Headers */}
      <tr
        ref={dateRowRef}
        className="sticky z-40 bg-indigo-700 dark:bg-slate-900"
        style={{ top: stickyOffsets.dateRowTop }}
      >
        {columnVisibility.previous && (
          <>
            <th rowSpan={2} scope="col" title="Previous Month Working Days" className={`${cell} border-b border-r border-emerald-500/40 dark:border-emerald-900/60 bg-emerald-600 dark:bg-emerald-900/80 font-semibold text-[10px] w-9 min-w-9 text-center px-0.5`}>Work</th>
            <th rowSpan={2} scope="col" title="Previous Month Present Days" className={`${cell} border-b border-r border-emerald-500/40 dark:border-emerald-900/60 bg-emerald-600 dark:bg-emerald-900/80 font-semibold text-[10px] w-9 min-w-9 text-center px-0.5`}>Pres</th>
            <th rowSpan={2} scope="col" title="Previous Month Absent Days" className={`${cell} border-b border-r border-emerald-500/40 dark:border-emerald-900/60 bg-emerald-600 dark:bg-emerald-900/80 font-semibold text-[10px] w-9 min-w-9 text-center px-0.5`}>Abs</th>
            <th rowSpan={2} scope="col" title="Previous Month Casual Leaves (CL)" className={`${cell} border-b border-r border-amber-500/40 dark:border-amber-900/60 bg-amber-600 dark:bg-amber-900/80 font-semibold text-[10px] w-8 min-w-8 text-center px-0.5`}>CL</th>
            <th rowSpan={2} scope="col" title="Previous Month Sick Leaves (SL)" className={`${cell} border-b border-r border-sky-500/40 dark:border-sky-900/60 bg-sky-600 dark:bg-sky-900/80 font-semibold text-[10px] w-8 min-w-8 text-center px-0.5`}>SL</th>
            <th rowSpan={2} scope="col" title="Previous Month Special Leaves (SPL)" className={`${cell} border-b border-r border-purple-500/40 dark:border-purple-900/60 bg-purple-600 dark:bg-purple-900/80 font-semibold text-[10px] w-8 min-w-8 text-center px-0.5`}>SPL</th>
            <th rowSpan={2} scope="col" title="Previous Month Attendance Percentage" className={`${cell} border-b border-r border-emerald-500/40 dark:border-emerald-900/60 bg-emerald-600 dark:bg-emerald-900/80 font-semibold text-[10px] w-11 min-w-11 text-center px-0.5`}>Prev %</th>
          </>
        )}

        <th
          rowSpan={2}
          scope="col"
          style={nameColStyle}
          className={`${stickyCell} sticky left-0 z-50 border-b border-r border-indigo-600/80 dark:border-slate-700 bg-indigo-700 dark:bg-slate-900 font-bold text-left text-xs sm:text-sm box-border group/colheader overflow-visible select-none shadow-[4px_0_10px_-2px_rgba(0,0,0,0.16)]`}
        >
          <div className="flex items-center justify-between gap-1 pr-2">
            <span className="truncate">Student Name</span>
          </div>

          <div
            className="absolute right-0 top-0 bottom-0 w-3 cursor-col-resize flex items-center justify-center group/resizer hover:bg-amber-400/60 active:bg-amber-500 z-50 select-none touch-none"
            onMouseDown={handleMouseDown}
            onTouchStart={handleTouchStart}
            onDoubleClick={onResetNameWidth}
            title="Drag left/right to resize Student Name column width (Double click to reset)"
          >
            <div className="w-0.5 h-5 rounded-full bg-white/40 group-hover/resizer:bg-white transition-colors" />
          </div>
        </th>

        {columnVisibility.daily &&
          resolvedDays.map((d) => {
            const holidayLabel =
              d.holidayData?.holidayText || (d.isSunday ? "Sunday" : "Holiday");
            return (
              <th
                key={d.date}
                scope="col"
                title={`${d.dayShort}, ${d.dateTitleFmt || d.fullDate}${
                  d.isHoliday || d.isSunday ? ` · ${holidayLabel}` : ""
                }`}
                className={`${compactView ? "py-0.5 px-0.5" : "py-1.5 px-1"} border-b border-r ${
                  d.isHoliday || d.isSunday
                    ? "bg-rose-600 border-rose-500/80 dark:bg-rose-950 dark:border-rose-800"
                    : "bg-sky-600 border-sky-500/80 dark:bg-sky-950 dark:border-sky-800"
                } w-9 min-w-9 text-center`}
              >
                <div className="text-center leading-none">
                  <div className="font-bold text-xs sm:text-[13px] tabular-nums">{d.date}</div>
                  <div className="text-[9px] font-medium opacity-85 mt-0.5">{d.dayShort}</div>
                </div>
              </th>
            );
          })}

        {columnVisibility.summary && (
          <>
            <th rowSpan={2} scope="col" title="This Month Working Days" className={`${cell} border-b border-r border-blue-500/40 dark:border-blue-900/60 bg-blue-600 dark:bg-blue-900/80 font-semibold text-[10px] w-9 min-w-9 text-center px-0.5`}>Work</th>
            <th rowSpan={2} scope="col" title="This Month Present Days" className={`${cell} border-b border-r border-blue-500/40 dark:border-blue-900/60 bg-blue-600 dark:bg-blue-900/80 font-semibold text-[10px] w-9 min-w-9 text-center px-0.5`}>Pres</th>
            <th rowSpan={2} scope="col" title="This Month Absent Days" className={`${cell} border-b border-r border-blue-500/40 dark:border-blue-900/60 bg-blue-600 dark:bg-blue-900/80 font-semibold text-[10px] w-9 min-w-9 text-center px-0.5`}>Abs</th>
            <th rowSpan={2} scope="col" title="This Month Casual Leaves (CL)" className={`${cell} border-b border-r border-amber-500/40 dark:border-amber-900/60 bg-amber-600 dark:bg-amber-900/80 font-semibold text-[10px] w-8 min-w-8 text-center px-0.5`}>CL</th>
            <th rowSpan={2} scope="col" title="This Month Sick Leaves (SL)" className={`${cell} border-b border-r border-sky-500/40 dark:border-sky-900/60 bg-sky-600 dark:bg-sky-900/80 font-semibold text-[10px] w-8 min-w-8 text-center px-0.5`}>SL</th>
            <th rowSpan={2} scope="col" title="This Month Special Leaves (SPL)" className={`${cell} border-b border-r border-purple-500/40 dark:border-purple-900/60 bg-purple-600 dark:bg-purple-900/80 font-semibold text-[10px] w-8 min-w-8 text-center px-0.5`}>SPL</th>
            <th rowSpan={2} scope="col" title="This Month Attendance Percentage" className={`${cell} border-b border-blue-500/40 dark:border-blue-900/60 bg-blue-600 dark:bg-blue-900/80 font-semibold text-[10px] w-11 min-w-11 text-center px-0.5`}>Pct %</th>
          </>
        )}
      </tr>

      {/* ROW 3 – Mark / Edit Attendance Buttons (Daily Columns Only) */}
      <tr
        className="sticky z-30 bg-sky-600 dark:bg-slate-900"
        style={{ top: stickyOffsets.markRowTop }}
      >
        {columnVisibility.daily &&
          resolvedDays.map((d) => {
            const hasRecords = hasRecordsForDate(d.fullDate);

            return (
              <th
                key={`mark-${d.date}`}
                scope="col"
                className={`${compactView ? "py-0.5 px-0.5" : "py-1 px-0.5"} border-b border-r ${
                  d.isHoliday || d.isSunday
                    ? "bg-rose-600 border-rose-500/80 dark:bg-rose-950 dark:border-rose-800"
                    : "bg-sky-600 border-sky-500/80 dark:bg-sky-950 dark:border-sky-800"
                } text-center`}
              >
                <button
                  type="button"
                  disabled={loadingAttendance}
                  onClick={() => onMarkAttendance(d.fullDate)}
                  title={
                    d.isFuture
                      ? "Mark Holiday (Attendance blocked)"
                      : hasRecords
                      ? "Edit / Clear Attendance or Holiday"
                      : "Mark Attendance / Holiday"
                  }
                  className={`w-full px-0.5 py-0.5 text-[9px] sm:text-[10px] font-bold rounded transition-colors border disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${
                    hasRecords
                      ? "bg-sky-50 dark:bg-slate-800 text-sky-900 dark:text-sky-200 border-sky-300 dark:border-sky-600 hover:bg-sky-100 dark:hover:bg-slate-700"
                      : "bg-white dark:bg-slate-800 text-sky-800 dark:text-sky-300 border-sky-200 dark:border-slate-600 hover:bg-sky-50 dark:hover:bg-slate-700"
                  }`}
                >
                  {hasRecords ? "Edit" : "Mark"}
                </button>
              </th>
            );
          })}
      </tr>
    </thead>
  );
});

export default AttendanceTableHead;
