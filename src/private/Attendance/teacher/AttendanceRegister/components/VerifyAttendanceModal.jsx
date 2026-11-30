import React, { useState, useMemo, useEffect } from "react";
import { format } from "date-fns";
import {
  Check,
  X,
  Clock,
  CheckCheck,
  XCircle,
  AlertCircle,
  AlertTriangle,
  Calendar,
  ChevronDown,
  ChevronRight,
  Loader2,
  Search,
  CheckCircle2,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import { attendanceTrackingService } from "@/services/attendance/attendanceTrackingService";
import { toast } from "react-toastify";

const REJECTION_PRESETS = [
  "No prior intimation / unexcused absence",
  "Did not attend lecture or practical session",
  "Medical proof / documentation not provided",
  "Request submitted after acceptable window",
];

const parseLocalYmd = (dateStr) => {
  const m = String(dateStr || "")
    .trim()
    .match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
};

const getMonthKey = (dateStr) => {
  const m = String(dateStr || "")
    .trim()
    .match(/^(\d{4}-\d{2})/);
  return m ? m[1] : "unknown";
};

const getMonthLabel = (monthKey) => {
  if (!monthKey || monthKey === "unknown") return "Other Dates";
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(y, m - 1, 1);
  return Number.isNaN(dt.getTime()) ? monthKey : format(dt, "MMMM yyyy");
};

const formatDateDisplay = (dateStr) => {
  const dt = parseLocalYmd(dateStr);
  if (!dt || Number.isNaN(dt.getTime())) return String(dateStr || "—");
  return format(dt, "dd MMM yyyy (EEE)");
};

const getRequestedStatusInfo = (req) => {
  const config = attendanceTrackingService.getStatusConfig(
    req?.status || req?.attendanceStatus || "present",
    req?.leaveType,
  );
  return {
    code: config.code || "P",
    label: config.label || "Present",
    badgeClass: config.badgeClass || "",
  };
};

export const VerifyAttendanceModal = ({
  isOpen,
  onClose,
  batchId,
  teacherId,
  pendingRequests = [],
  students = [],
  holidays = null,
  currentMonth = null,
  onSuccess,
}) => {
  const [selectedIds, setSelectedIds] = useState(new Set());
  const [isProcessing, setIsProcessing] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeMonthFilter, setActiveMonthFilter] = useState("ALL");
  const [collapsedMonths, setCollapsedMonths] = useState(new Set());
  const [rejectingItem, setRejectingItem] = useState(null);
  const [bulkRejecting, setBulkRejecting] = useState(false);
  const [confirmApproveItems, setConfirmApproveItems] = useState(null);
  const [rejectionReasonText, setRejectionReasonText] = useState("");

  const currentRegisterMonthKey = useMemo(() => {
    if (!currentMonth) return null;
    try {
      return format(currentMonth, "yyyy-MM");
    } catch {
      return null;
    }
  }, [currentMonth]);

  // Keep selectedIds synced with live pendingRequests
  useEffect(() => {
    const validIds = new Set((pendingRequests || []).map((r) => r.$id));
    setSelectedIds((prev) => {
      if (prev.size === 0) return prev;
      const next = new Set();
      prev.forEach((id) => {
        if (validIds.has(id)) next.add(id);
      });
      return next.size === prev.size ? prev : next;
    });
  }, [pendingRequests]);

  const studentMap = useMemo(() => {
    const map = new Map();
    (students || []).forEach((s) => {
      if (s?.userId) map.set(s.userId, s);
    });
    return map;
  }, [students]);

  // Available months across all pending requests (newest first)
  const allMonthSummaries = useMemo(() => {
    const counts = new Map();
    (pendingRequests || []).forEach((req) => {
      const mk = getMonthKey(req.date);
      counts.set(mk, (counts.get(mk) || 0) + 1);
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([monthKey, count]) => ({
        monthKey,
        label: getMonthLabel(monthKey),
        count,
        isCurrentMonth: monthKey === currentRegisterMonthKey,
      }));
  }, [pendingRequests, currentRegisterMonthKey]);

  // Reset month filter to ALL if selected month no longer has requests
  useEffect(() => {
    if (
      activeMonthFilter !== "ALL" &&
      !allMonthSummaries.some((m) => m.monthKey === activeMonthFilter)
    ) {
      setActiveMonthFilter("ALL");
    }
  }, [activeMonthFilter, allMonthSummaries]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return (pendingRequests || []).filter((req) => {
      if (
        activeMonthFilter !== "ALL" &&
        getMonthKey(req.date) !== activeMonthFilter
      ) {
        return false;
      }
      if (!q) return true;
      const student = studentMap.get(req.userId);
      const studentName = String(
        student?.userName || student?.name || "",
      ).toLowerCase();
      const rollNumber = String(
        student?.rollNo || student?.rollNumber || "",
      ).toLowerCase();
      const dateStr = String(req.date || "").toLowerCase();
      const monthStr = getMonthLabel(getMonthKey(req.date)).toLowerCase();
      const remarks = String(req.remarks || "").toLowerCase();
      return (
        studentName.includes(q) ||
        rollNumber.includes(q) ||
        dateStr.includes(q) ||
        monthStr.includes(q) ||
        remarks.includes(q)
      );
    });
  }, [pendingRequests, studentMap, searchQuery, activeMonthFilter]);

  // Group visible filtered requests by month (newest month first; dates ascending inside each month)
  const groupedMonths = useMemo(() => {
    const map = new Map();
    filteredRequests.forEach((req) => {
      const mk = getMonthKey(req.date);
      if (!map.has(mk)) map.set(mk, []);
      map.get(mk).push(req);
    });

    return Array.from(map.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([monthKey, items]) => {
        const sortedItems = [...items].sort((a, b) => {
          const cmp = String(a.date || "").localeCompare(String(b.date || ""));
          if (cmp !== 0) return cmp;
          const na = String(studentMap.get(a.userId)?.userName || "");
          const nb = String(studentMap.get(b.userId)?.userName || "");
          return na.localeCompare(nb);
        });

        const statusBreakdown = {};
        let holidayCount = 0;
        let correctionCount = 0;
        sortedItems.forEach((item) => {
          const info = getRequestedStatusInfo(item);
          statusBreakdown[info.code] = (statusBreakdown[info.code] || 0) + 1;
          if (holidays?.has?.(String(item.date || "").slice(0, 10)))
            holidayCount++;
          if (item?.remarks?.includes("[CORRECTION_REQUEST]"))
            correctionCount++;
        });

        return {
          monthKey,
          label: getMonthLabel(monthKey),
          isCurrentMonth: monthKey === currentRegisterMonthKey,
          items: sortedItems,
          statusBreakdown,
          holidayCount,
          correctionCount,
        };
      });
  }, [filteredRequests, studentMap, holidays, currentRegisterMonthKey]);

  // Summarize selected requests for confirmation guardrails
  const selectedBreakdown = useMemo(() => {
    const items = (pendingRequests || []).filter((r) => selectedIds.has(r.$id));
    const byMonth = new Map();
    let holidayWarnings = 0;

    items.forEach((req) => {
      const mk = getMonthKey(req.date);
      if (!byMonth.has(mk))
        byMonth.set(mk, { monthKey: mk, label: getMonthLabel(mk), count: 0 });
      byMonth.get(mk).count++;
      if (holidays?.has?.(String(req.date || "").slice(0, 10)))
        holidayWarnings++;
    });

    return {
      items,
      monthList: Array.from(byMonth.values()).sort((a, b) =>
        b.monthKey.localeCompare(a.monthKey),
      ),
      spansMultipleMonths: byMonth.size > 1,
      holidayWarnings,
    };
  }, [pendingRequests, selectedIds, holidays]);

  const confirmSummary = useMemo(() => {
    if (!confirmApproveItems || confirmApproveItems.length === 0) return null;
    const byMonth = new Map();
    let holidayCount = 0;
    confirmApproveItems.forEach((req) => {
      const mk = getMonthKey(req.date);
      if (!byMonth.has(mk))
        byMonth.set(mk, { monthKey: mk, label: getMonthLabel(mk), count: 0 });
      byMonth.get(mk).count++;
      if (holidays?.has?.(String(req.date || "").slice(0, 10))) holidayCount++;
    });
    return {
      total: confirmApproveItems.length,
      months: Array.from(byMonth.values()).sort((a, b) =>
        b.monthKey.localeCompare(a.monthKey),
      ),
      holidayCount,
      hasDifferentMonth:
        currentRegisterMonthKey &&
        Array.from(byMonth.keys()).some((mk) => mk !== currentRegisterMonthKey),
    };
  }, [confirmApproveItems, holidays, currentRegisterMonthKey]);

  if (!isOpen) return null;

  const allVisibleSelected =
    filteredRequests.length > 0 &&
    filteredRequests.every((r) => selectedIds.has(r.$id));

  const toggleSelectVisible = () => {
    if (allVisibleSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredRequests.forEach((r) => next.delete(r.$id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        filteredRequests.forEach((r) => next.add(r.$id));
        return next;
      });
    }
  };

  const toggleSelectMonthGroup = (items) => {
    const allSelected =
      items.length > 0 && items.every((r) => selectedIds.has(r.$id));
    setSelectedIds((prev) => {
      const next = new Set(prev);
      items.forEach((r) => {
        if (allSelected) next.delete(r.$id);
        else next.add(r.$id);
      });
      return next;
    });
  };

  const toggleSelectRow = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleMonthCollapse = (monthKey) => {
    setCollapsedMonths((prev) => {
      const next = new Set(prev);
      if (next.has(monthKey)) next.delete(monthKey);
      else next.add(monthKey);
      return next;
    });
  };

  const toApproveAction = (req) => ({
    documentId: req.$id,
    action: "APPROVE",
    status: req.status || "present",
    attendanceStatus:
      req.attendanceStatus ||
      (req.status ? req.status.toUpperCase() : "PRESENT"),
    leaveType: req.leaveType || null,
  });

  const handleVerify = async (actionList) => {
    if (!actionList || actionList.length === 0) return;
    setIsProcessing(true);
    try {
      const verifyResult = await newAttendanceService.verifyAttendanceRequests({
        requests: actionList,
        teacherId,
        batchId,
      });

      toast.success(
        `Successfully processed ${actionList.length} attendance request(s)!`,
      );
      const processedSet = new Set(actionList.map((a) => a.documentId));
      const remainingCount = (pendingRequests || []).filter(
        (r) => !processedSet.has(r.$id),
      ).length;

      setSelectedIds((prev) => {
        const next = new Set(prev);
        processedSet.forEach((id) => next.delete(id));
        return next;
      });
      setRejectingItem(null);
      setBulkRejecting(false);
      setConfirmApproveItems(null);
      setRejectionReasonText("");

      if (typeof onSuccess === "function") {
        await onSuccess(verifyResult);
      }
      if (remainingCount === 0) {
        onClose();
      }
    } catch (error) {
      console.error("Failed to verify attendance requests:", error);
      toast.error(error.message || "Failed to process attendance requests.");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApproveSingle = (req) => {
    const isHoliday = holidays?.has?.(String(req.date || "").slice(0, 10));
    const isDifferentMonth =
      currentRegisterMonthKey &&
      getMonthKey(req.date) !== currentRegisterMonthKey;

    if (isHoliday || isDifferentMonth) {
      setRejectingItem(null);
      setBulkRejecting(false);
      setConfirmApproveItems([req]);
      return;
    }

    handleVerify([toApproveAction(req)]);
  };

  const handleRequestApproveSelected = () => {
    if (selectedBreakdown.items.length === 0) return;
    setRejectingItem(null);
    setBulkRejecting(false);
    setConfirmApproveItems(selectedBreakdown.items);
  };

  const handleConfirmApprove = () => {
    if (!confirmApproveItems || confirmApproveItems.length === 0) return;
    handleVerify(confirmApproveItems.map(toApproveAction));
  };

  const handleConfirmSingleReject = () => {
    if (!rejectingItem) return;
    handleVerify([
      {
        documentId: rejectingItem.$id,
        action: "REJECT",
        rejectionReason: rejectionReasonText.trim() || "Rejected by instructor",
      },
    ]);
  };

  const handleConfirmBulkReject = () => {
    const list = Array.from(selectedIds).map((id) => ({
      documentId: id,
      action: "REJECT",
      rejectionReason: rejectionReasonText.trim() || "Rejected by instructor",
    }));
    handleVerify(list);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl shadow-2xl max-w-3xl w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent dark:bg-amber-950/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shadow-xs shrink-0">
              <Clock className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 flex-wrap">
                <span>Approval Desk</span>
                <span className="px-2 py-0.5 text-xs font-bold bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-300 rounded-full border border-amber-300 dark:border-amber-700">
                  {pendingRequests.length} Pending
                </span>
                {allMonthSummaries.length > 1 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold bg-indigo-100 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 rounded-full border border-indigo-200 dark:border-indigo-800">
                    {allMonthSummaries.length} Months
                  </span>
                )}
              </h2>
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Grouped by month so you can verify requests per month without
                accidental approvals
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-400 flex items-center justify-center transition-all cursor-pointer disabled:opacity-50 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search, Month Filter Tabs & Bulk Action Bar */}
        <div className="p-3.5 sm:p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/70 dark:bg-slate-900/50 space-y-2.5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by student, roll no, date, month, or note..."
                className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>

            {/* Scoped Bulk Action Controls */}
            {filteredRequests.length > 0 && (
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <label className="flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 cursor-pointer select-none px-2 py-1.5 rounded-lg hover:bg-slate-200/70 dark:hover:bg-slate-800">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectVisible}
                    className="rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer"
                  />
                  <span>
                    {activeMonthFilter === "ALL"
                      ? `Select Visible (${filteredRequests.length})`
                      : `Select Month (${filteredRequests.length})`}
                  </span>
                </label>

                {selectedIds.size > 0 && (
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={handleRequestApproveSelected}
                      disabled={isProcessing}
                      className="px-3 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      <span>Approve ({selectedIds.size})</span>
                    </button>

                    <button
                      onClick={() => {
                        setBulkRejecting(true);
                        setRejectingItem(null);
                        setConfirmApproveItems(null);
                        setRejectionReasonText("");
                      }}
                      disabled={isProcessing}
                      className="px-3 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-xl shadow-xs transition-all flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>Reject ({selectedIds.size})</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Month Filter Pills */}
          {allMonthSummaries.length > 0 && (
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => setActiveMonthFilter("ALL")}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition cursor-pointer ${
                  activeMonthFilter === "ALL"
                    ? "bg-slate-900 text-white border-slate-900 dark:bg-indigo-600 dark:border-indigo-500"
                    : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
                }`}
              >
                All Months ({pendingRequests.length})
              </button>
              {allMonthSummaries.map((m) => {
                const isActive = activeMonthFilter === m.monthKey;
                return (
                  <button
                    key={m.monthKey}
                    type="button"
                    onClick={() => setActiveMonthFilter(m.monthKey)}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition flex items-center gap-1.5 cursor-pointer ${
                      isActive
                        ? "bg-indigo-600 text-white border-indigo-600 shadow-2xs"
                        : m.isCurrentMonth
                          ? "bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:bg-indigo-100"
                          : "bg-amber-50/70 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70 hover:bg-amber-100/80"
                    }`}
                  >
                    <Calendar className="w-3 h-3" />
                    <span>{m.label}</span>
                    <span
                      className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${
                        isActive
                          ? "bg-white/20 text-white"
                          : "bg-white/80 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200"
                      }`}
                    >
                      {m.count}
                    </span>
                    {m.isCurrentMonth && (
                      <span
                        className={`text-[9px] uppercase tracking-wider font-black ${isActive ? "text-indigo-100" : "text-indigo-600 dark:text-indigo-400"}`}
                      >
                        Current
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Cross-month selection warning */}
          {selectedBreakdown.spansMultipleMonths && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 text-[11px] font-bold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>
                Selected requests span {selectedBreakdown.monthList.length}{" "}
                months (
                {selectedBreakdown.monthList
                  .map((m) => `${m.label}: ${m.count}`)
                  .join(", ")}
                ). Review carefully before approving.
              </span>
            </div>
          )}
        </div>

        {/* Grouped Requests List */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {groupedMonths.length === 0 ? (
            <div className="flex flex-col items-center justify-center p-12 text-center">
              <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mb-3">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <h3 className="font-extrabold text-sm text-slate-800 dark:text-slate-200">
                No Pending Attendance Requests
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-sm">
                {searchQuery || activeMonthFilter !== "ALL"
                  ? "No pending requests match your current search or month filter."
                  : "All student past attendance requests have been reviewed and verified."}
              </p>
            </div>
          ) : (
            groupedMonths.map((group) => {
              const isCollapsed = collapsedMonths.has(group.monthKey);
              const allMonthSelected =
                group.items.length > 0 &&
                group.items.every((r) => selectedIds.has(r.$id));
              const someMonthSelected =
                !allMonthSelected &&
                group.items.some((r) => selectedIds.has(r.$id));

              return (
                <div
                  key={group.monthKey}
                  className={`rounded-2xl border overflow-hidden shadow-xs ${
                    group.isCurrentMonth
                      ? "border-indigo-200 dark:border-indigo-800/80 bg-white dark:bg-slate-900"
                      : "border-amber-200 dark:border-amber-800/70 bg-white dark:bg-slate-900"
                  }`}
                >
                  {/* Month Group Header */}
                  <div
                    className={`px-3.5 py-2.5 border-b flex flex-wrap items-center justify-between gap-2 ${
                      group.isCurrentMonth
                        ? "bg-indigo-50/90 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/80"
                        : "bg-amber-50/85 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/70"
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={allMonthSelected}
                        ref={(el) => {
                          if (el) el.indeterminate = someMonthSelected;
                        }}
                        onChange={() => toggleSelectMonthGroup(group.items)}
                        title={`Select all requests in ${group.label}`}
                        className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />

                      <button
                        type="button"
                        onClick={() => toggleMonthCollapse(group.monthKey)}
                        className="flex items-center gap-1.5 text-left cursor-pointer group/hdr"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-4 h-4 text-slate-500" />
                        ) : (
                          <ChevronDown className="w-4 h-4 text-slate-500" />
                        )}
                        <Calendar
                          className={`w-4 h-4 ${
                            group.isCurrentMonth
                              ? "text-indigo-600 dark:text-indigo-400"
                              : "text-amber-600 dark:text-amber-400"
                          }`}
                        />
                        <span className="font-extrabold text-sm text-slate-900 dark:text-white group-hover/hdr:underline">
                          {group.label}
                        </span>
                      </button>

                      <span className="px-2 py-0.5 rounded-full text-[11px] font-extrabold bg-white/90 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {group.items.length} request
                        {group.items.length > 1 ? "s" : ""}
                      </span>

                      {currentRegisterMonthKey && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wide border ${
                            group.isCurrentMonth
                              ? "bg-indigo-600 text-white border-indigo-600"
                              : "bg-amber-100 text-amber-800 border-amber-300 dark:bg-amber-950/80 dark:text-amber-300 dark:border-amber-700"
                          }`}
                        >
                          {group.isCurrentMonth
                            ? "Register Month"
                            : "Other Month"}
                        </span>
                      )}
                    </div>

                    {/* Month Status Summary Chips */}
                    <div className="flex items-center gap-1.5 flex-wrap text-[10px] font-bold">
                      {Object.entries(group.statusBreakdown).map(
                        ([code, count]) => (
                          <span
                            key={code}
                            className="px-2 py-0.5 rounded-md bg-white/85 dark:bg-slate-800/90 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700"
                          >
                            {count} {code}
                          </span>
                        ),
                      )}
                      {group.holidayCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-800 border border-rose-300 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800">
                          ⚠ {group.holidayCount} Holiday
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Month Rows */}
                  {!isCollapsed && (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {group.items.map((req) => {
                        const student = studentMap.get(req.userId);
                        const studentName =
                          student?.userName || student?.name || "Student";
                        const rollNumber =
                          student?.rollNo || student?.rollNumber || "-";
                        const isSelected = selectedIds.has(req.$id);
                        const dateDisplay = formatDateDisplay(req.date);
                        const info = getRequestedStatusInfo(req);
                        const isCorrection = req?.remarks?.includes(
                          "[CORRECTION_REQUEST]",
                        );
                        const holidayObj = holidays?.get?.(
                          String(req.date || "").slice(0, 10),
                        );

                        return (
                          <div
                            key={req.$id}
                            className={`p-3.5 transition-colors ${
                              isSelected
                                ? "bg-indigo-50/80 dark:bg-indigo-950/30"
                                : "hover:bg-slate-50/90 dark:hover:bg-slate-800/40"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-start gap-3 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelectRow(req.$id)}
                                  className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer shrink-0"
                                />

                                <div className="min-w-0">
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="text-[11px] font-bold text-slate-400 font-mono">
                                      #{rollNumber}
                                    </span>
                                    <span className="font-extrabold text-sm text-slate-900 dark:text-white">
                                      {studentName}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5 mt-1 text-xs font-semibold flex-wrap">
                                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 font-mono text-[11px] font-bold">
                                      {dateDisplay}
                                    </span>

                                    <span
                                      className={`px-2 py-0.5 rounded-md font-extrabold text-[11px] border ${info.badgeClass}`}
                                    >
                                      {info.code} · {info.label}
                                    </span>

                                    {isCorrection && (
                                      <span className="px-2 py-0.5 rounded-md font-black text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700">
                                        Correction on Absent
                                      </span>
                                    )}

                                    {holidayObj && (
                                      <span
                                        className="px-2 py-0.5 rounded-md font-black text-[10px] bg-rose-100 text-rose-800 dark:bg-rose-950/80 dark:text-rose-300 border border-rose-300 dark:border-rose-700 flex items-center gap-1"
                                        title={`Marked Holiday: ${holidayObj.holidayText || "Holiday"}`}
                                      >
                                        <AlertTriangle className="w-3 h-3" />
                                        <span>
                                          Holiday:{" "}
                                          {holidayObj.holidayText || "Holiday"}
                                        </span>
                                      </span>
                                    )}
                                  </div>

                                  {req.remarks && (
                                    <div className="mt-2 text-xs bg-slate-50 dark:bg-slate-800/70 px-2.5 py-2 rounded-xl border border-slate-200/70 dark:border-slate-700/70 text-slate-700 dark:text-slate-300 flex items-start gap-1.5">
                                      <MessageSquare className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" />
                                      <div className="leading-snug">
                                        <span className="font-bold text-[10px] uppercase tracking-wider text-slate-400 mr-1.5">
                                          Note:
                                        </span>
                                        <span>
                                          {req.remarks
                                            .replace("[CORRECTION_REQUEST]", "")
                                            .trim()}
                                        </span>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>

                              {/* Quick Row Action Buttons */}
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  onClick={() => handleApproveSingle(req)}
                                  disabled={isProcessing}
                                  className="px-2.5 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-900/60 border border-emerald-200 dark:border-emerald-800 transition-all font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  title={
                                    holidayObj
                                      ? "Holiday date — requires confirmation"
                                      : group.isCurrentMonth === false &&
                                          currentRegisterMonthKey
                                        ? "Different month — requires confirmation"
                                        : "Approve this request"
                                  }
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">
                                    Approve
                                  </span>
                                </button>

                                <button
                                  onClick={() => {
                                    setRejectingItem(req);
                                    setBulkRejecting(false);
                                    setConfirmApproveItems(null);
                                    setRejectionReasonText("");
                                  }}
                                  disabled={isProcessing}
                                  className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800 transition-all font-bold text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                                  title="Reject this request"
                                >
                                  <X className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">
                                    Reject
                                  </span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Inline Approval Confirmation Overlay (Prevents Accidental Approvals) */}
        {confirmSummary && (
          <div className="p-4 bg-emerald-50 dark:bg-emerald-950/90 border-t border-emerald-200 dark:border-emerald-800 animate-in slide-in-from-bottom duration-200">
            <div className="flex items-start justify-between gap-2 pb-2 mb-2 border-b border-emerald-200 dark:border-emerald-800/80">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span className="text-xs font-extrabold text-emerald-950 dark:text-emerald-100">
                  Confirm Approval of {confirmSummary.total} Request(s)
                </span>
              </div>
              <button
                onClick={() => setConfirmApproveItems(null)}
                disabled={isProcessing}
                className="text-emerald-700 dark:text-emerald-300 hover:underline text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                {confirmSummary.months.map((m) => (
                  <span
                    key={m.monthKey}
                    className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-900 border border-emerald-200 dark:border-emerald-800 font-bold text-emerald-900 dark:text-emerald-200"
                  >
                    {m.label}: {m.count}
                  </span>
                ))}
              </div>

              {(confirmSummary.holidayCount > 0 ||
                confirmSummary.hasDifferentMonth) && (
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-800 dark:text-amber-300 bg-amber-100/80 dark:bg-amber-950/70 px-2.5 py-1.5 rounded-lg border border-amber-300 dark:border-amber-700">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {confirmSummary.holidayCount > 0 &&
                      `Includes ${confirmSummary.holidayCount} request(s) on campus holiday date(s). `}
                    {confirmSummary.hasDifferentMonth &&
                      "Includes request(s) outside the currently open register month."}
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => setConfirmApproveItems(null)}
                  disabled={isProcessing}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmApprove}
                  disabled={isProcessing}
                  className="px-4 py-1.5 text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg shadow-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>Confirm & Approve ({confirmSummary.total})</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Inline Rejection Reason Modal Overlay */}
        {(rejectingItem || bulkRejecting) && (
          <div className="p-4 bg-rose-50 dark:bg-rose-950/90 border-t border-rose-200 dark:border-rose-800 animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-rose-200 dark:border-rose-800/80">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span className="text-xs font-bold text-rose-900 dark:text-rose-200">
                  {bulkRejecting
                    ? `Rejecting ${selectedIds.size} Selected Requests`
                    : `Reject Request for ${studentMap.get(rejectingItem?.userId)?.userName || "Student"} (${formatDateDisplay(rejectingItem?.date)})`}
                </span>
              </div>
              <button
                onClick={() => {
                  setRejectingItem(null);
                  setBulkRejecting(false);
                }}
                className="text-rose-500 hover:text-rose-700 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {REJECTION_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setRejectionReasonText(preset)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 border border-rose-200 dark:border-rose-800/60 text-rose-800 dark:text-rose-300 font-medium hover:bg-rose-100 transition-all cursor-pointer"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                rows={2}
                value={rejectionReasonText}
                onChange={(e) => setRejectionReasonText(e.target.value)}
                placeholder="Specify rejection reason to notify the student..."
                className="w-full text-xs p-2.5 rounded-xl border border-rose-200 dark:border-rose-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-rose-500"
              />

              <div className="flex justify-end gap-2 pt-1">
                <button
                  onClick={() => {
                    setRejectingItem(null);
                    setBulkRejecting(false);
                  }}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  onClick={
                    bulkRejecting
                      ? handleConfirmBulkReject
                      : handleConfirmSingleReject
                  }
                  disabled={isProcessing}
                  className="px-4 py-1.5 text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-lg shadow-xs flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  {isProcessing && (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  )}
                  <span>Confirm Rejection</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-900 text-xs">
          <span className="text-slate-500 dark:text-slate-400">
            {pendingRequests.length} pending request(s) across{" "}
            {allMonthSummaries.length || 0} month(s)
          </span>
          <button
            onClick={onClose}
            disabled={isProcessing}
            className="px-4 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};

export default VerifyAttendanceModal;
