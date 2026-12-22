import React, { useMemo, useState } from "react";
import { format, parseISO } from "date-fns";
import { Clock, ChevronRight, Filter } from "lucide-react";
import { formatAttendanceTime } from "@/services/attendance/attendanceTrackingService";

const normalizeStatus = (rawStatus) => {
  const value = String(rawStatus || "")
    .trim()
    .toLowerCase();
  if (["present", "p"].includes(value)) return "present";
  if (["absent", "a"].includes(value)) return "absent";
  if (["leave", "onleave", "on_leave", "l"].includes(value)) return "leave";
  if (["holiday", "h"].includes(value)) return "holiday";
  if (["late"].includes(value)) return "late";
  return value;
};

const parseLocalDate = (dateStr) => {
  if (!dateStr) return new Date();
  if (dateStr instanceof Date) return dateStr;
  return /^\d{4}-\d{2}-\d{2}/.test(String(dateStr))
    ? parseISO(String(dateStr))
    : new Date(dateStr);
};

const getStatusClasses = (status) => {
  switch (status) {
    case "present":
      return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800/50";
    case "absent":
      return "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-900/20 dark:text-rose-400 dark:border-rose-800/50";
    case "late":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800/50";
    case "leave":
      return "bg-violet-50 text-violet-700 border-violet-200 dark:bg-violet-900/20 dark:text-violet-400 dark:border-violet-800/50";
    case "holiday":
      return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800/50";
    default:
      return "bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800/50 dark:text-slate-400 dark:border-slate-700";
  }
};

const getStatusDotColor = (status) => {
  switch (status) {
    case "present":
      return "bg-emerald-500";
    case "absent":
      return "bg-rose-500";
    case "late":
      return "bg-amber-500";
    case "leave":
      return "bg-violet-500";
    case "holiday":
      return "bg-amber-500";
    default:
      return "bg-slate-400";
  }
};

// Subtle full-row tint matching the status colour
const getRowBgClass = (status) => {
  switch (status) {
    case "present":
      return "bg-emerald-50/50 dark:bg-emerald-900/10 hover:bg-emerald-50 dark:hover:bg-emerald-900/20";
    case "absent":
      return "bg-rose-50/50 dark:bg-rose-900/10 hover:bg-rose-50 dark:hover:bg-rose-900/20";
    case "late":
      return "bg-amber-50/50 dark:bg-amber-900/10 hover:bg-amber-50 dark:hover:bg-amber-900/20";
    case "leave":
      return "bg-violet-50/50 dark:bg-violet-900/10 hover:bg-violet-50 dark:hover:bg-violet-900/20";
    case "holiday":
      return "bg-amber-50/60 dark:bg-amber-900/15 hover:bg-amber-100/70 dark:hover:bg-amber-900/25";
    default:
      return "hover:bg-slate-50 dark:hover:bg-slate-800/50";
  }
};

const getRecordCategory = (record, holidayMap) => {
  if (record.verificationStatus === "PENDING") return "pending";
  if (record.verificationStatus === "REJECTED") return "rejected";
  const status = record.status;
  const hasAttendanceStatus = ["present", "absent", "late", "leave", "onleave"].includes(status);
  if (status === "holiday" || (!hasAttendanceStatus && holidayMap.has(record.date))) {
    return "holiday";
  }
  if (status === "onleave") return "leave";
  return status || "other";
};

const getLeaveShortCode = (record) => {
  const lt = String(record.leaveType || "").toUpperCase();
  const st = String(record.status || "").toLowerCase();
  if (lt === "CASUAL" || ["cl", "casual"].includes(st)) return "CL";
  if (lt === "SICK" || ["sl", "sick"].includes(st)) return "SL";
  if (lt === "SPECIAL" || ["spl", "special"].includes(st)) return "SPL";
  return "P";
};

const getStatusLabel = (record, rowStatus) => {
  const lt = String(record.leaveType || "").toUpperCase();
  const st = String(record.status || "").toLowerCase();
  if (lt === "CASUAL" || ["cl", "casual"].includes(st)) return "Casual Leave (CL)";
  if (lt === "SICK" || ["sl", "sick"].includes(st)) return "Sick Leave (SL)";
  if (lt === "SPECIAL" || ["spl", "special"].includes(st)) return "Special Leave (SPL)";
  return rowStatus || "unknown";
};

