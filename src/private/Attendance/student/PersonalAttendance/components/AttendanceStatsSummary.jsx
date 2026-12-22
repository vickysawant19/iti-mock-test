/* eslint-disable react/prop-types */
import React from "react";
import { Award, TrendingUp, TrendingDown, Calendar, CalendarDays, Clock } from "lucide-react";
import { format, subMonths, parseISO } from "date-fns";

const Shimmer = ({ className = "" }) => (
  <div className={`bg-slate-200 dark:bg-slate-800 rounded-md animate-pulse ${className}`} />
);

const PerfCardSkeleton = () => (
  <div className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
    <div className="flex items-center gap-4">
      <div className="w-[78px] h-[78px] rounded-full bg-slate-100 dark:bg-slate-800 animate-pulse flex-shrink-0" />
      <div className="flex-1 flex flex-col gap-2">
        <Shimmer className="h-4 w-3/4" />
        <Shimmer className="h-3 w-full" />
        <Shimmer className="h-5 w-24 rounded-full" />
      </div>
    </div>
    <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-slate-800 pt-4">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex flex-col items-center gap-1">
          <Shimmer className="h-5 w-8" />
          <Shimmer className="h-2.5 w-10" />
        </div>
      ))}
    </div>
  </div>
);

const StatGridSkeleton = () => (
  <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
    <div className="flex items-center justify-between mb-3">
      <Shimmer className="h-3 w-24" />
      <Shimmer className="h-5 w-12 rounded-full" />
    </div>
    <div className="grid grid-cols-2 gap-2">
      {[1, 2, 3, 4].map((i) => (
        <div
          key={i}
          className="bg-slate-50 dark:bg-slate-800/50 p-3 rounded-xl border border-slate-100 dark:border-slate-800 flex flex-col gap-1.5"
        >
          <Shimmer className="h-2.5 w-12" />
          <Shimmer className="h-5 w-8" />
        </div>
      ))}
    </div>
  </div>
);

