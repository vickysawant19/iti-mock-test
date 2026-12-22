import React, { useMemo, useState, useEffect } from "react";
import {
  Search,
  CheckCircle2,
  UserX,
  Clock,
  AlertCircle,
  ClipboardList,
  CalendarOff,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import InteractiveAvatar from "@/components/components/InteractiveAvatar";
import { format, parseISO } from "date-fns";
import {
  ITI_COMPULSORY_THRESHOLD,
  classifyAttendanceRecord,
  formatLeaveCode,
} from "../utils/collegeAttendanceUtils";

function formatCheckInTime(isoStr) {
  if (!isoStr) return null;
  try {
    return format(parseISO(isoStr), "hh:mm a");
  } catch {
    return null;
  }
}

export default function BatchRosterModal({
  batch,
  onClose,
  profilesMap,
  loadingProfiles,
  viewPeriod = "daily",
  displayPeriodLabel = "",
  onOpenRegister,
}) {
  const [search, setSearch] = useState("");
  const [activeTab, setActiveTab] = useState("all");

  useEffect(() => {
    setSearch("");
    setActiveTab("all");
  }, [batch?.batchId, viewPeriod]);

  const isMonthly = viewPeriod === "monthly";

  const { rows, tabCounts } = useMemo(() => {
    if (!batch) return { rows: [], tabCounts: {} };

    const members = batch.members || [];

    if (isMonthly) {
      const statsMap = batch.monthlyStatsMap || new Map();
      const mapped = members.map((member) => {
        const studentId = member.studentId;
        const p = profilesMap?.get(studentId) || {};
        const stat = statsMap.get(studentId) || null;
        const workingDays = Number(stat?.workingDays || 0);
        const totalPresent = Number(stat?.totalPresent || 0);
        const leaves = stat
          ? Number(stat.casualLeaves || 0) +
            Number(stat.sickLeaves || 0) +
            Number(stat.specialLeaves || 0) +
            Number(stat.onDutyLeaves || 0)
          : 0;
        const pct =
          stat?.attendancePercentage != null
            ? Number(stat.attendancePercentage)
            : workingDays > 0
            ? (totalPresent / workingDays) * 100
            : null;
        const bucket =
          !stat || workingDays === 0
            ? "nodata"
            : pct >= ITI_COMPULSORY_THRESHOLD
            ? "on_track"
            : "below_80";

        return {
          memberId: member.$id || studentId,
          studentId,
          rollNumber: member.rollNumber || p.rollNumber || "N/A",
          name: p.userName || p.name || `Student (${String(studentId).slice(0, 6)})`,
          profileImage: p.profileImage || null,
          workingDays,
          totalPresent,
          leaves,
          pct,
          bucket,
        };
      });

      const counts = {
        all: mapped.length,
        on_track: mapped.filter((r) => r.bucket === "on_track").length,
        below_80: mapped.filter((r) => r.bucket === "below_80").length,
        nodata: mapped.filter((r) => r.bucket === "nodata").length,
      };

      const filtered = mapped
        .filter((item) => {
          if (search.trim()) {
            const q = search.toLowerCase();
            if (
              !item.name.toLowerCase().includes(q) &&
              !String(item.rollNumber).toLowerCase().includes(q)
            ) {
              return false;
            }
          }
          if (activeTab !== "all") return item.bucket === activeTab;
          return true;
        })
        .sort((a, b) => (a.pct ?? 999) - (b.pct ?? 999));

      return { rows: filtered, tabCounts: counts };
    }

    // Daily mode
    const attMap = new Map(
      (batch.attendanceRecords || []).map((r) => [r.userId, r])
    );

    const mapped = members.map((member) => {
      const studentId = member.studentId;
      const p = profilesMap?.get(studentId) || {};
      const att = attMap.get(studentId) || null;
      const classified = classifyAttendanceRecord(att);
      const bucket =
        classified.status === "late" || classified.status === "half_day"
          ? "present"
          : classified.status === "rejected"
          ? "unmarked"
          : classified.status;

      return {
        memberId: member.$id || studentId,
        studentId,
        rollNumber: member.rollNumber || p.rollNumber || "N/A",
        name: p.userName || p.name || `Student (${String(studentId).slice(0, 6)})`,
        profileImage: p.profileImage || null,
        bucket,
        rawStatus: classified.status,
        leaveType: classified.leaveType,
        verificationStatus: classified.verificationStatus,
        markedAt: att?.markedAt || att?.$createdAt || null,
        remarks: att?.remarks || "",
      };
    });

    const counts = {
      all: mapped.length,
      present: mapped.filter((r) => r.bucket === "present").length,
      leave: mapped.filter((r) => r.bucket === "leave").length,
      absent: mapped.filter((r) => r.bucket === "absent").length,
      pending: mapped.filter((r) => r.bucket === "pending").length,
      unmarked: mapped.filter((r) => r.bucket === "unmarked").length,
    };

    const filtered = mapped.filter((item) => {
      if (search.trim()) {
        const q = search.toLowerCase();
        if (
          !item.name.toLowerCase().includes(q) &&
          !String(item.rollNumber).toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      if (activeTab !== "all") return item.bucket === activeTab;
      return true;
    });

    return { rows: filtered, tabCounts: counts };
  }, [batch, profilesMap, search, activeTab, isMonthly]);

  const dailyTabs = [
    { key: "all", label: "All", activeClass: "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" },
    { key: "present", label: "Present", activeClass: "bg-emerald-600 text-white" },
    { key: "leave", label: "Leave", activeClass: "bg-amber-500 text-white" },
    { key: "absent", label: "Absent", activeClass: "bg-rose-600 text-white" },
    { key: "pending", label: "Pending", activeClass: "bg-sky-600 text-white" },
    { key: "unmarked", label: "Unmarked", activeClass: "bg-slate-600 text-white" },
  ];

  const monthlyTabs = [
    { key: "all", label: "All", activeClass: "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900" },
    { key: "on_track", label: `≥${ITI_COMPULSORY_THRESHOLD}%`, activeClass: "bg-emerald-600 text-white" },
    { key: "below_80", label: `<${ITI_COMPULSORY_THRESHOLD}%`, activeClass: "bg-rose-600 text-white" },
    { key: "nodata", label: "No Data", activeClass: "bg-slate-600 text-white" },
  ];

  const tabs = isMonthly ? monthlyTabs : dailyTabs;

  return (
    <Dialog open={!!batch} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[88vh] flex flex-col p-0 rounded-2xl overflow-hidden dark:bg-slate-900 dark:border-slate-800">
        {/* Header */}
        <div className="p-4 sm:p-5 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200/80 dark:border-slate-800 space-y-3.5">
          <div className="flex items-start justify-between gap-3 pr-6">
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-indigo-100 text-indigo-800 dark:bg-indigo-950/80 dark:text-indigo-300">
                  {batch?.tradeName}
                </span>
                {batch?.isHoliday && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-violet-100 text-violet-800 dark:bg-violet-950/80 dark:text-violet-300">
                    <CalendarOff size={11} />
                    {batch.holidayTitle || "Holiday"}
                  </span>
                )}
              </div>
              <DialogTitle className="text-lg sm:text-xl font-extrabold text-slate-900 dark:text-white mt-1 truncate">
                {batch?.batchName}
              </DialogTitle>
              <DialogDescription className="text-xs text-slate-500 dark:text-slate-400">
                {isMonthly
                  ? `Monthly attendance breakdown for ${displayPeriodLabel}`
                  : `Daily roster attendance for ${displayPeriodLabel}`}
              </DialogDescription>
            </div>

            {!batch?.isHoliday && (
              <div className="text-right shrink-0">
                <div className="text-2xl font-black text-indigo-600 dark:text-indigo-400">
                  {batch?.attendanceRateStr}%
                </div>
                <div className="text-[10px] font-semibold text-slate-400 uppercase">
                  {isMonthly ? "Monthly Avg" : "Rate Today"}
                </div>
              </div>
            )}
          </div>

          {/* Search & Tabs */}
          <div className="flex flex-col gap-2.5">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <Input
                placeholder="Search student name or roll number..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9 h-9 rounded-xl text-xs bg-white dark:bg-slate-900"
              />
            </div>

            <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
              {tabs.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap transition ${
                    activeTab === tab.key
                      ? tab.activeClass
                      : "bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  {tab.label} ({tabCounts[tab.key] || 0})
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 divide-y divide-slate-100 dark:divide-slate-800">
          {loadingProfiles ? (
            <div className="flex flex-col items-center justify-center py-14">
              <div className="w-8 h-8 rounded-full border-3 border-indigo-500/20 border-t-indigo-600 animate-spin mb-3" />
              <p className="text-xs font-semibold text-slate-400">
                Loading student profiles...
              </p>
            </div>
          ) : rows.length === 0 ? (
            <div className="text-center py-12 text-xs font-medium text-slate-400">
              No students match the selected filters.
            </div>
          ) : isMonthly ? (
            rows.map((student) => (
              <div
                key={student.memberId}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <InteractiveAvatar
                    src={student.profileImage}
                    fallbackText={student.name}
                    className="w-9 h-9 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                  />
                  <div className="min-w-0">
                    <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {student.name}
                    </h4>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      Roll: {student.rollNumber}
                      {student.workingDays > 0 &&
                        ` • ${student.totalPresent}/${student.workingDays} days`}
                      {student.leaves > 0 && ` • ${student.leaves} leave`}
                    </p>
                  </div>
                </div>

                {student.pct == null ? (
                  <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400 shrink-0">
                    No Data
                  </span>
                ) : (
                  <span
                    className={`px-2.5 py-1 rounded-lg text-xs font-extrabold shrink-0 ${
                      student.pct >= ITI_COMPULSORY_THRESHOLD
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300"
                        : "bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300"
                    }`}
                  >
                    {student.pct.toFixed(1)}%
                  </span>
                )}
              </div>
            ))
          ) : (
            rows.map((student) => {
              const checkIn = formatCheckInTime(student.markedAt);
              return (
                <div
                  key={student.memberId}
                  className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <InteractiveAvatar
                      src={student.profileImage}
                      fallbackText={student.name}
                      className="w-9 h-9 rounded-xl ring-1 ring-slate-200 dark:ring-slate-700 shrink-0"
                    />
                    <div className="min-w-0">
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                        {student.name}
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        Roll: {student.rollNumber}
                        {checkIn && ` • ${checkIn}`}
                        {student.remarks && ` • ${student.remarks}`}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0">
                    {student.bucket === "present" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300">
                        <CheckCircle2 size={12} />
                        {student.rawStatus === "late"
                          ? "Late"
                          : student.rawStatus === "half_day"
                          ? "Half Day"
                          : "Present"}
                      </span>
                    )}
                    {student.bucket === "leave" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300">
                        <AlertCircle size={12} />
                        {formatLeaveCode(student.leaveType)} Leave
                      </span>
                    )}
                    {student.bucket === "absent" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-rose-100 text-rose-800 dark:bg-rose-950/70 dark:text-rose-300">
                        <UserX size={12} />
                        Absent
                      </span>
                    )}
                    {student.bucket === "pending" && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold bg-sky-100 text-sky-800 dark:bg-sky-950/70 dark:text-sky-300">
                        <Clock size={12} />
                        Pending Review
                      </span>
                    )}
                    {student.bucket === "unmarked" && (
                      <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                        Unmarked
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-800/60 border-t border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            Showing {rows.length} student{rows.length === 1 ? "" : "s"}
          </span>

          <div className="flex items-center gap-2">
            {batch?.isOwnerBatch && (
              <Button
                type="button"
                size="sm"
                onClick={() => onOpenRegister(batch)}
                className="rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white gap-1.5"
              >
                <ClipboardList size={13} />
                Open Register
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              className="rounded-xl text-xs font-bold"
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
