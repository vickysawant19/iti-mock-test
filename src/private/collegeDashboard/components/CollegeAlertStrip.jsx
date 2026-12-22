import React from "react";
import {
  AlertCircle,
  Clock,
  AlertTriangle,
  ArrowRight,
  ClipboardCheck,
} from "lucide-react";
import { ITI_COMPULSORY_THRESHOLD } from "../utils/collegeAttendanceUtils";

const CollegeAlertStrip = React.memo(function CollegeAlertStrip({
  overall,
  viewPeriod,
  statusFilter,
  onSelectStatusFilter,
  hasActiveBatch,
  onOpenMyRegister,
}) {
  const isMonthly = viewPeriod === "monthly";
  const showUnmarked = !isMonthly && !overall.isAllHoliday && overall.unmarkedBatches > 0;
  const showPending = !isMonthly && overall.totalPending > 0;
  const showBelow80 = isMonthly
    ? overall.totalBelow80Students > 0 || overall.belowThresholdBatches > 0
    : !overall.isAllHoliday && overall.belowThresholdBatches > 0;

  if (!showUnmarked && !showPending && !showBelow80 && !hasActiveBatch) {
    return null;
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 px-3.5 py-2.5">
      <div className="flex flex-wrap items-center gap-2">
        {showUnmarked && (
          <button
            type="button"
            onClick={() =>
              onSelectStatusFilter(statusFilter === "unmarked" ? "all" : "unmarked")
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition ${
              statusFilter === "unmarked"
                ? "bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900"
                : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700"
            }`}
          >
            <AlertCircle size={13} className="text-slate-500 dark:text-slate-400" />
            <span>{overall.unmarkedBatches} Unmarked Batch{overall.unmarkedBatches > 1 ? "es" : ""}</span>
          </button>
        )}

        {showPending && (
          <button
            type="button"
            onClick={() =>
              onSelectStatusFilter(statusFilter === "pending" ? "all" : "pending")
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition ${
              statusFilter === "pending"
                ? "bg-sky-600 text-white border-sky-600"
                : "bg-sky-50 text-sky-700 border-sky-200 hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:border-sky-800/70"
            }`}
          >
            <Clock size={13} />
            <span>{overall.totalPending} Pending Review</span>
          </button>
        )}

        {showBelow80 && (
          <button
            type="button"
            onClick={() =>
              onSelectStatusFilter(statusFilter === "below_80" ? "all" : "below_80")
            }
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition ${
              statusFilter === "below_80"
                ? "bg-rose-600 text-white border-rose-600"
                : "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70"
            }`}
          >
            <AlertTriangle size={13} />
            <span>
              {isMonthly
                ? `${overall.totalBelow80Students} Trainees Below ${ITI_COMPULSORY_THRESHOLD}% (${overall.belowThresholdBatches} batches)`
                : `${overall.belowThresholdBatches} Batch${overall.belowThresholdBatches > 1 ? "es" : ""} Below ${ITI_COMPULSORY_THRESHOLD}%`}
            </span>
          </button>
        )}

        {!showUnmarked && !showPending && !showBelow80 && (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
            <ClipboardCheck size={14} />
            All batches are on track for the {ITI_COMPULSORY_THRESHOLD}% ITI standard.
          </span>
        )}
      </div>

      {hasActiveBatch && (
        <button
          type="button"
          onClick={onOpenMyRegister}
          className="inline-flex items-center gap-1 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition ml-auto"
        >
          <span>Open My Register</span>
          <ArrowRight size={13} />
        </button>
      )}
    </div>
  );
});

export default CollegeAlertStrip;
