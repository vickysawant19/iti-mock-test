import React, { useMemo } from "react";
import { classifyAttendanceStatus } from "../hooks/useAttendanceMatrix";

const BASE_FOOTER_ROWS = [
  {
    keyPrefix: "summary-present",
    label: "Present Students",
    shortCode: "P",
    countKey: "presentCount",
    category: "present",
    groupField: "rawPresentDays",
    color: "text-emerald-700 dark:text-emerald-400",
    badgeClass:
      "bg-emerald-100 text-emerald-800 border-emerald-300 dark:bg-emerald-950/80 dark:text-emerald-300 dark:border-emerald-800",
  },
  {
    keyPrefix: "summary-absent",
    label: "Absent Students",
    shortCode: "A",
    countKey: "absentCount",
    category: "absent",
    groupField: "absentDays",
    color: "text-rose-700 dark:text-rose-400",
    badgeClass:
      "bg-rose-100 text-rose-800 border-rose-300 dark:bg-rose-950/80 dark:text-rose-300 dark:border-rose-800",
  },
  {
    keyPrefix: "summary-cl",
    label: "Casual Leave",
    shortCode: "CL",
    countKey: "casualCount",
    category: "casual",
    groupField: "casualLeaves",
    color: "text-amber-700 dark:text-amber-400",
    badgeClass:
      "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-800",
  },
  {
    keyPrefix: "summary-sl",
    label: "Sick Leave",
    shortCode: "SL",
    countKey: "sickCount",
    category: "sick",
    groupField: "sickLeaves",
    color: "text-sky-700 dark:text-sky-400",
    badgeClass:
      "bg-sky-100 text-sky-800 border-sky-300 dark:bg-sky-950/80 dark:text-sky-300 dark:border-sky-800",
  },
  {
    keyPrefix: "summary-spl",
    label: "Special Leave",
    shortCode: "SPL",
    countKey: "specialCount",
    category: "special",
    groupField: "specialLeaves",
    color: "text-purple-700 dark:text-purple-400",
    badgeClass:
      "bg-purple-100 text-purple-800 border-purple-300 dark:bg-purple-950/80 dark:text-purple-300 dark:border-purple-800",
  },
  {
    keyPrefix: "summary-od",
    label: "On Duty",
    shortCode: "OD",
    countKey: "onDutyCount",
    category: "on_duty",
    groupField: null,
    color: "text-teal-700 dark:text-teal-400",
    badgeClass:
      "bg-teal-100 text-teal-800 border-teal-300 dark:bg-teal-950/80 dark:text-teal-300 dark:border-teal-800",
  },
];

const OPTIONAL_FOOTER_ROWS = [
  {
    keyPrefix: "summary-hd",
    label: "Half Day",
    shortCode: "HD",
    countKey: "halfDayCount",
    category: "half_day",
    groupField: null,
    color: "text-indigo-700 dark:text-indigo-400",
    badgeClass:
      "bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-800",
  },
  {
    keyPrefix: "summary-late",
    label: "Late",
    shortCode: "L",
    countKey: "lateCount",
    category: "late",
    groupField: null,
    color: "text-yellow-700 dark:text-yellow-400",
    badgeClass:
      "bg-yellow-100 text-yellow-800 border-yellow-300 dark:bg-yellow-950/80 dark:text-yellow-300 dark:border-yellow-800",
  },
];