const StatusBadge = ({ record, rowStatus, isHoliday }) => {
  if (isHoliday) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${getStatusClasses("holiday")}`}
      >
        <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getStatusDotColor("holiday")}`} />
        Holiday
      </span>
    );
  }
  if (record.verificationStatus === "PENDING") {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap bg-amber-50 text-amber-700 border-amber-300 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 animate-pulse motion-reduce:animate-none"
        title="Past attendance request awaiting instructor approval"
      >
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-amber-500" />
        Pending ({getLeaveShortCode(record)})
      </span>
    );
  }
  if (record.verificationStatus === "REJECTED") {
    return (
      <span
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap bg-rose-50 text-rose-700 border-rose-300 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800"
        title={record.rejectionReason || "Request rejected by instructor"}
      >
        <span className="w-1.5 h-1.5 rounded-full flex-shrink-0 bg-rose-500" />
        Rejected
      </span>
    );
  }
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border whitespace-nowrap ${getStatusClasses(rowStatus)}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${getStatusDotColor(rowStatus)}`} />
      <span className="capitalize">{getStatusLabel(record, rowStatus)}</span>
    </span>
  );
};

const AttendanceTable = React.memo(({
  attendanceRecords,
  holidays,
  onSelectDate,
  canMarkAttendance = false,
  canMarkPrevious = false,
}) => {
  const [activeFilter, setActiveFilter] = useState("all");

  const holidayMap = useMemo(
    () => (holidays instanceof Map ? holidays : new Map()),
    [holidays],
  );

  const mergedSortedRecords = useMemo(() => {
    const safeRecords = Array.isArray(attendanceRecords) ? attendanceRecords : [];
    const dateMap = new Map();

    safeRecords.forEach((record) => {
      if (!record?.date) return;
      dateMap.set(record.date, {
        ...record,
        status: normalizeStatus(record.attendanceStatus || record.status),
      });
    });

    holidayMap.forEach((holidayText, date) => {
      if (!dateMap.has(date)) {
        dateMap.set(date, {
          $id: `holiday-${date}`,
          date,
          status: "holiday",
          remarks: holidayText || "Holiday",
        });
      }
    });

    return Array.from(dateMap.values()).sort((a, b) =>
      String(b.date || "").localeCompare(String(a.date || "")),
    );
  }, [attendanceRecords, holidayMap]);

  const filterCounts = useMemo(() => {
    const counts = {
      all: mergedSortedRecords.length,
      present: 0,
      absent: 0,
      leave: 0,
      pending: 0,
      rejected: 0,
      holiday: 0,
    };
    mergedSortedRecords.forEach((rec) => {
      const cat = getRecordCategory(rec, holidayMap);
      if (cat in counts) counts[cat] += 1;
    });
    return counts;
  }, [mergedSortedRecords, holidayMap]);

  const filteredRecords = useMemo(() => {
    if (activeFilter === "all") return mergedSortedRecords;
    return mergedSortedRecords.filter(
      (rec) => getRecordCategory(rec, holidayMap) === activeFilter,
    );
  }, [mergedSortedRecords, holidayMap, activeFilter]);

  const filterPills = useMemo(() => {
    const base = [
      { id: "all", label: "All", count: filterCounts.all },
      { id: "present", label: "Present", count: filterCounts.present },
      { id: "absent", label: "Absent", count: filterCounts.absent },
      { id: "leave", label: "Leave", count: filterCounts.leave },
    ];
    if (filterCounts.pending > 0) {
      base.push({ id: "pending", label: "Pending", count: filterCounts.pending });
    }
    if (filterCounts.rejected > 0) {
      base.push({ id: "rejected", label: "Rejected", count: filterCounts.rejected });
    }
    if (filterCounts.holiday > 0) {
      base.push({ id: "holiday", label: "Holiday", count: filterCounts.holiday });
    }
    return base;
  }, [filterCounts]);

  if (mergedSortedRecords.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-10 bg-slate-50/70 dark:bg-slate-900/50 text-center">
        <p className="text-slate-500 dark:text-slate-400 text-sm font-semibold">
          No attendance records found for this month.
        </p>
        <p className="text-slate-400 dark:text-slate-500 text-xs mt-1">
          Switch months above or mark attendance from the Calendar view.
        </p>
      </div>
    );
  }

  const getRowActionLabel = (record, isHoliday) => {
    if (isHoliday || typeof onSelectDate !== "function") return null;
    if (record.verificationStatus === "PENDING") return "Manage";
    if (record.verificationStatus === "REJECTED") return "Re-submit";
    if (record.status === "absent" && canMarkAttendance && canMarkPrevious) return "Dispute";
    return "Details";
  };

  return (
    <div className="w-full">
      {/* Filter Pill Bar */}
      <div className="flex items-center gap-1.5 flex-wrap px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/60">
        <Filter className="w-3.5 h-3.5 text-slate-400 mr-0.5 shrink-0" />
        {filterPills.map((pill) => {
          const isActive = activeFilter === pill.id;
          return (
            <button
              key={pill.id}
              type="button"
              onClick={() => setActiveFilter(pill.id)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:border-indigo-300 dark:hover:border-indigo-700"
              }`}
            >
              <span>{pill.label}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  isActive
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-300"
                }`}
              >
                {pill.count}
              </span>
            </button>
          );
        })}
      </div>

      {filteredRecords.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-8 text-center">
          <p className="text-slate-500 dark:text-slate-400 text-xs font-semibold">
            No records match this filter.
          </p>
        </div>
      ) : (
        <>
          {/* Mobile Stacked Card Layout (< md) */}
          <div className="md:hidden divide-y divide-slate-100 dark:divide-slate-800">
            {filteredRecords.map((record) => {
              const status = record.status;
              const hasAttendanceStatus = ["present", "absent", "late", "leave", "onleave"].includes(status);
              const isHoliday = status === "holiday" || (!hasAttendanceStatus && holidayMap.has(record.date));
              const holidayText = holidayMap.get(record.date);
              const rowStatus = isHoliday ? "holiday" : status;
              const dateObj = parseLocalDate(record.date);
              const dateFmt = format(dateObj, "dd MMM yyyy");
              const dayFmt = format(dateObj, "EEEE");
              const timeIn = isHoliday ? "—" : formatAttendanceTime(record, "h:mm a");
              const actionLabel = getRowActionLabel(record, isHoliday);
              const cleanRemarks = isHoliday
                ? holidayText || record.remarks || "Public Holiday"
                : record.verificationStatus === "REJECTED" && record.rejectionReason
                ? `Rejected: ${record.rejectionReason}`
                : record.remarks
                ? String(record.remarks).replace("[CORRECTION_REQUEST]", "").trim()
                : null;

              const Wrapper = actionLabel ? "button" : "div";

              return (
                <Wrapper
                  key={record.$id || record.date}
                  type={actionLabel ? "button" : undefined}
                  onClick={actionLabel ? () => onSelectDate(record.date) : undefined}
                  className={`w-full text-left p-3.5 flex flex-col gap-2 transition-colors ${getRowBgClass(rowStatus)} ${actionLabel ? "cursor-pointer active:opacity-90" : ""}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-bold text-[13px] text-slate-900 dark:text-white leading-tight">
                        {dateFmt}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        {dayFmt}
                      </div>
                    </div>
                    <StatusBadge record={record} rowStatus={rowStatus} isHoliday={isHoliday} />
                  </div>

                  {cleanRemarks && (
                    <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                      {cleanRemarks}
                    </p>
                  )}

                  <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1 font-mono">
                      <Clock className="w-3 h-3" />
                      {timeIn}
                    </span>
                    {actionLabel && (
                      <span className="inline-flex items-center gap-0.5 font-bold text-indigo-600 dark:text-indigo-400">
                        {actionLabel}
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    )}
                  </div>
                </Wrapper>
              );
            })}
          </div>

          {/* Desktop Table Layout (md+) */}
          <div className="hidden md:block w-full overflow-x-auto">
            <table className="w-full text-left border-collapse text-[13px]">
              <colgroup>
                <col className="w-[120px]" />
                <col />
                <col className="w-[105px]" />
                <col className="w-[165px]" />
                {typeof onSelectDate === "function" && <col className="w-[90px]" />}
              </colgroup>
              <thead>
                <tr className="border-b border-slate-100 dark:border-slate-800">
                  <th className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold px-4 py-3 text-[10px] uppercase tracking-widest">
                    Date
                  </th>
                  <th className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold px-4 py-3 text-[10px] uppercase tracking-widest">
                    Remarks
                  </th>
                  <th className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold px-4 py-3 text-[10px] uppercase tracking-widest">
                    Time In
                  </th>
                  <th className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold px-4 py-3 text-[10px] uppercase tracking-widest">
                    Status
                  </th>
                  {typeof onSelectDate === "function" && (
                    <th className="bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-bold px-4 py-3 text-[10px] uppercase tracking-widest text-right">
                      Action
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f5f9] dark:divide-slate-800">
                {filteredRecords.map((record) => {
                  const status = record.status;
                  const hasAttendanceStatus = ["present", "absent", "late", "leave", "onleave"].includes(status);
                  const isHoliday = status === "holiday" || (!hasAttendanceStatus && holidayMap.has(record.date));
                  const holidayText = holidayMap.get(record.date);
                  const rowStatus = isHoliday ? "holiday" : status;
                  const dateObj = parseLocalDate(record.date);
                  const dateFmt = format(dateObj, "dd MMM");
                  const dayFmt = format(dateObj, "EEE");
                  const actionLabel = getRowActionLabel(record, isHoliday);

                  const borderColor =
                    {
                      present: "border-emerald-100 dark:border-emerald-900/20",
                      absent: "border-rose-100 dark:border-rose-900/20",
                      late: "border-amber-100 dark:border-amber-900/20",
                      leave: "border-violet-100 dark:border-violet-900/20",
                      holiday: "border-amber-100 dark:border-amber-900/20",
                    }[rowStatus] || "border-slate-100 dark:border-slate-800";

                  const remarksText = isHoliday
                    ? holidayText || record.remarks || "Public Holiday"
                    : record.verificationStatus === "REJECTED" && record.rejectionReason
                    ? `Rejected: ${record.rejectionReason}`
                    : record.remarks
                    ? String(record.remarks).replace("[CORRECTION_REQUEST]", "").trim()
                    : "—";

                  return (
                    <tr
                      key={record.$id || record.date}
                      onClick={actionLabel ? () => onSelectDate(record.date) : undefined}
                      className={`transition-colors ${getRowBgClass(rowStatus)} ${actionLabel ? "cursor-pointer" : ""}`}
                    >
                      <td className={`px-4 py-2.5 border-t ${borderColor}`}>
                        <div className="font-bold text-[13px] text-slate-900 dark:text-white">
                          {dateFmt}
                        </div>
                        <div className="text-[10px] text-slate-400">{dayFmt}</div>
                      </td>
                      <td
                        className={`px-4 py-2.5 font-medium text-slate-700 dark:text-slate-300 max-w-[320px] truncate border-t ${borderColor}`}
                        title={remarksText}
                      >
                        {remarksText}
                      </td>
                      <td
                        className={`px-4 py-2.5 font-mono text-[12px] text-slate-500 truncate border-t ${borderColor}`}
                      >
                        {isHoliday ? "—" : formatAttendanceTime(record, "h:mm a")}
                      </td>
                      <td className={`px-4 py-2.5 border-t ${borderColor}`}>
                        <StatusBadge record={record} rowStatus={rowStatus} isHoliday={isHoliday} />
                      </td>
                      {typeof onSelectDate === "function" && (
                        <td className={`px-4 py-2.5 border-t text-right ${borderColor}`}>
                          {actionLabel ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectDate(record.date);
                              }}
                              className="inline-flex items-center gap-0.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                            >
                              {actionLabel}
                              <ChevronRight className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <span className="text-slate-300 dark:text-slate-700">—</span>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
});

AttendanceTable.displayName = "AttendanceTable";

export default AttendanceTable;
