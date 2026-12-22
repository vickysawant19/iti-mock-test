import React from "react";
import {
  Users,
  UserCheck,
  UserX,
  TrendingUp,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  CalendarOff,
} from "lucide-react";
import { ITI_COMPULSORY_THRESHOLD } from "../utils/collegeAttendanceUtils";

const CollegeKpiStrip = React.memo(function CollegeKpiStrip({
  filteredMetrics,
  overall,
  viewPeriod,
  statusFilter,
  onSelectStatusFilter,
}) {
  const isMonthly = viewPeriod === "monthly";
  const isHoliday = !isMonthly && filteredMetrics.isAllHoliday;
  const rateNum = Number(filteredMetrics.rateNum || 0);
  const meetsTarget = !isHoliday && rateNum >= ITI_COMPULSORY_THRESHOLD;

  const nonHolidayBatchCount = Math.max(
    0,
    (overall.totalBatches || 0) - (overall.holidayBatches || 0)
  );

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* Card 1: Total Enrolled */}
      <button
        type="button"
        onClick={() => onSelectStatusFilter("all")}
        className={`text-left rounded-2xl p-4 sm:p-5 border transition-all ${
          statusFilter === "all"
            ? "bg-indigo-50/70 border-indigo-300 dark:bg-indigo-950/35 dark:border-indigo-700 ring-1 ring-indigo-500/20"
            : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Total Enrolled
          </span>
          <span className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Users size={16} />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            {filteredMetrics.totalEnrolled}
          </span>
          <span className="text-xs font-medium text-slate-400">students</span>
        </div>
        <div className="mt-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400 inline-flex items-center gap-1">
          <BookOpen size={12} className="text-indigo-500" />
          {filteredMetrics.count} batches shown
        </div>
      </button>

      {/* Card 2: Present (Daily) / On Track >=80% (Monthly) */}
      <button
        type="button"
        onClick={() =>
          onSelectStatusFilter(statusFilter === "on_track" ? "all" : "on_track")
        }
        className={`text-left rounded-2xl p-4 sm:p-5 border transition-all ${
          statusFilter === "on_track"
            ? "bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/35 dark:border-emerald-700 ring-1 ring-emerald-500/20"
            : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
            {isMonthly ? `On Track (≥${ITI_COMPULSORY_THRESHOLD}%)` : "Present"}
          </span>
          <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
            <UserCheck size={16} />
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-emerald-600 dark:text-emerald-400">
            {isMonthly ? filteredMetrics.onTrackBatches : filteredMetrics.present}
          </span>
          <span className="text-xs font-medium text-emerald-600/70 dark:text-emerald-400/70">
            {isMonthly ? `/ ${filteredMetrics.count} batches` : "present"}
          </span>
        </div>
        <div className="mt-1.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1">
          <CheckCircle2 size={12} />
          {isMonthly
            ? `Meeting ${ITI_COMPULSORY_THRESHOLD}% ITI standard`
            : filteredMetrics.leave > 0
            ? `+ ${filteredMetrics.leave} on leave (counted)`
            : `${
                filteredMetrics.totalEnrolled > 0
                  ? ((filteredMetrics.effectivePresent / filteredMetrics.totalEnrolled) * 100).toFixed(1)
                  : "0.0"
              }% of enrolled`}
        </div>
      </button>

      {/* Card 3: Absent (Daily) / Below 80% (Monthly) */}
      <button
        type="button"
        onClick={() =>
          onSelectStatusFilter(statusFilter === "below_80" ? "all" : "below_80")
        }
        className={`text-left rounded-2xl p-4 sm:p-5 border transition-all ${
          statusFilter === "below_80"
            ? "bg-rose-50/70 border-rose-300 dark:bg-rose-950/35 dark:border-rose-700 ring-1 ring-rose-500/20"
            : "bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-rose-700 dark:text-rose-400">
            {isMonthly ? `Below ${ITI_COMPULSORY_THRESHOLD}% ITI` : "Absent"}
          </span>
          <span className="w-8 h-8 rounded-xl bg-rose-50 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            {isMonthly ? <AlertTriangle size={16} /> : <UserX size={16} />}
          </span>
        </div>
        <div className="mt-2.5 flex items-baseline gap-1.5">
          <span className="text-2xl sm:text-3xl font-extrabold tracking-tight text-rose-600 dark:text-rose-400">
            {isMonthly ? filteredMetrics.below80Students : filteredMetrics.absent}
          </span>
          <span className="text-xs font-medium text-rose-600/70 dark:text-rose-400/70">
            {isMonthly ? "trainees" : "absent"}
          </span>
        </div>
        <div className="mt-1.5 text-[11px] font-medium text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
          <AlertTriangle size={12} />
          {isMonthly
            ? `${filteredMetrics.belowThresholdBatches} batches below target`
            : filteredMetrics.pending > 0
            ? `${filteredMetrics.pending} pending review`
            : `${filteredMetrics.unmarked} unmarked`}
        </div>
      </button>

      {/* Card 4: Overall Rate & 80% Target Progress */}
      <div
        className={`rounded-2xl p-4 sm:p-5 text-white shadow-sm flex flex-col justify-between ${
          isHoliday
            ? "bg-gradient-to-br from-violet-600 to-purple-700"
            : "bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 dark:from-indigo-700 dark:to-slate-900"
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-200">
            {isHoliday ? "Day Status" : isMonthly ? "Monthly Avg" : "Attendance Rate"}
          </span>
          <span className="w-8 h-8 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            {isHoliday ? <CalendarOff size={16} /> : <TrendingUp size={16} />}
          </span>
        </div>

        <div className="my-2">
          <div className="text-2xl sm:text-3xl font-black tracking-tight">
            {isHoliday ? "Holiday" : `${filteredMetrics.rate}%`}
          </div>
          {!isHoliday && (
            <div className="relative w-full bg-white/20 h-2 rounded-full mt-2 overflow-visible">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  meetsTarget ? "bg-emerald-400" : "bg-amber-400"
                }`}
                style={{ width: `${Math.min(100, rateNum)}%` }}
              />
              <span
                className="absolute top-[-3px] h-[14px] w-0.5 bg-white/90 rounded-full"
                style={{ left: `${ITI_COMPULSORY_THRESHOLD}%` }}
                title={`${ITI_COMPULSORY_THRESHOLD}% ITI Compulsory Standard`}
              />
            </div>
          )}
        </div>

        <div className="text-[11px] font-medium text-indigo-100 flex items-center justify-between gap-2">
          <span>
            {isHoliday
              ? "No classes scheduled"
              : `${overall.fullyMarkedBatches}/${nonHolidayBatchCount} complete`}
          </span>
          {!isHoliday && (
            <span
              className={`font-bold ${
                meetsTarget ? "text-emerald-300" : "text-amber-300"
              }`}
            >
              {meetsTarget
                ? `≥${ITI_COMPULSORY_THRESHOLD}% Met`
                : `<${ITI_COMPULSORY_THRESHOLD}% Target`}
            </span>
          )}
        </div>
      </div>
    </div>
  );
});

export default CollegeKpiStrip;
