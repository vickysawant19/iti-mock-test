/* eslint-disable react/prop-types */
import { BookOpen, TrendingUp, Calendar, Clock } from "lucide-react";
import { getCurrentSession, formatSessionLabel } from "../../util/batchSessionUtil";

const BatchHeader = ({
  selectedBatchData,
  tradeData,
  studentCount,
}) => {
  const currentSession = getCurrentSession(selectedBatchData);
  const sessionLabel = currentSession ? formatSessionLabel(currentSession) : "";

  return (
    <div className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto w-full px-4 py-3 sm:px-6 sm:py-3.5 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Left: Batch Info */}
          <div className="flex items-center gap-3 min-w-0">
            <div className="shrink-0 rounded-xl bg-indigo-50 p-2.5 dark:bg-indigo-500/10 border border-indigo-100 dark:border-indigo-900/50">
              <BookOpen className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            </div>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-950 dark:text-white sm:text-lg">
                {selectedBatchData?.BatchName || "Batch Details"}
              </h1>
              <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                {tradeData?.tradeName && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <TrendingUp className="w-3 h-3" />
                    {tradeData.tradeName}
                  </span>
                )}
                {sessionLabel ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-indigo-100 bg-indigo-50 px-2.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/40 dark:text-indigo-300">
                    <Clock className="w-3 h-3" />
                    {sessionLabel}
                  </span>
                ) : selectedBatchData?.Year ? (
                  <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Calendar className="w-3 h-3" />
                    {selectedBatchData.Year}
                  </span>
                ) : null}
              </div>
            </div>
          </div>

          {/* Right: Student Count */}
          {selectedBatchData && (
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-1.5 dark:border-slate-700 dark:bg-slate-800">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Enrolled
                </span>
                <span className="text-base font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
                  {studentCount || 0}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default BatchHeader;
