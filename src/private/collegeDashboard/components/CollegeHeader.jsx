import React from "react";
import {
  Building2,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  Check,
  Download,
  RefreshCw,
  Star,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

const CollegeHeader = React.memo(function CollegeHeader({
  selectedCollege,
  colleges = [],
  onSelectCollege,
  isAdmin,
  activeBatchName,
  viewPeriod,
  onChangeViewPeriod,
  selectedDate,
  todayStr,
  isSelectedDateToday,
  onChangeDate,
  onStepDate,
  selectedMonth,
  currentMonthStr,
  isSelectedMonthCurrent,
  onChangeMonth,
  onStepMonth,
  formattedDisplayPeriod,
  onRefresh,
  isRefreshing,
  loadingStats,
  onExportCsv,
  canExport,
  onCopySummary,
  copiedSummary,
}) {
  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-4 sm:p-5">
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        {/* Left: College Identity & Title */}
        <div className="space-y-1.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70 truncate max-w-[260px]">
              <Building2 size={12} className="shrink-0" />
              <span className="truncate">
                {selectedCollege?.collageName || "College"}
              </span>
            </span>

            {activeBatchName && (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/70">
                <Star size={11} className="fill-amber-500 text-amber-500 shrink-0" />
                <span className="truncate max-w-[160px]">{activeBatchName}</span>
              </span>
            )}

            {viewPeriod === "daily" && isSelectedDateToday && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/70">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Live
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
              College Attendance
            </h1>
            <span className="text-xs sm:text-sm font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
              <CalendarDays size={13} className="text-slate-400" />
              {formattedDisplayPeriod}
            </span>
          </div>
        </div>

        {/* Right: Period Toggle, Date/Month Stepper, College Switcher, Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Daily / Monthly Toggle */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 p-1 rounded-xl border border-slate-200/80 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onChangeViewPeriod("daily")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewPeriod === "daily"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Daily
            </button>
            <button
              type="button"
              onClick={() => onChangeViewPeriod("monthly")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                viewPeriod === "monthly"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
              }`}
            >
              Monthly
            </button>
          </div>

          {/* Date or Month Stepper */}
          {viewPeriod === "daily" ? (
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onStepDate(-1)}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition"
                title="Previous Day"
                aria-label="Previous Day"
              >
                <ChevronLeft size={15} />
              </button>
              <input
                type="date"
                value={selectedDate}
                max={todayStr}
                onChange={(e) => e.target.value && onChangeDate(e.target.value)}
                className="bg-transparent text-xs font-semibold px-2 py-1 text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                aria-label="Select Attendance Date"
              />
              <button
                type="button"
                onClick={() => onStepDate(1)}
                disabled={selectedDate >= todayStr}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition disabled:opacity-35 disabled:cursor-not-allowed"
                title="Next Day"
                aria-label="Next Day"
              >
                <ChevronRight size={15} />
              </button>
              {!isSelectedDateToday && (
                <button
                  type="button"
                  onClick={() => onChangeDate(todayStr)}
                  className="ml-0.5 mr-0.5 text-[11px] bg-indigo-600 text-white font-bold px-2.5 py-1 rounded-lg hover:bg-indigo-700 transition"
                >
                  Today
                </button>
              )}
            </div>
          ) : (
            <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200/80 dark:border-slate-700">
              <button
                type="button"
                onClick={() => onStepMonth(-1)}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition"
                title="Previous Month"
                aria-label="Previous Month"
              >
                <ChevronLeft size={15} />
              </button>
              <input
                type="month"
                value={selectedMonth}
                max={currentMonthStr}
                onChange={(e) => e.target.value && onChangeMonth(e.target.value)}
                className="bg-transparent text-xs font-semibold px-2 py-1 text-slate-800 dark:text-slate-200 focus:outline-none cursor-pointer"
                aria-label="Select Attendance Month"
              />
              <button
                type="button"
                onClick={() => onStepMonth(1)}
                disabled={selectedMonth >= currentMonthStr}
                className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 transition disabled:opacity-35 disabled:cursor-not-allowed"
                title="Next Month"
                aria-label="Next Month"
              >
                <ChevronRight size={15} />
              </button>
              {!isSelectedMonthCurrent && (
                <button
                  type="button"
                  onClick={() => onChangeMonth(currentMonthStr)}
                  className="ml-0.5 mr-0.5 text-[11px] bg-indigo-600 text-white font-bold px-2.5 py-1 rounded-lg hover:bg-indigo-700 transition"
                >
                  Current
                </button>
              )}
            </div>
          )}

          {/* Admin College Switcher */}
          {isAdmin && colleges.length > 0 && (
            <div className="w-full sm:w-52">
              <Select
                value={selectedCollege?.$id || ""}
                onValueChange={(id) => {
                  const found = colleges.find((c) => c.$id === id);
                  if (found) onSelectCollege(found);
                }}
              >
                <SelectTrigger className="w-full h-9 bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 rounded-xl text-xs font-semibold">
                  <SelectValue placeholder="Switch College" />
                </SelectTrigger>
                <SelectContent className="dark:bg-slate-800 dark:border-slate-700 rounded-xl">
                  {colleges.map((c) => (
                    <SelectItem
                      key={c.$id}
                      value={c.$id}
                      className="text-xs font-medium cursor-pointer"
                    >
                      {c.collageName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          {/* Copy Summary */}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onCopySummary}
            disabled={!canExport}
            className="h-9 px-3 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-semibold gap-1.5"
            title="Copy formatted summary for WhatsApp / Principal report"
          >
            {copiedSummary ? (
              <>
                <Check size={14} className="text-emerald-600 dark:text-emerald-400" />
                <span className="hidden sm:inline text-emerald-600 dark:text-emerald-400">
                  Copied
                </span>
              </>
            ) : (
              <>
                <Copy size={14} />
                <span className="hidden sm:inline">Summary</span>
              </>
            )}
          </Button>

          {/* Refresh */}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onRefresh}
            disabled={loadingStats || isRefreshing}
            className="h-9 w-9 rounded-xl border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
            title="Refresh Attendance Data"
            aria-label="Refresh Attendance Data"
          >
            <RefreshCw
              size={14}
              className={
                isRefreshing || loadingStats
                  ? "animate-spin text-indigo-600 dark:text-indigo-400"
                  : "text-slate-600 dark:text-slate-300"
              }
            />
          </Button>

          {/* Export CSV */}
          <Button
            type="button"
            size="sm"
            onClick={onExportCsv}
            disabled={!canExport}
            className="h-9 px-3.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5 shadow-xs"
          >
            <Download size={14} />
            <span className="hidden sm:inline">Export CSV</span>
          </Button>
        </div>
      </div>
    </div>
  );
});

export default CollegeHeader;