const GROUP_COLUMNS = [
  {
    key: "workingDays",
    field: "workingDays",
    title: "Total Working Days",
    color: "text-slate-800 dark:text-slate-200",
    extraClass: "px-0.5",
  },
  {
    key: "rawPresentDays",
    field: "rawPresentDays",
    title: "Total Present Days",
    color: "text-emerald-700 dark:text-emerald-400",
    extraClass: "px-0.5",
  },
  {
    key: "absentDays",
    field: "absentDays",
    title: "Total Absent Days",
    color: "text-rose-700 dark:text-rose-400",
    extraClass: "px-0.5",
  },
  {
    key: "casualLeaves",
    field: "casualLeaves",
    title: "Total Casual Leaves (CL)",
    color: "text-amber-700 dark:text-amber-400",
    extraClass: "px-0.5",
  },
  {
    key: "sickLeaves",
    field: "sickLeaves",
    title: "Total Sick Leaves (SL)",
    color: "text-sky-700 dark:text-sky-400",
    extraClass: "px-0.5",
  },
  {
    key: "specialLeaves",
    field: "specialLeaves",
    title: "Total Special Leaves (SPL)",
    color: "text-purple-700 dark:text-purple-400",
    extraClass: "px-0.5",
  },
  {
    key: "percentage",
    field: "percentage",
    title: "Overall Attendance %",
    color: "text-indigo-700 dark:text-indigo-300",
    suffix: "%",
    extraClass: "px-0.5",
  },
];

