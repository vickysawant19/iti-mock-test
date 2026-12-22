import React from "react";
import {
  GraduationCap,
  UserCheck,
  UserX,
  Eye,
  Star,
  CalendarOff,
  ClipboardList,
  Clock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ITI_COMPULSORY_THRESHOLD,
  STATUS_STYLES,
} from "../utils/collegeAttendanceUtils";

const TradeMatrixView = React.memo(function TradeMatrixView({
  trades = [],
  filteredBatches = [],
  selectedTradeFilter = "all",
  viewPeriod = "daily",
  onOpenRoster,
  onOpenRegister,
}) {
  const isMonthly = viewPeriod === "monthly";

  return (
    <div className="space-y-5">
      {trades
        .filter(
          (t) => selectedTradeFilter === "all" || t.tradeId === selectedTradeFilter
        )
        .map((trade) => {
          const tradeBatches = filteredBatches.filter(
            (b) => b.tradeId === trade.tradeId
          );
          if (tradeBatches.length === 0) return null;

          const tradeOnTrack = trade.attendanceRate >= ITI_COMPULSORY_THRESHOLD;

          return (
            <section
              key={trade.tradeId}
              className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden"
            >
              {/* Trade Header */}
              <div className="bg-slate-50/80 dark:bg-slate-800/50 px-4 py-3.5 sm:px-5 border-b border-slate-200/70 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                    <GraduationCap size={18} />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h2 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white truncate">
                        {trade.tradeName}
                      </h2>
                      {trade.tradeCode && (
                        <span className="text-[11px] font-semibold px-1.5 py-0.5 rounded-md bg-slate-200/80 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                          {trade.tradeCode}
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {trade.batchesCount} batch{trade.batchesCount === 1 ? "" : "es"} •{" "}
                      {trade.totalEnrolled} students
                    </p>
                  </div>
                </div>

                {/* Trade Aggregate Summary */}
                <div className="flex items-center flex-wrap gap-2.5 text-xs font-semibold bg-white dark:bg-slate-900 px-3 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-700">
                  {isMonthly ? (
                    <>
                      <span className="text-rose-600 dark:text-rose-400">
                        {trade.totalBelow80Students || 0} below {ITI_COMPULSORY_THRESHOLD}%
                      </span>
                      <span className="w-px h-3 bg-slate-200 dark:bg-slate-700" />
                    </>
                  ) : (
                    <>
                      <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                        <UserCheck size={13} />
                        {trade.totalPresent}
                      </span>
                      {trade.totalLeave > 0 && (
                        <span className="text-amber-600 dark:text-amber-400">
                          {trade.totalLeave} L
                        </span>
                      )}
                      <span className="inline-flex items-center gap-1 text-rose-600 dark:text-rose-400">
                        <UserX size={13} />
                        {trade.totalAbsent}
                      </span>
                      <span className="w-px h-3 bg-slate-200 dark:bg-slate-700" />
                    </>
                  )}
                  <span
                    className={`font-extrabold ${
                      tradeOnTrack
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-rose-600 dark:text-rose-400"
                    }`}
                  >
                    {trade.attendanceRateStr}%
                  </span>
                </div>
              </div>

              {/* Batches Grid */}
              <div className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 sm:gap-4">
                {tradeBatches.map((batch) => {
                  const style = STATUS_STYLES[batch.healthState] || STATUS_STYLES.unmarked;
                  const denom = Math.max(1, batch.totalEnrolled);

                  return (
                    <div
                      key={batch.batchId}
                      className={`rounded-2xl bg-white dark:bg-slate-950/60 border p-4 transition-all hover:shadow-md flex flex-col justify-between ${
                        batch.isActiveBatch
                          ? "border-amber-400/90 dark:border-amber-500/70 ring-1 ring-amber-400/25"
                          : "border-slate-200/80 dark:border-slate-800"
                      } ${style.border}`}
                    >
                      {/* Top Row: Name + Badge */}
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3
                              className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate"
                              title={batch.batchName}
                            >
                              {batch.batchName}
                            </h3>
                            {batch.isActiveBatch && (
                              <span className="inline-flex items-center gap-1 mt-0.5 text-[11px] font-bold text-amber-600 dark:text-amber-400">
                                <Star size={11} className="fill-amber-500" />
                                Active Batch
                              </span>
                            )}
                          </div>

                          <span
                            className={`px-2.5 py-0.5 rounded-lg text-xs font-extrabold border shrink-0 inline-flex items-center gap-1 ${style.badge}`}
                          >
                            {batch.isHoliday ? (
                              <>
                                <CalendarOff size={12} />
                                {batch.holidayTitle || "Holiday"}
                              </>
                            ) : !batch.isMarked ? (
                              "Unmarked"
                            ) : (
                              `${batch.attendanceRateStr}%`
                            )}
                          </span>
                        </div>

                        {/* Progress Bar with 80% Target Tick */}
                        {!batch.isHoliday && (
                          <div className="mt-3.5 space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-medium text-slate-400">
                              <span>
                                {isMonthly ? "Monthly Avg vs 80% Target" : "Distribution"}
                              </span>
                              <span>
                                {isMonthly
                                  ? `${batch.studentsWithStats}/${batch.totalEnrolled} synced`
                                  : batch.isFullyMarked
                                  ? "All Marked"
                                  : batch.isMarked
                                  ? `${batch.markedUserCount}/${batch.totalEnrolled} Marked`
                                  : "Not Marked"}
                              </span>
                            </div>

                            <div className="relative w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-visible flex gap-px p-[1px]">
                              {isMonthly ? (
                                <div
                                  className={`${style.bar} h-full rounded-full transition-all duration-300`}
                                  style={{
                                    width: `${Math.min(100, batch.attendanceRate)}%`,
                                  }}
                                />
                              ) : batch.totalEnrolled > 0 ? (
                                <>
                                  {batch.presentCount > 0 && (
                                    <div
                                      className="bg-emerald-500 h-full rounded-l-full transition-all"
                                      style={{ width: `${(batch.presentCount / denom) * 100}%` }}
                                      title={`Present: ${batch.presentCount}`}
                                    />
                                  )}
                                  {batch.leaveCount > 0 && (
                                    <div
                                      className="bg-amber-400 h-full transition-all"
                                      style={{ width: `${(batch.leaveCount / denom) * 100}%` }}
                                      title={`Leave: ${batch.leaveCount}`}
                                    />
                                  )}
                                  {batch.absentCount > 0 && (
                                    <div
                                      className="bg-rose-500 h-full transition-all"
                                      style={{ width: `${(batch.absentCount / denom) * 100}%` }}
                                      title={`Absent: ${batch.absentCount}`}
                                    />
                                  )}
                                  {batch.pendingCount > 0 && (
                                    <div
                                      className="bg-sky-400 h-full transition-all"
                                      style={{ width: `${(batch.pendingCount / denom) * 100}%` }}
                                      title={`Pending: ${batch.pendingCount}`}
                                    />
                                  )}
                                </>
                              ) : null}

                              {/* 80% ITI Target Marker */}
                              <span
                                className="absolute top-[-2px] h-[12px] w-0.5 bg-slate-600/70 dark:bg-slate-200/80 rounded-full pointer-events-none"
                                style={{ left: `${ITI_COMPULSORY_THRESHOLD}%` }}
                                title={`${ITI_COMPULSORY_THRESHOLD}% ITI Compulsory Standard`}
                              />
                            </div>
                          </div>
                        )}

                        {/* Compact Metrics Grid */}
                        {isMonthly ? (
                          <div className="grid grid-cols-4 gap-1.5 text-center mt-3.5">
                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">
                                Total
                              </div>
                              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                                {batch.totalEnrolled}
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">
                                Avg %
                              </div>
                              <div className={`text-sm font-extrabold ${style.text}`}>
                                {batch.attendanceRateStr}%
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40">
                              <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase">
                                &lt;80%
                              </div>
                              <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                                {batch.below80Count || 0}
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40">
                              <div className="text-[10px] font-bold text-indigo-600 dark:text-indigo-400 uppercase">
                                Days
                              </div>
                              <div className="text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
                                {batch.avgWorkingDays || 0}
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 gap-1.5 text-center mt-3.5">
                            <div className="p-2 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-800">
                              <div className="text-[10px] font-bold text-slate-400 uppercase">
                                Total
                              </div>
                              <div className="text-sm font-extrabold text-slate-800 dark:text-slate-100">
                                {batch.totalEnrolled}
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-emerald-50/60 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-900/40">
                              <div className="text-[10px] font-bold text-emerald-600 dark:text-emerald-400 uppercase">
                                Pres
                              </div>
                              <div className="text-sm font-extrabold text-emerald-600 dark:text-emerald-400">
                                {batch.presentCount}
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-amber-50/60 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-900/40">
                              <div className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase">
                                Leave
                              </div>
                              <div className="text-sm font-extrabold text-amber-600 dark:text-amber-400">
                                {batch.leaveCount}
                              </div>
                            </div>
                            <div className="p-2 rounded-xl bg-rose-50/60 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-900/40">
                              <div className="text-[10px] font-bold text-rose-600 dark:text-rose-400 uppercase">
                                Abs
                              </div>
                              <div className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                                {batch.absentCount}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-400 truncate inline-flex items-center gap-1">
                          {batch.isHoliday ? (
                            <>
                              <CalendarOff size={12} className="text-violet-500" />
                              No classes
                            </>
                          ) : !isMonthly && batch.pendingCount > 0 ? (
                            <>
                              <Clock size={12} className="text-sky-500" />
                              <span className="text-sky-600 dark:text-sky-400">
                                {batch.pendingCount} pending
                              </span>
                            </>
                          ) : batch.unmarkedCount > 0 ? (
                            `${batch.unmarkedCount} unmarked`
                          ) : (
                            "All accounted"
                          )}
                        </span>

                        <div className="flex items-center gap-1 shrink-0">
                          {batch.isOwnerBatch && (
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={() => onOpenRegister(batch)}
                              className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 gap-1"
                              title="Open Attendance Register"
                            >
                              <ClipboardList size={12} />
                              Register
                            </Button>
                          )}
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => onOpenRoster(batch)}
                            className="h-7 px-2.5 rounded-lg text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 gap-1"
                          >
                            <Eye size={12} />
                            Roster
                          </Button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
    </div>
  );
});

export default TradeMatrixView;
