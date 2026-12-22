import React from "react";
import { BarChart3, Eye, Star, ClipboardList, CalendarOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ITI_COMPULSORY_THRESHOLD,
  STATUS_STYLES,
} from "../utils/collegeAttendanceUtils";

const CollegeTableView = React.memo(function CollegeTableView({
  filteredBatches = [],
  viewPeriod = "daily",
  onOpenRoster,
  onOpenRegister,
}) {
  const isMonthly = viewPeriod === "monthly";

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs overflow-hidden">
      <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
          <BarChart3 size={16} />
        </div>
        <div>
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            {isMonthly ? "Monthly ITI Compliance Table" : "College Performance Table"}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {filteredBatches.length} batch{filteredBatches.length === 1 ? "" : "es"} •
            Compulsory target: {ITI_COMPULSORY_THRESHOLD}%
          </p>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[70vh]">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead className="sticky top-0 z-10 bg-slate-50 dark:bg-slate-800 text-slate-500 dark:text-slate-400 text-[11px] font-bold uppercase tracking-wider border-b border-slate-200/80 dark:border-slate-700">
            <tr>
              <th className="py-3 px-4">Batch</th>
              <th className="py-3 px-3">Trade</th>
              <th className="py-3 px-3 text-center">Enrolled</th>
              {isMonthly ? (
                <>
                  <th className="py-3 px-3 text-center">Synced</th>
                  <th className="py-3 px-3 text-center">Work Days</th>
                  <th className="py-3 px-3 text-center">&lt;80%</th>
                </>
              ) : (
                <>
                  <th className="py-3 px-3 text-center">Present</th>
                  <th className="py-3 px-3 text-center">Leave</th>
                  <th className="py-3 px-3 text-center">Absent</th>
                  <th className="py-3 px-3 text-center">Pending</th>
                  <th className="py-3 px-3 text-center">Unmarked</th>
                </>
              )}
              <th className="py-3 px-4 min-w-[160px]">Rate (80% target)</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filteredBatches.map((batch) => {
              const style = STATUS_STYLES[batch.healthState] || STATUS_STYLES.unmarked;
              const denom = Math.max(1, batch.totalEnrolled);

              return (
                <tr
                  key={batch.batchId}
                  className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors ${
                    batch.isActiveBatch ? "bg-amber-50/30 dark:bg-amber-950/15" : ""
                  }`}
                >
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="font-bold text-slate-900 dark:text-white">
                        {batch.batchName}
                      </span>
                      {batch.isActiveBatch && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300">
                          <Star size={10} className="fill-amber-500" />
                          Active
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3 px-3">
                    <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {batch.tradeName}
                    </span>
                  </td>

                  <td className="py-3 px-3 text-center font-bold text-slate-700 dark:text-slate-300">
                    {batch.totalEnrolled}
                  </td>

                  {isMonthly ? (
                    <>
                      <td className="py-3 px-3 text-center font-semibold text-slate-600 dark:text-slate-300">
                        {batch.studentsWithStats || 0}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-indigo-600 dark:text-indigo-400">
                        {batch.avgWorkingDays || 0}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-rose-600 dark:text-rose-400">
                        {batch.below80Count || 0}
                      </td>
                    </>
                  ) : (
                    <>
                      <td className="py-3 px-3 text-center font-bold text-emerald-600 dark:text-emerald-400">
                        {batch.presentCount}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-amber-600 dark:text-amber-400">
                        {batch.leaveCount}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-rose-600 dark:text-rose-400">
                        {batch.absentCount}
                      </td>
                      <td className="py-3 px-3 text-center font-semibold text-sky-600 dark:text-sky-400">
                        {batch.pendingCount || 0}
                      </td>
                      <td className="py-3 px-3 text-center text-xs font-semibold text-slate-400">
                        {batch.unmarkedCount}
                      </td>
                    </>
                  )}

                  <td className="py-3 px-4">
                    {batch.isHoliday ? (
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-[11px] font-bold border ${style.badge}`}
                      >
                        <CalendarOff size={12} />
                        {batch.holidayTitle || "Holiday"}
                      </span>
                    ) : (
                      <>
                        <div className="flex items-center justify-between text-xs font-bold mb-1">
                          <span className={style.text}>
                            {batch.isMarked ? `${batch.attendanceRateStr}%` : "—"}
                          </span>
                          <span className="text-[10px] text-slate-400 font-semibold">
                            {style.label}
                          </span>
                        </div>
                        <div className="relative w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-visible flex">
                          {isMonthly ? (
                            <div
                              className={`${style.bar} h-full rounded-full`}
                              style={{ width: `${Math.min(100, batch.attendanceRate)}%` }}
                            />
                          ) : (
                            <>
                              <div
                                className="bg-emerald-500 h-full rounded-l-full"
                                style={{ width: `${(batch.presentCount / denom) * 100}%` }}
                              />
                              <div
                                className="bg-amber-400 h-full"
                                style={{ width: `${(batch.leaveCount / denom) * 100}%` }}
                              />
                              <div
                                className="bg-rose-500 h-full"
                                style={{ width: `${(batch.absentCount / denom) * 100}%` }}
                              />
                              <div
                                className="bg-sky-400 h-full"
                                style={{ width: `${(batch.pendingCount / denom) * 100}%` }}
                              />
                            </>
                          )}
                          <span
                            className="absolute top-[-2px] h-[12px] w-0.5 bg-slate-600/70 dark:bg-slate-200/80 rounded-full pointer-events-none"
                            style={{ left: `${ITI_COMPULSORY_THRESHOLD}%` }}
                          />
                        </div>
                      </>
                    )}
                  </td>

                  <td className="py-3 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      {batch.isOwnerBatch && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => onOpenRegister(batch)}
                          className="h-7 px-2 rounded-lg text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 gap-1"
                        >
                          <ClipboardList size={12} />
                          Register
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => onOpenRoster(batch)}
                        className="h-7 px-2 rounded-lg text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 gap-1"
                      >
                        <Eye size={12} />
                        Roster
                      </Button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
});

export default CollegeTableView;