const AttendanceTableFooter = ({
  students,
  monthDates,
  selectedMonth,
  holidays,
  attendanceMap,
  formatDate,
  dailyColumnTotals,
  groupColumnTotals,
  columnVisibility = { previous: true, daily: true, summary: true },
  compactView = false,
  nameWidthProp,
}) => {
  // Standardized Column Widths & Sticky Positions
  const isMobile = typeof window !== "undefined" && window.innerWidth < 640;
  const defaultNameWidth = compactView
    ? isMobile
      ? 120
      : 140
    : isMobile
      ? 140
      : 180;
  const nameWidth =
    nameWidthProp !== undefined ? nameWidthProp : defaultNameWidth;

  const nameColStyle = {
    width: `${nameWidth}px`,
    minWidth: `${nameWidth}px`,
    maxWidth: `${nameWidth}px`,
  };

  const cellPad = compactView
    ? "py-1 px-0.5 text-[10px]"
    : "py-1.5 px-1 text-[11px]";
  const stickyPad = compactView
    ? "py-1 px-2 text-[11px]"
    : "py-1.5 px-3 text-xs";

  const visibleRows = useMemo(() => {
    const activeOptional = OPTIONAL_FOOTER_ROWS.filter(({ countKey }) => {
      if (!dailyColumnTotals || dailyColumnTotals.size === 0) return false;
      for (const entry of dailyColumnTotals.values()) {
        if ((entry?.[countKey] || 0) > 0) return true;
      }
      return false;
    });

    return [
      ...BASE_FOOTER_ROWS,
      ...activeOptional,
      {
        keyPrefix: "summary-total",
        label: "Total Marked",
        shortCode: "Σ",
        countKey: "totalMarkedCount",
        category: null,
        groupField: null,
        isTotalRow: true,
        color: "text-indigo-700 dark:text-indigo-300",
        badgeClass:
          "bg-indigo-100 text-indigo-800 border-indigo-300 dark:bg-indigo-950/80 dark:text-indigo-300 dark:border-indigo-700",
      },
    ];
  }, [dailyColumnTotals]);

  const getDailyCount = (rowConfig, date, fullDate) => {
    if (dailyColumnTotals?.has(date)) {
      return dailyColumnTotals.get(date)?.[rowConfig.countKey] || 0;
    }
    let c = 0;
    (students || []).forEach((student) => {
      if (student.isTeacher) return;
      const s = attendanceMap?.get(student.userId)?.get(fullDate);
      const cat = classifyAttendanceStatus(s);
      if (!cat) return;
      if (rowConfig.isTotalRow || cat === rowConfig.category) c++;
    });
    return c;
  };

  const renderGroupCells = (groupData, groupName, rowConfig) => {
    const isPrev = groupName === "prev";
    const bgBase = rowConfig.isTotalRow
      ? isPrev
        ? "bg-emerald-100/80 dark:bg-emerald-950/60"
        : "bg-sky-100/80 dark:bg-sky-950/60"
      : isPrev
        ? "bg-slate-200/55 dark:bg-slate-800/85"
        : "bg-slate-200/55 dark:bg-slate-800/85";

    return GROUP_COLUMNS.map((col) => {
      const value = groupData?.[col.field];
      const showValue =
        rowConfig.isTotalRow ||
        (rowConfig.groupField && rowConfig.groupField === col.field);
      const formattedVal =
        value === undefined || value === null
          ? "—"
          : `${value}${col.suffix || ""}`;

      return (
        <td
          key={`${rowConfig.keyPrefix}-${groupName}-${col.key}`}
          title={`${isPrev ? "Previous Month" : "This Month"} ${col.title}: ${formattedVal}`}
          className={`${cellPad} border border-slate-300/80 dark:border-slate-700 text-center tabular-nums ${bgBase} ${
            showValue
              ? `${col.color} font-extrabold`
              : "text-slate-400 dark:text-slate-600 font-normal"
          }`}
        >
          {showValue ? formattedVal : "·"}
        </td>
      );
    });
  };

  return (
    <tfoot className="bg-slate-200/75 dark:bg-slate-800/95 font-bold border-t-[3px] border-indigo-500 dark:border-indigo-400 select-none">
      {visibleRows.map((rowConfig) => {
        const { keyPrefix, label, shortCode, color, badgeClass, isTotalRow } =
          rowConfig;
        const rowClass = isTotalRow
          ? "bg-indigo-100/95 dark:bg-indigo-950/90 border-t-2 border-indigo-300 dark:border-indigo-700"
          : "bg-slate-200/70 dark:bg-slate-800/90 hover:bg-indigo-50/90 dark:hover:bg-slate-700/80";
        const stickyBg = isTotalRow
          ? "bg-indigo-200/95 dark:bg-indigo-950 text-indigo-950 dark:text-white"
          : "bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200";

        return (
          <tr
            key={keyPrefix}
            className={`text-xs transition-colors ${rowClass}`}
          >
            {/* Previous Month Group Column Totals */}
            {columnVisibility.previous &&
              renderGroupCells(groupColumnTotals?.prev, "prev", rowConfig)}

            {/* Sticky Row Title Cell */}
            <td
              style={nameColStyle}
              title={label}
              className={`sticky left-0 ${stickyPad} border border-slate-300/80 dark:border-slate-700 ${stickyBg} z-20 box-border shadow-[4px_0_10px_-2px_rgba(0,0,0,0.08)]`}
            >
              <div className="flex items-center justify-between gap-1.5 min-w-0">
                <span className="truncate font-bold">{label}</span>
                <span
                  className={`shrink-0 inline-flex items-center justify-center px-1.5 py-0.5 rounded border text-[9px] font-black leading-none ${badgeClass}`}
                >
                  {shortCode}
                </span>
              </div>
            </td>

            {/* Daily Columns */}
            {columnVisibility.daily &&
              monthDates.map((date) => {
                const fullDate = formatDate
                  ? formatDate(
                      new Date(
                        selectedMonth.getFullYear(),
                        selectedMonth.getMonth(),
                        date,
                      ),
                      "yyyy-MM-dd",
                    )
                  : "";
                const isHoliday = holidays?.has(fullDate);
                const count = getDailyCount(rowConfig, date, fullDate);

                return (
                  <td
                    key={`${keyPrefix}-${date}`}
                    title={`${label} on ${fullDate}: ${count}`}
                    className={`${cellPad} border border-slate-300/80 dark:border-slate-700 text-center tabular-nums ${
                      isHoliday ? "bg-rose-100/70 dark:bg-rose-950/40" : ""
                    } ${
                      count > 0
                        ? `${color} font-extrabold`
                        : "text-slate-400 dark:text-slate-500 font-normal"
                    }`}
                  >
                    {isHoliday ? (count > 0 ? count : "-") : count}
                  </td>
                );
              })}

            {/* Monthly Summary Group Column Totals */}
            {columnVisibility.summary &&
              renderGroupCells(
                groupColumnTotals?.summary,
                "summary",
                rowConfig,
              )}
          </tr>
        );
      })}
    </tfoot>
  );
};

export default AttendanceTableFooter;
