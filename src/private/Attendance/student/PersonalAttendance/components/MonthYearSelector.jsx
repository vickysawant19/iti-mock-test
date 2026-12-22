/* eslint-disable react/prop-types */
import React, { useMemo } from "react";
import { format, getMonth, getYear, parseISO, setMonth, setYear } from "date-fns";
import { ChevronLeft, ChevronRight, ChevronDown, RotateCcw } from "lucide-react";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const parseLocalDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  const str = String(value).trim();
  if (!str) return null;
  const d = /^\d{4}-\d{2}-\d{2}/.test(str) ? parseISO(str) : new Date(str);
  return Number.isNaN(d.getTime()) ? null : d;
};

const MonthYearSelector = React.memo(({
  selectedDate,
  setSelectedDate,
  handleMonthChange,
  enrollmentDate,
  batchStartDate,
  profileEnrolledAt,
}) => {
  const activeDate = selectedDate instanceof Date && !Number.isNaN(selectedDate.getTime())
    ? selectedDate
    : new Date();
  const activeMonth = getMonth(activeDate);
  const activeYear = getYear(activeDate);

  const now = useMemo(() => new Date(), []);
  const maxYear = now.getFullYear();
  const maxMonth = getMonth(now);
  const isViewingCurrentMonth = activeYear === maxYear && activeMonth === maxMonth;

  const { minYear, minMonth } = useMemo(() => {
    const candidates = [];
    const enrollObj = parseLocalDate(enrollmentDate);
    if (enrollObj) {
      candidates.push(enrollObj);
    } else {
      const batchObj = parseLocalDate(batchStartDate);
      const profileObj = parseLocalDate(profileEnrolledAt);
      if (batchObj) candidates.push(batchObj);
      if (profileObj) candidates.push(profileObj);
    }
    if (!candidates.length) {
      const fallback = new Date();
      fallback.setFullYear(fallback.getFullYear() - 3);
      return { minYear: fallback.getFullYear(), minMonth: 0 };
    }
    const earliest = new Date(Math.min(...candidates.map((d) => d.getTime())));
    return { minYear: earliest.getFullYear(), minMonth: earliest.getMonth() };
  }, [enrollmentDate, batchStartDate, profileEnrolledAt]);

  const availableMonths = useMemo(() => {
    return MONTHS.map((label, index) => ({ label, index })).filter(({ index }) => {
      if (activeYear === minYear && index < minMonth) return false;
      if (activeYear === maxYear && index > maxMonth) return false;
      return true;
    });
  }, [activeYear, minYear, minMonth, maxYear, maxMonth]);

  const yearOptions = useMemo(() => {
    const years = [];
    for (let y = minYear; y <= maxYear; y++) years.push(y);
    return years;
  }, [minYear, maxYear]);

  const isAtMin = activeYear === minYear && activeMonth <= minMonth;
  const isAtMax = activeYear === maxYear && activeMonth >= maxMonth;

  const navigateMonth = (offset) => {
    let nextDate = new Date(activeDate.getFullYear(), activeDate.getMonth() + offset, 1);
    const today = new Date();
    if (nextDate > today) nextDate = today;
    const minBound = new Date(minYear, minMonth, 1);
    if (nextDate < minBound) nextDate = minBound;
    handleMonthChange(nextDate);
    setSelectedDate(nextDate);
  };

  const handleMonthSelect = (monthIndex) => {
    const nextDate = setMonth(new Date(activeDate.getFullYear(), activeDate.getMonth(), 1), monthIndex);
    const today = new Date();
    const clamped = nextDate > today ? today : nextDate;
    handleMonthChange(clamped);
    setSelectedDate(clamped);
  };

  const handleYearSelect = (newYear) => {
    let month = activeMonth;
    if (newYear === minYear && month < minMonth) month = minMonth;
    if (newYear === maxYear && month > maxMonth) month = maxMonth;
    const nextDate = setYear(setMonth(new Date(activeDate.getFullYear(), activeDate.getMonth(), 1), month), newYear);
    const today = new Date();
    const clamped = nextDate > today ? today : nextDate;
    handleMonthChange(clamped);
    setSelectedDate(clamped);
  };

  const handleJumpToday = () => {
    const today = new Date();
    handleMonthChange(today);
    setSelectedDate(today);
  };

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <button
        type="button"
        onClick={() => navigateMonth(-1)}
        disabled={isAtMin}
        aria-label="Previous month"
        title="Previous month"
        className="flex items-center justify-center w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors active:scale-95 flex-shrink-0 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <ChevronLeft className="w-4 h-4" />
      </button>

      <div className="relative">
        <select
          id="attendance-month-select"
          aria-label="Select month"
          value={activeMonth}
          onChange={(e) => handleMonthSelect(Number(e.target.value))}
          className="appearance-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold text-xs px-3 py-1.5 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
        >
          {availableMonths.map(({ label, index }) => (
            <option key={index} value={index}>
              {label}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      </div>

      <div className="relative">
        <select
          id="attendance-year-select"
          aria-label="Select year"
          value={activeYear}
          onChange={(e) => handleYearSelect(Number(e.target.value))}
          className="appearance-none bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-semibold text-xs px-3 py-1.5 pr-7 rounded-lg border border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 cursor-pointer"
        >
          {yearOptions.map((year) => (
            <option key={year} value={year}>
              {year}
            </option>
          ))}
        </select>
        <ChevronDown className="w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
      </div>

      <button
        type="button"
        onClick={() => navigateMonth(1)}
        disabled={isAtMax}
        aria-label="Next month"
        title="Next month"
        className="flex items-center justify-center w-8 h-8 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors active:scale-95 flex-shrink-0 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
      >
        <ChevronRight className="w-4 h-4" />
      </button>

      {!isViewingCurrentMonth && (
        <button
          type="button"
          onClick={handleJumpToday}
          title={`Jump to ${format(now, "MMMM yyyy")}`}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-indigo-50 hover:bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
        >
          <RotateCcw className="w-3 h-3" />
          <span>Today</span>
        </button>
      )}
    </div>
  );
});

MonthYearSelector.displayName = "MonthYearSelector";

export default MonthYearSelector;