export const RightPanelStats = React.memo(({
  stats,
  overallStats,
  overallToTodayStats,
  monthlyStats,
  leaveQuota,
  currentMonth,
  batchData,
  enrollmentDate,
  selectedDate,
  isLoadingMonthly = false,
  isLoadingOverall = false,
  pendingPreviousCount = 0,
}) => {
  const curWorking = (monthlyStats?.presentDays || 0) + (monthlyStats?.absentDays || 0);
  const curPresent = monthlyStats?.presentDays || 0;
  const curAbsent = monthlyStats?.absentDays || 0;
  const curRate = monthlyStats?.attendancePercentage || 0;
  const { holidayDays: curHolidayDays = 0 } = stats || {};

  const ovPresent = overallStats?.presentDays || 0;
  const ovAbsent = overallStats?.absentDays || 0;

  const totalPresent = overallToTodayStats ? overallToTodayStats.presentDays || 0 : ovPresent + curPresent;
  const totalAbsent = overallToTodayStats ? overallToTodayStats.absentDays || 0 : ovAbsent + curAbsent;
  const totalWorking = totalPresent + totalAbsent;
  const totalRate = overallToTodayStats
    ? overallToTodayStats.attendancePercentage || 0
    : totalWorking > 0
      ? Number(((totalPresent / totalWorking) * 100).toFixed(1))
      : 0;

  const isGoodStanding = totalRate >= 80;
  const targetGuidance = (() => {
    if (totalWorking <= 0) return null;
    if (isGoodStanding) {
      const safeMiss = Math.floor(totalPresent / 0.8 - totalWorking);
      if (safeMiss <= 0) return "Right on the 80% line — avoid missing next class";
      return `Safe buffer: can miss up to ${safeMiss} ${safeMiss === 1 ? "day" : "days"} and stay ≥80%`;
    }
    const daysNeeded = Math.max(1, Math.ceil((0.8 * totalWorking - totalPresent) / 0.2));
    return `Attend ${daysNeeded} consecutive ${daysNeeded === 1 ? "day" : "days"} to reach 80%`;
  })();
  const ovWorking = ovPresent + ovAbsent;
  const ovRate = overallStats?.attendancePercentage || 0;

  const startSource = enrollmentDate || batchData?.start_date;
  let batchStartLabel = "Batch Start";
  if (startSource) {
    try {
      const parsedStart = typeof startSource === "string" ? parseISO(startSource) : new Date(startSource);
      if (!Number.isNaN(parsedStart.getTime())) {
        batchStartLabel = format(parsedStart, "MMM yyyy");
      }
    } catch {
      batchStartLabel = "Batch Start";
    }
  }
  const todayLabel = format(new Date(), "dd MMM yyyy");
  const prevMonthLabel = format(subMonths(selectedDate || new Date(), 1), "MMM yyyy");

  const R = 36;
  const CIRC = 2 * Math.PI * R;
  const dash = (totalRate / 100) * CIRC;

  return (
    <div className="flex flex-col gap-3.5">
      {/* Performance Ring Card */}
      {isLoadingOverall ? (
        <PerfCardSkeleton />
      ) : (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-5 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center gap-4">
            <div className="relative w-[78px] h-[78px] flex-shrink-0">
              <svg className="w-full h-full -rotate-90" viewBox="0 0 88 88">
                <circle
                  cx="44"
                  cy="44"
                  r={R}
                  fill="none"
                  className="stroke-slate-100 dark:stroke-slate-800"
                  strokeWidth="7.5"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={R}
                  fill="none"
                  className={`transition-all duration-700 ease-out ${
                    isGoodStanding
                      ? "stroke-indigo-600 dark:stroke-indigo-400"
                      : "stroke-rose-500 dark:stroke-rose-400"
                  }`}
                  strokeWidth="7.5"
                  strokeLinecap="round"
                  strokeDasharray={`${dash} 999`}
                />
              </svg>
              <div className="absolute inset-0 flex flex-col justify-center items-center">
                <span
                  className={`font-bold tabular-nums text-[15px] leading-none ${
                    isGoodStanding
                      ? "text-slate-900 dark:text-white"
                      : "text-rose-600 dark:text-rose-400"
                  }`}
                >
                  {totalRate}%
                </span>
                <span className="text-[8px] font-semibold text-slate-400 uppercase tracking-widest mt-0.5">
                  Overall
                </span>
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <h3 className="font-semibold text-slate-900 dark:text-white text-sm leading-tight">
                Attendance Standing
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 mb-2 leading-snug">
                {batchStartLabel} → {todayLabel}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold border ${
                  isGoodStanding
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70"
                    : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70"
                }`}
              >
                <Award size={10} />
                {isGoodStanding ? "Good Standing" : "Below 80% Target"}
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 dark:border-slate-800 pt-3.5">
            {[
              { label: "Working", value: totalWorking, valueColor: "text-slate-900 dark:text-white" },
              { label: "Present", value: totalPresent, valueColor: "text-emerald-600 dark:text-emerald-400" },
              { label: "Absent", value: totalAbsent, valueColor: "text-rose-600 dark:text-rose-400" },
            ].map((s) => (
              <div key={s.label} className="text-center">
                <div className={`text-lg font-bold tabular-nums leading-tight ${s.valueColor}`}>
                  {s.value}
                </div>
                <div className="text-[9px] font-semibold text-slate-400 uppercase tracking-widest mt-0.5">
                  {s.label}
                </div>
              </div>
            ))}
          </div>

          {targetGuidance && (
            <div
              className={`mt-3 rounded-xl px-3 py-2 text-[11px] font-medium border ${
                isGoodStanding
                  ? "bg-emerald-50/70 text-emerald-800 border-emerald-200/70 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-900/60"
                  : "bg-rose-50/70 text-rose-800 border-rose-200/70 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-900/60"
              }`}
            >
              {targetGuidance}
            </div>
          )}
        </section>
      )}

      {/* Selected Month Summary */}
      {isLoadingMonthly ? (
        <StatGridSkeleton />
      ) : (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
              {currentMonth || "This Month"}
            </h3>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-semibold tabular-nums px-2 py-0.5 rounded-full border ${
                curRate >= 80
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70"
                  : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70"
              }`}
            >
              {curRate >= 80 ? <TrendingUp size={10} /> : <TrendingDown size={10} />}
              {curRate}%
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Working", value: curWorking, valueColor: "text-slate-900 dark:text-white" },
              { label: "Holidays", value: curHolidayDays, valueColor: "text-amber-600 dark:text-amber-400" },
              { label: "Present", value: curPresent, valueColor: "text-emerald-600 dark:text-emerald-400" },
              { label: "Absent", value: curAbsent, valueColor: "text-rose-600 dark:text-rose-400" },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800"
              >
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {item.label}
                </div>
                <div className={`text-lg font-bold tabular-nums mt-0.5 leading-none ${item.valueColor}`}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Historical Breakdown */}
      {isLoadingOverall ? (
        <StatGridSkeleton />
      ) : (
        <section className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-0.5">
            <div className="flex items-center gap-1.5">
              <Calendar size={13} className="text-slate-400 flex-shrink-0" />
              <h3 className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                Prior History
              </h3>
            </div>
            {pendingPreviousCount > 0 && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800/70"
                title={`${pendingPreviousCount} attendance request(s) pending approval from previous months`}
              >
                <Clock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                <span>{pendingPreviousCount} Pending</span>
              </span>
            )}
          </div>
          <p className="text-[10px] text-slate-400 mb-3">
            {batchStartLabel} → {prevMonthLabel}
          </p>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: "Working", value: ovWorking, valueColor: "text-slate-900 dark:text-white" },
              { label: "Rate", value: `${ovRate}%`, valueColor: "text-indigo-600 dark:text-indigo-400" },
              { label: "Present", value: ovPresent, valueColor: "text-emerald-600 dark:text-emerald-400" },
              { label: "Absent", value: ovAbsent, valueColor: "text-rose-600 dark:text-rose-400" },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-slate-50/80 dark:bg-slate-800/40 px-3 py-2.5 rounded-xl border border-slate-100 dark:border-slate-800"
              >
                <div className="text-[10px] font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  {item.label}
                </div>
                <div className={`text-lg font-bold tabular-nums mt-0.5 leading-none ${item.valueColor}`}>
                  {item.value}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Annual Leave Quotas */}
      {leaveQuota && (() => {
        const clPct = Math.min(100, Math.round(((leaveQuota.clRemaining ?? 12) / (leaveQuota.clTotal || 12)) * 100));
        const slPct = Math.min(100, Math.round(((leaveQuota.slDaysRemaining ?? 15) / (leaveQuota.slTotalDays || 15)) * 100));
        return (
          <section className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-1.5">
                <CalendarDays className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                <h3 className="text-[11px] font-semibold text-slate-700 dark:text-slate-200 uppercase tracking-wider">
                  Leave Quota
                </h3>
              </div>
              <span className="text-[10px] text-slate-400 font-semibold tabular-nums">
                {new Date().getFullYear()}
              </span>
            </div>

            <div className="space-y-2.5">
              {/* Casual Leave */}
              <div className="bg-slate-50/80 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Casual Leave (CL)
                  </span>
                  <span className="text-xs font-bold tabular-nums text-amber-600 dark:text-amber-400">
                    {leaveQuota.clRemaining}
                    <span className="text-[10px] font-medium text-slate-400"> / 12 left</span>
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden my-2">
                  <div
                    className="h-full bg-amber-500 rounded-full transition-all duration-500"
                    style={{ width: `${clPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  Used: {leaveQuota.clUsed || 0}
                  {leaveQuota.clPending ? ` · ${leaveQuota.clPending} pending` : ""}
                </span>
              </div>

              {/* Sick Leave */}
              <div className="bg-slate-50/80 dark:bg-slate-800/40 p-3 rounded-xl border border-slate-100 dark:border-slate-800">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    Sick Leave (SL)
                  </span>
                  <span className="text-xs font-bold tabular-nums text-sky-600 dark:text-sky-400">
                    {leaveQuota.slDaysRemaining}
                    <span className="text-[10px] font-medium text-slate-400"> / 15d left</span>
                  </span>
                </div>
                <div className="w-full h-1.5 bg-slate-200/80 dark:bg-slate-700 rounded-full overflow-hidden my-2">
                  <div
                    className="h-full bg-sky-500 rounded-full transition-all duration-500"
                    style={{ width: `${slPct}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-400 tabular-nums">
                  Used: {leaveQuota.slDaysUsed || 0}d
                  {leaveQuota.slDaysPending ? ` · ${leaveQuota.slDaysPending} pending` : ""}
                </span>
              </div>
            </div>
          </section>
        );
      })()}
    </div>
  );
});

RightPanelStats.displayName = "RightPanelStats";
