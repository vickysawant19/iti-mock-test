/* eslint-disable react/prop-types */
import { memo, useMemo } from "react";
import {
  ClipboardList,
  Loader2,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ShieldCheck,
  LayoutList,
  LayoutGrid,
  Clock,
  X,
} from "lucide-react";
import { format, getMonth, getYear, setMonth, setYear } from "date-fns";
import { DEFAULT_VISIBILITY, COLUMN_GROUP_LABELS } from "./ColumnGroupConfig";

const MONTH_NAMES = [
  "Jan","Feb","Mar","Apr","May","Jun",
  "Jul","Aug","Sep","Oct","Nov","Dec",
];

const AttendanceHeader = memo(function AttendanceHeader({
  selectedBatch,
  setSelectedBatch,
  batches = [],
  selectedMonth,
  handlePrevMonth,
  handleNextMonth,
  handleMonthChange,
  loading = {},
  batchStartDate,
  batchEndDate,
  onVerifyStats,
  isVerifyingStats = false,
  pendingCount = 0,
  onOpenVerifyModal,
  columnVisibility = DEFAULT_VISIBILITY,
  setColumnVisibility,
  compactView = true,
  setCompactView,
  selectedStudentName = null,
  onClearSelectedStudent = null,
  lowAttendanceOnly = false,
  onToggleLowAttendance = null,
  lowAttendanceCount = 0,
}) {
  const loadingAttendance = loading?.attendance;
  const loadingStats = loading?.stats;
  const loadingBatch = loading?.batch || loading?.students;
  const isLoading = loadingAttendance || loadingStats;

  const now = new Date();
  const curYear = getYear(now);
  const curMonth = getMonth(now);

  const minYear = batchStartDate ? getYear(batchStartDate) : curYear;
  const minMonth = batchStartDate ? getMonth(batchStartDate) : 0;

  const maxYear = batchEndDate ? getYear(batchEndDate) : curYear;
  const maxMonth = batchEndDate ? getMonth(batchEndDate) : curMonth;

  const activeYear = getYear(selectedMonth);
  const activeMonth = getMonth(selectedMonth);

  const yearOptions = useMemo(() => {
    const yrs = [];
    for (let y = minYear; y <= Math.max(curYear, maxYear); y++) yrs.push(y);
    return yrs;
  }, [minYear, curYear, maxYear]);

  const availableMonths = useMemo(() => {
    return MONTH_NAMES.map((label, index) => ({ label, index })).filter(
      ({ index }) => {
        if (activeYear === minYear && index < minMonth) return false;
        if (activeYear === maxYear && index > maxMonth) return false;
        return true;
      },
    );
  }, [activeYear, minYear, minMonth, maxYear, maxMonth]);

  const navigateTo = (newDate) => {
    handleMonthChange({ target: { value: format(newDate, "yyyy-MM") } });
  };

  const onMonthSelect = (monthIndex) => {
    let d = setMonth(new Date(selectedMonth), monthIndex);
    if (batchStartDate && d < batchStartDate) d = new Date(batchStartDate);
    const maxDate = batchEndDate || now;
    if (d > maxDate) d = new Date(maxDate);
    navigateTo(d);
  };

  const onYearSelect = (year) => {
    let month = activeMonth;
    if (year === minYear && month < minMonth) month = minMonth;
    if (year === maxYear && month > maxMonth) month = maxMonth;
    let d = setYear(setMonth(new Date(selectedMonth), month), year);
    if (batchStartDate && d < batchStartDate) d = new Date(batchStartDate);
    const maxDate = batchEndDate || now;
    if (d > maxDate) d = new Date(maxDate);
    navigateTo(d);
  };

  const isAtMin = activeYear === minYear && activeMonth <= minMonth;
  const isAtMax = activeYear === maxYear && activeMonth >= maxMonth;

  const toggleGroup = (group) => {
    if (setColumnVisibility) {
      setColumnVisibility((prev) => ({ ...prev, [group]: !prev[group] }));
    }
  };

  return (
    <div className="relative shrink-0 overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-700 px-2.5 py-2 text-white shadow-xs border-b border-blue-400/30 dark:border-indigo-500/20 dark:from-slate-950 dark:via-indigo-950/90 dark:to-slate-950 sm:px-3 sm:py-2">
      <div className="relative z-10 flex flex-col gap-1.5">
        {/* Top Row: Title (sm+), Batch, Month Nav, Actions */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 sm:gap-2">
          <div className="hidden sm:flex items-center gap-1.5 shrink-0">
            <ClipboardList className="h-4 w-4 text-white/90" />
            <span className="font-extrabold text-xs sm:text-sm tracking-tight whitespace-nowrap">
              Register
            </span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-2 flex-1 min-w-0 sm:justify-end w-full sm:w-auto">
            {/* Batch Selector */}
            <div className="relative w-full sm:w-[210px] xl:w-[240px]">
              <select
                id="batch-select"
                value={selectedBatch}
                onChange={(e) => setSelectedBatch(e.target.value)}
                disabled={loadingBatch}
                className="w-full px-2.5 py-1 text-xs font-bold bg-white/20 dark:bg-slate-900/80 text-white border border-white/30 dark:border-slate-700 rounded-lg focus:outline-none focus:ring-1 focus:ring-amber-300 transition-colors disabled:opacity-50 appearance-none pr-6 cursor-pointer truncate"
              >
                <option value="" className="text-slate-900 dark:text-slate-100">
                  Select Batch
                </option>
                {batches.map((batch) => (
                  <option
                    key={batch.$id}
                    value={batch.$id}
                    className="text-slate-900 dark:text-slate-100"
                  >
                    {batch.BatchName}
                  </option>
                ))}
              </select>
              <div className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-white/80">
                {loadingBatch ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-white" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5 text-white/90" />
                )}
              </div>
            </div>

            {/* Month Picker + Pending + Verify Stats stay on one clean row on mobile */}
            <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto">
              {/* Month & Year Navigator */}
              <div
                className={`flex items-center gap-0.5 bg-black/20 dark:bg-slate-900/70 p-0.5 rounded-lg border transition-colors shrink-0 ${
                  isLoading
                    ? "border-amber-300/60"
                    : "border-white/25 dark:border-slate-800"
                }`}
              >
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  disabled={isLoading || isAtMin}
                  className="p-1 rounded-md bg-white/15 hover:bg-white/25 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors disabled:opacity-30 cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>

                <div className="flex items-center">
                  <div className="relative">
                    <select
                      id="register-month-select"
                      value={activeMonth}
                      disabled={isLoading}
                      onChange={(e) => onMonthSelect(Number(e.target.value))}
                      className="bg-transparent text-white font-extrabold text-xs px-1.5 py-0.5 focus:outline-none cursor-pointer appearance-none pr-4"
                    >
                      {availableMonths.map(({ label, index }) => (
                        <option
                          key={label}
                          value={index}
                          className="text-slate-900 dark:text-slate-100"
                        >
                          {label}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-3 w-3 text-white/70" />
                  </div>

                  <div className="relative">
                    <select
                      id="register-year-select"
                      value={activeYear}
                      disabled={isLoading}
                      onChange={(e) => onYearSelect(Number(e.target.value))}
                      className="bg-transparent text-white font-extrabold text-xs px-1 py-0.5 focus:outline-none cursor-pointer appearance-none pr-4"
                    >
                      {yearOptions.map((y) => (
                        <option
                          key={y}
                          value={y}
                          className="text-slate-900 dark:text-slate-100"
                        >
                          {y}
                        </option>
                      ))}
                    </select>
                    <ChevronDown className="pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 h-3 w-3 text-white/70" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleNextMonth}
                  disabled={isLoading || isAtMax}
                  className="p-1 rounded-md bg-white/15 hover:bg-white/25 dark:bg-slate-800 dark:hover:bg-slate-700 text-white transition-colors disabled:opacity-30 cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {/* Single Pending Requests Button (no mobile duplicate) */}
                {typeof onOpenVerifyModal === "function" && (
                  <button
                    type="button"
                    onClick={onOpenVerifyModal}
                    className={`relative inline-flex px-2 py-1 text-[11px] font-black rounded-lg transition-colors items-center gap-1 shadow-xs cursor-pointer shrink-0 border whitespace-nowrap ${
                      pendingCount > 0
                        ? "bg-amber-300 hover:bg-amber-200 text-amber-950 border-amber-200"
                        : "bg-white/15 hover:bg-white/25 text-white border-white/25 dark:bg-slate-800 dark:hover:bg-slate-700 dark:border-slate-700"
                    }`}
                    title={
                      pendingCount > 0
                        ? `${pendingCount} attendance request(s) awaiting verification`
                        : "Verify student attendance requests (0 pending)"
                    }
                  >
                    {pendingCount > 0 && (
                      <span className="h-1.5 w-1.5 rounded-full bg-rose-600 animate-ping" />
                    )}
                    <Clock className={`w-3.5 h-3.5 ${pendingCount > 0 ? "text-amber-950" : "text-white"}`} />
                    <span className="hidden sm:inline">
                      {pendingCount > 0 ? `${pendingCount} Pending` : "Requests (0)"}
                    </span>
                    <span className="sm:hidden">{pendingCount}</span>
                  </button>
                )}

                {/* Single Verify Stats Button */}
                {typeof onVerifyStats === "function" && (
                  <button
                    type="button"
                    onClick={onVerifyStats}
                    disabled={isLoading || isVerifyingStats || !selectedBatch}
                    className="inline-flex px-2 py-1 text-[11px] font-black bg-amber-400 hover:bg-amber-300 active:scale-95 text-amber-950 rounded-lg transition-colors items-center gap-1 shadow-xs disabled:opacity-40 cursor-pointer shrink-0 border border-amber-300/60 whitespace-nowrap"
                    title="Audit and verify monthly attendance statistics"
                  >
                    {isVerifyingStats ? (
                      <>
                        <Loader2 className="w-3 h-3 animate-spin text-amber-950" />
                        <span className="hidden sm:inline">Auditing...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5 text-amber-950" />
                        <span className="hidden sm:inline">Verify Stats</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Integrated Controls Strip */}
        <div className="flex items-center justify-between gap-1.5 bg-black/15 dark:bg-slate-900/50 rounded-lg py-1 px-2 pr-2.5 border border-white/15 dark:border-slate-800 text-[11px] overflow-x-auto no-scrollbar sm:flex-wrap">
          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 sm:flex-wrap">
            <span className="font-bold text-white/75 uppercase tracking-wider text-[10px]">
              Show:
            </span>
            {Object.entries(COLUMN_GROUP_LABELS).map(([group, label]) => (
              <button
                key={group}
                type="button"
                onClick={() => toggleGroup(group)}
                className={`px-1.5 sm:px-2 py-0.5 font-bold rounded-md border transition-colors cursor-pointer text-[11px] whitespace-nowrap shrink-0 ${
                  columnVisibility && columnVisibility[group]
                    ? "bg-white text-indigo-700 border-white shadow-2xs dark:bg-indigo-500 dark:text-white dark:border-indigo-400"
                    : "bg-white/10 dark:bg-slate-800/80 text-white/80 border-white/20 dark:border-slate-700 hover:bg-white/20 dark:hover:bg-slate-700"
                }`}
              >
                {label}
              </button>
            ))}

            {typeof onToggleLowAttendance === "function" && (
              <button
                type="button"
                onClick={onToggleLowAttendance}
                title="Show only students below 80% attendance this month"
                className={`px-1.5 sm:px-2 py-0.5 font-bold rounded-md border transition-colors cursor-pointer text-[11px] whitespace-nowrap shrink-0 tabular-nums ${
                  lowAttendanceOnly
                    ? "bg-rose-500 text-white border-rose-400 shadow-2xs"
                    : "bg-white/10 dark:bg-slate-800/80 text-white/90 border-white/20 dark:border-slate-700 hover:bg-white/20 dark:hover:bg-slate-700"
                }`}
              >
                {lowAttendanceCount > 0 ? `<80% (${lowAttendanceCount})` : "<80%"}
              </button>
            )}

            {selectedStudentName && onClearSelectedStudent && (
              <button
                type="button"
                onClick={onClearSelectedStudent}
                className="ml-0.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/95 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-700 text-[10px] font-bold hover:bg-white cursor-pointer max-w-[200px] shrink-0"
                title="Clear highlighted row"
              >
                <span className="truncate">Row: {selectedStudentName}</span>
                <X className="w-3 h-3 shrink-0" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setCompactView && setCompactView((v) => !v)}
            title={compactView ? "Switch to comfortable spacing" : "Switch to compact spacing"}
            className={`px-1.5 sm:px-2 py-0.5 font-bold rounded-md border transition-colors cursor-pointer flex items-center gap-1 text-[11px] shrink-0 whitespace-nowrap ${
              compactView
                ? "bg-amber-400 text-amber-950 border-amber-300 shadow-2xs"
                : "bg-white/15 text-white border-white/25 hover:bg-white/25"
            }`}
          >
            {compactView ? (
              <>
                <LayoutList className="h-3 w-3" /> Compact
              </>
            ) : (
              <>
                <LayoutGrid className="h-3 w-3" /> Comfort
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
});

export default AttendanceHeader;
