import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import { Query, Channel } from "appwrite";
import { addDays, addMonths, format, parseISO } from "date-fns";
import { GraduationCap, Search } from "lucide-react";

import { selectUser } from "@/store/userSlice";
import { selectProfile } from "@/store/profileSlice";
import {
  selectActiveBatchData,
  selectActiveBatchId,
  selectActiveBatchInitialized,
  selectUserBatches,
  setActiveBatch,
} from "@/store/activeBatchSlice";
import { useListCollegesQuery } from "@/store/api/collegeApi";
import { useListTradesQuery } from "@/store/api/tradeApi";
import { useListBatchesQuery } from "@/store/api/batchApi";
import { appwriteService } from "@/services/core/appwriteClient";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import holidayService from "@/services/attendance/holidaysService";
import batchStudentService from "@/services/batch/batchStudentService";
import userProfileService from "@/services/auth/userProfileService";
import batchService from "@/services/batch/batchService";
import conf from "@/config/config";

import NoBatchTeacherView from "@/components/components/NoBatchTeacherView";
import { Button } from "@/components/ui/button";

import CollegeHeader from "./components/CollegeHeader";
import CollegeKpiStrip from "./components/CollegeKpiStrip";
import CollegeAlertStrip from "./components/CollegeAlertStrip";
import CollegeFilterDock from "./components/CollegeFilterDock";
import TradeMatrixView from "./components/TradeMatrixView";
import CollegeTableView from "./components/CollegeTableView";
import {
  buildCollegeAttendanceCsv,
  buildWhatsAppSummaryText,
  computeDailyCollegeStats,
  computeFilteredMetrics,
  computeMonthlyCollegeStats,
  downloadCsvFile,
  filterAndSortBatches,
} from "./utils/collegeAttendanceUtils";

const BatchRosterModal = lazy(() => import("./components/BatchRosterModal"));

const CollegeAttendance = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const user = useSelector(selectUser);
  const profile = useSelector(selectProfile);
  const isAdmin =
    user?.labels?.includes("admin") || profile?.role?.includes("Admin");

  const activeBatchData = useSelector(selectActiveBatchData);
  const activeBatchId = useSelector(selectActiveBatchId);
  const isActiveBatchInitialized = useSelector(selectActiveBatchInitialized);
  const userBatches = useSelector(selectUserBatches);

  const todayStr = useMemo(() => format(new Date(), "yyyy-MM-dd"), []);
  const currentMonthStr = useMemo(() => format(new Date(), "yyyy-MM"), []);

  // Core selection & period state
  const [selectedCollege, setSelectedCollege] = useState(null);
  const [viewPeriod, setViewPeriod] = useState("daily"); // 'daily' | 'monthly'
  const [selectedDate, setSelectedDate] = useState(todayStr);
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);

  // Data maps
  const [batchMembersMap, setBatchMembersMap] = useState(() => new Map());
  const [batchAttendanceMap, setBatchAttendanceMap] = useState(() => new Map());
  const [batchHolidayMap, setBatchHolidayMap] = useState(() => new Map());
  const [batchMonthlyStatsMap, setBatchMonthlyStatsMap] = useState(() => new Map());
  const [loadingMembers, setLoadingMembers] = useState(false);
  const [loadingStats, setLoadingStats] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [refreshTick, setRefreshTick] = useState(0);

  // Filters & view state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTradeFilter, setSelectedTradeFilter] = useState("all");
  const [selectedBatchFilter, setSelectedBatchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("percentage_desc");
  const [viewMode, setViewMode] = useState("matrix"); // 'matrix' | 'table'

  // Clipboard feedback
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Roster modal state + persistent profile cache
  const [rosterModalBatchId, setRosterModalBatchId] = useState(null);
  const [rosterProfilesVersion, setRosterProfilesVersion] = useState(0);
  const [loadingRosterProfiles, setLoadingRosterProfiles] = useState(false);
  const profileCacheRef = useRef(new Map());

  // Refs for race protection & realtime
  const fetchSeqRef = useRef(0);
  const membersFetchSeqRef = useRef(0);
  const selectedDateRef = useRef(selectedDate);
  const currentBatchIdsRef = useRef([]);
  const batchMembersMapRef = useRef(batchMembersMap);
  const subscriptionRef = useRef(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    selectedDateRef.current = selectedDate;
  }, [selectedDate]);

  useEffect(() => {
    batchMembersMapRef.current = batchMembersMap;
  }, [batchMembersMap]);

  const isSelectedDateToday = selectedDate === todayStr;
  const isSelectedMonthCurrent = selectedMonth === currentMonthStr;

  const formattedDisplayPeriod = useMemo(() => {
    try {
      if (viewPeriod === "monthly") {
        return format(parseISO(`${selectedMonth}-01`), "MMMM yyyy");
      }
      return format(parseISO(selectedDate), "EEE, MMM d, yyyy");
    } catch {
      return viewPeriod === "monthly" ? selectedMonth : selectedDate;
    }
  }, [viewPeriod, selectedDate, selectedMonth]);

  // 1. Fetch colleges
  const { data: collegeData, isLoading: collegeLoading } = useListCollegesQuery();

  const teacherActiveCollegeId = useMemo(() => {
    if (activeBatchData?.collegeId) {
      return typeof activeBatchData.collegeId === "object"
        ? activeBatchData.collegeId.$id
        : activeBatchData.collegeId;
    }
    const currentActive = userBatches.find(
      (b) => b.$id === activeBatchId || b.isCurrentBatch
    );
    if (currentActive?.collegeId) {
      return typeof currentActive.collegeId === "object"
        ? currentActive.collegeId.$id
        : currentActive.collegeId;
    }
    if (userBatches.length > 0 && userBatches[0]?.collegeId) {
      return typeof userBatches[0].collegeId === "object"
        ? userBatches[0].collegeId.$id
        : userBatches[0].collegeId;
    }
    return null;
  }, [activeBatchData, userBatches, activeBatchId]);

  // Auto-select teacher's active college once activeBatch initialization settles
  useEffect(() => {
    if (collegeLoading || !collegeData?.documents?.length || selectedCollege) {
      return;
    }

    if (teacherActiveCollegeId) {
      const matched = collegeData.documents.find(
        (c) => c.$id === teacherActiveCollegeId
      );
      if (matched) {
        setSelectedCollege(matched);
        return;
      }
    }

    if (isAdmin) {
      setSelectedCollege(collegeData.documents[0]);
      return;
    }

    // Wait for Redux activeBatch initialization before issuing any fallback query
    if (!isActiveBatchInitialized) return;

    if (user?.$id) {
      batchService
        .listBatches([
          Query.equal("teacherId", user.$id),
          Query.select(["collegeId"]),
          Query.limit(1),
        ])
        .then((res) => {
          const batchCollegeId =
            res?.documents?.[0]?.collegeId?.$id || res?.documents?.[0]?.collegeId;
          const teacherCol = collegeData.documents.find(
            (c) => c.$id === batchCollegeId
          );
          setSelectedCollege(teacherCol || collegeData.documents[0]);
        })
        .catch(() => {
          setSelectedCollege(collegeData.documents[0]);
        });
    } else {
      setSelectedCollege(collegeData.documents[0]);
    }
  }, [
    collegeData,
    collegeLoading,
    teacherActiveCollegeId,
    isAdmin,
    isActiveBatchInitialized,
    user?.$id,
    selectedCollege,
  ]);

  // 2. Fetch trades for selected college
  const tradeIds = useMemo(() => {
    if (!selectedCollege?.tradeIds) return [];
    return Array.isArray(selectedCollege.tradeIds) ? selectedCollege.tradeIds : [];
  }, [selectedCollege]);

  const { data: tradeData } = useListTradesQuery(
    [Query.equal("$id", tradeIds)],
    { skip: !selectedCollege || tradeIds.length === 0 }
  );

  // 3. Fetch active batches for selected college
  const { data: batchData } = useListBatchesQuery(
    [
      Query.equal("isActive", true),
      Query.equal("collegeId", selectedCollege?.$id || ""),
    ],
    { skip: !selectedCollege?.$id }
  );

  const batchList = useMemo(() => batchData?.documents || [], [batchData]);
  const batchIds = useMemo(() => batchList.map((b) => b.$id), [batchList]);
  const batchIdsKey = useMemo(() => [...batchIds].sort().join(","), [batchIds]);

  useEffect(() => {
    currentBatchIdsRef.current = batchIds;
  }, [batchIds]);

  // Reset filters when switching colleges
  const handleSelectCollege = useCallback((college) => {
    setSelectedCollege(college);
    setSelectedTradeFilter("all");
    setSelectedBatchFilter("all");
    setStatusFilter("all");
    setRosterModalBatchId(null);
  }, []);

  // Effect A: Fetch batch enrollments ONCE per college / batch list (never on date change)
  useEffect(() => {
    if (!batchIdsKey) {
      setBatchMembersMap(new Map());
      return;
    }

    const seq = ++membersFetchSeqRef.current;
    setLoadingMembers(true);

    batchStudentService
      .getStudentsForBatches(batchIdsKey.split(","))
      .then((memMap) => {
        if (seq !== membersFetchSeqRef.current) return;
        setBatchMembersMap(memMap);
      })
      .catch((err) => {
        if (seq !== membersFetchSeqRef.current) return;
        console.error("Error fetching college batch students:", err);
        toast.error("Failed to load enrolled students for this college.");
      })
      .finally(() => {
        if (seq === membersFetchSeqRef.current) {
          setLoadingMembers(false);
        }
      });
  }, [batchIdsKey, refreshTick]);

  // Effect B: Fetch daily attendance + holidays (2 calls) OR monthly stats (1 call)
  useEffect(() => {
    if (!batchIdsKey) {
      setBatchAttendanceMap(new Map());
      setBatchHolidayMap(new Map());
      setBatchMonthlyStatsMap(new Map());
      return;
    }

    const ids = batchIdsKey.split(",");
    const seq = ++fetchSeqRef.current;

    if (refreshTick > 0) setIsRefreshing(true);
    else setLoadingStats(true);

    const run = async () => {
      try {
        if (viewPeriod === "daily") {
          const [attMap, holMap] = await Promise.all([
            newAttendanceService.getAttendanceForBatchesByDate(ids, selectedDate),
            holidayService.getHolidaysForBatchesByDate(ids, selectedDate),
          ]);
          if (seq !== fetchSeqRef.current) return;
          setBatchAttendanceMap(attMap);
          setBatchHolidayMap(holMap);
        } else {
          const statsMap = await newAttendanceService.getMonthlyStatsForBatches(
            ids,
            selectedMonth
          );
          if (seq !== fetchSeqRef.current) return;
          setBatchMonthlyStatsMap(statsMap);
        }
      } catch (err) {
        if (seq !== fetchSeqRef.current) return;
        console.error("Error fetching college attendance stats:", err);
        toast.error("Failed to load attendance data.");
      } finally {
        if (seq === fetchSeqRef.current) {
          setLoadingStats(false);
          setIsRefreshing(false);
        }
      }
    };

    run();
  }, [batchIdsKey, viewPeriod, selectedDate, selectedMonth, refreshTick]);

  const handleRefresh = useCallback(() => {
    setRefreshTick((t) => t + 1);
  }, []);

  // Fixed Realtime Subscription: only live for Daily + Today, filters by date + enrolled members + deduplicates by $id
  useEffect(() => {
    isMountedRef.current = true;
    if (
      viewPeriod !== "daily" ||
      !isSelectedDateToday ||
      !selectedCollege ||
      !batchIdsKey
    ) {
      return undefined;
    }

    let cancelled = false;

    const setup = async () => {
      try {
        const realtime = appwriteService.getRealtime();
        const channel = Channel.tablesdb(conf.databaseId)
          .table(conf.newAttendanceCollectionId)
          .row();

        const sub = await realtime.subscribe(channel, (response) => {
          if (!isMountedRef.current || cancelled) return;
          const doc = response.payload;
          if (!doc?.batchId || !doc?.$id) return;

          // 1. Must match currently selected date
          const docDate = String(doc.date || "").substring(0, 10);
          if (docDate !== selectedDateRef.current) return;

          // 2. Must belong to a batch in the selected college
          if (!currentBatchIdsRef.current.includes(doc.batchId)) return;

          // 3. Must belong to an enrolled student (never inject teacher rows)
          const members = batchMembersMapRef.current.get(doc.batchId) || [];
          if (!members.some((m) => m.studentId === doc.userId)) return;

          const events = response.events || [];
          const isCreate = events.some((e) => e.endsWith(".create"));
          const isUpdate = events.some((e) => e.endsWith(".update"));
          const isDelete = events.some((e) => e.endsWith(".delete"));

          setBatchAttendanceMap((prev) => {
            const next = new Map(prev);
            const currentDocs = next.get(doc.batchId) || [];

            if (isDelete) {
              next.set(
                doc.batchId,
                currentDocs.filter((d) => d.$id !== doc.$id)
              );
            } else if (isCreate || isUpdate) {
              const idx = currentDocs.findIndex((d) => d.$id === doc.$id);
              if (idx >= 0) {
                const copy = [...currentDocs];
                copy[idx] = doc;
                next.set(doc.batchId, copy);
              } else {
                next.set(doc.batchId, [...currentDocs, doc]);
              }
            }
            return next;
          });
        });

        if (cancelled && sub && typeof sub.unsubscribe === "function") {
          sub.unsubscribe();
          return;
        }
        subscriptionRef.current = sub;
      } catch (err) {
        console.error("College attendance realtime subscription failed:", err);
      }
    };

    setup();

    return () => {
      cancelled = true;
      isMountedRef.current = false;
      const sub = subscriptionRef.current;
      if (sub && typeof sub.unsubscribe === "function") {
        sub.unsubscribe();
      }
      subscriptionRef.current = null;
    };
  }, [viewPeriod, isSelectedDateToday, selectedCollege, batchIdsKey]);

  // Compute daily or monthly stats
  const computedData = useMemo(() => {
    const trades = tradeData?.documents || [];
    if (viewPeriod === "monthly") {
      return computeMonthlyCollegeStats({
        batches: batchList,
        trades,
        batchMembersMap,
        batchMonthlyStatsMap,
        activeBatchId,
        userBatches,
      });
    }
    return computeDailyCollegeStats({
      batches: batchList,
      trades,
      batchMembersMap,
      batchAttendanceMap,
      batchHolidayMap,
      selectedDate,
      activeBatchId,
      userBatches,
    });
  }, [
    viewPeriod,
    batchList,
    tradeData,
    batchMembersMap,
    batchAttendanceMap,
    batchHolidayMap,
    batchMonthlyStatsMap,
    selectedDate,
    activeBatchId,
    userBatches,
  ]);

  const filteredBatches = useMemo(
    () =>
      filterAndSortBatches({
        batches: computedData.allBatches,
        searchQuery,
        selectedTradeFilter,
        selectedBatchFilter,
        statusFilter,
        sortBy,
      }),
    [
      computedData.allBatches,
      searchQuery,
      selectedTradeFilter,
      selectedBatchFilter,
      statusFilter,
      sortBy,
    ]
  );

  const filteredMetrics = useMemo(
    () => computeFilteredMetrics(filteredBatches, viewPeriod),
    [filteredBatches, viewPeriod]
  );

  // Period change handlers
  const handleChangeViewPeriod = useCallback((nextPeriod) => {
    setViewPeriod(nextPeriod);
    setStatusFilter("all");
    setSortBy((prev) => {
      if (nextPeriod === "monthly" && prev === "absent_desc") return "below80_desc";
      if (nextPeriod === "daily" && prev === "below80_desc") return "absent_desc";
      return prev;
    });
  }, []);

  const handleStepDate = useCallback(
    (delta) => {
      try {
        const next = format(addDays(parseISO(selectedDate), delta), "yyyy-MM-dd");
        if (next <= todayStr) setSelectedDate(next);
      } catch {
        // ignore invalid date input
      }
    },
    [selectedDate, todayStr]
  );

  const handleStepMonth = useCallback(
    (delta) => {
      try {
        const next = format(addMonths(parseISO(`${selectedMonth}-01`), delta), "yyyy-MM");
        if (next <= currentMonthStr) setSelectedMonth(next);
      } catch {
        // ignore invalid month input
      }
    },
    [selectedMonth, currentMonthStr]
  );

  // Open Attendance Register directly for an owned batch
  const handleOpenRegister = useCallback(
    (batch) => {
      if (!batch?.batchId) return;
      const targetMonth =
        viewPeriod === "monthly" ? selectedMonth : selectedDate.slice(0, 7);

      if (batch.batchId !== activeBatchId && user?.$id) {
        dispatch(
          setActiveBatch({
            batchId: batch.batchId,
            userId: user.$id,
            isTeacher: true,
            currentBatches: userBatches,
          })
        );
      }

      navigate(
        `/attendance/register?batchId=${encodeURIComponent(batch.batchId)}&month=${encodeURIComponent(targetMonth)}`
      );
    },
    [viewPeriod, selectedMonth, selectedDate, activeBatchId, user?.$id, userBatches, dispatch, navigate]
  );

  const handleOpenMyRegister = useCallback(() => {
    if (!activeBatchData?.$id) return;
    handleOpenRegister({ batchId: activeBatchData.$id });
  }, [activeBatchData?.$id, handleOpenRegister]);

  // Roster modal open with profile cache
  const handleOpenRoster = useCallback(async (batchItem) => {
    setRosterModalBatchId(batchItem.batchId);
    const userIds = (batchItem.members || []).map((m) => m.studentId).filter(Boolean);
    const missingIds = userIds.filter((id) => !profileCacheRef.current.has(id));

    if (missingIds.length === 0) return;

    setLoadingRosterProfiles(true);
    try {
      const fetched = await userProfileService.getProfilesByUserIds(missingIds);
      fetched.forEach((value, key) => {
        profileCacheRef.current.set(key, value);
      });
      setRosterProfilesVersion((v) => v + 1);
    } catch (err) {
      console.error("Error fetching roster profiles:", err);
      toast.error("Could not load some student profiles.");
    } finally {
      setLoadingRosterProfiles(false);
    }
  }, []);

  const rosterModalBatch = useMemo(() => {
    if (!rosterModalBatchId) return null;
    return computedData.allBatches.find((b) => b.batchId === rosterModalBatchId) || null;
  }, [rosterModalBatchId, computedData.allBatches]);

  const rosterProfilesMap = useMemo(() => {
    void rosterProfilesVersion;
    return new Map(profileCacheRef.current);
  }, [rosterProfilesVersion]);

  // CSV export (Blob-based, safe with #, &, Unicode)
  const handleExportCsv = useCallback(() => {
    if (filteredBatches.length === 0) return;
    const periodTag = viewPeriod === "monthly" ? selectedMonth : selectedDate;
    const collegeName = selectedCollege?.collageName || "College";
    const csv = buildCollegeAttendanceCsv({
      batches: filteredBatches,
      collegeName,
      dateLabel: periodTag,
      viewPeriod,
    });
    const safeName = collegeName.replace(/[^\w\-]+/g, "_");
    downloadCsvFile(csv, `Attendance_${safeName}_${viewPeriod}_${periodTag}.csv`);
    toast.success("Attendance CSV exported.");
  }, [filteredBatches, viewPeriod, selectedMonth, selectedDate, selectedCollege]);

  // Copy WhatsApp / Principal summary
  const handleCopySummary = useCallback(async () => {
    const summaryText = buildWhatsAppSummaryText({
      collegeName: selectedCollege?.collageName || "College",
      dateLabel: formattedDisplayPeriod,
      viewPeriod,
      overall: computedData.overall,
      batches: filteredBatches,
    });

    try {
      await navigator.clipboard.writeText(summaryText);
      setCopiedSummary(true);
      toast.success("Attendance summary copied to clipboard.");
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      toast.error("Could not access clipboard. Please copy manually.");
    }
  }, [selectedCollege, formattedDisplayPeriod, viewPeriod, computedData.overall, filteredBatches]);

  const handleResetFilters = useCallback(() => {
    setSearchQuery("");
    setSelectedTradeFilter("all");
    setSelectedBatchFilter("all");
    setStatusFilter("all");
  }, []);

  if (collegeLoading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[70vh] bg-slate-50 dark:bg-slate-950">
        <div className="relative">
          <div className="w-14 h-14 rounded-2xl border-4 border-indigo-500/20 border-t-indigo-600 animate-spin" />
          <div className="absolute inset-0 flex items-center justify-center">
            <GraduationCap className="w-5 h-5 text-indigo-600" />
          </div>
        </div>
        <p className="mt-3 text-sm font-semibold text-slate-600 dark:text-slate-400">
          Loading College Attendance...
        </p>
      </div>
    );
  }

  if (!isAdmin && userBatches.length === 0 && isActiveBatchInitialized) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-4 md:p-6 pb-24 flex items-center justify-center">
        <NoBatchTeacherView isTeacher={true} />
      </div>
    );
  }

  const isBusyLoading = loadingMembers || loadingStats;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 pb-20">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4">
        <CollegeHeader
          selectedCollege={selectedCollege}
          colleges={collegeData?.documents || []}
          onSelectCollege={handleSelectCollege}
          isAdmin={isAdmin}
          activeBatchName={activeBatchData?.BatchName || ""}
          viewPeriod={viewPeriod}
          onChangeViewPeriod={handleChangeViewPeriod}
          selectedDate={selectedDate}
          todayStr={todayStr}
          isSelectedDateToday={isSelectedDateToday}
          onChangeDate={setSelectedDate}
          onStepDate={handleStepDate}
          selectedMonth={selectedMonth}
          currentMonthStr={currentMonthStr}
          isSelectedMonthCurrent={isSelectedMonthCurrent}
          onChangeMonth={setSelectedMonth}
          onStepMonth={handleStepMonth}
          formattedDisplayPeriod={formattedDisplayPeriod}
          onRefresh={handleRefresh}
          isRefreshing={isRefreshing}
          loadingStats={isBusyLoading}
          onExportCsv={handleExportCsv}
          canExport={filteredBatches.length > 0}
          onCopySummary={handleCopySummary}
          copiedSummary={copiedSummary}
        />

        <CollegeKpiStrip
          filteredMetrics={filteredMetrics}
          overall={computedData.overall}
          viewPeriod={viewPeriod}
          statusFilter={statusFilter}
          onSelectStatusFilter={setStatusFilter}
        />

        <CollegeAlertStrip
          overall={computedData.overall}
          viewPeriod={viewPeriod}
          statusFilter={statusFilter}
          onSelectStatusFilter={setStatusFilter}
          hasActiveBatch={Boolean(activeBatchData?.$id)}
          onOpenMyRegister={handleOpenMyRegister}
        />

        <CollegeFilterDock
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          selectedBatchFilter={selectedBatchFilter}
          onBatchFilterChange={setSelectedBatchFilter}
          hasActiveBatch={Boolean(activeBatchData?.$id)}
          allBatches={computedData.allBatches}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          sortBy={sortBy}
          onSortByChange={setSortBy}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          trades={computedData.trades}
          selectedTradeFilter={selectedTradeFilter}
          onTradeFilterChange={setSelectedTradeFilter}
          viewPeriod={viewPeriod}
        />

        {isBusyLoading ? (
          <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-slate-800">
            <div className="w-10 h-10 rounded-xl border-4 border-indigo-500/20 border-t-indigo-600 animate-spin mb-3" />
            <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
              {viewPeriod === "monthly"
                ? "Loading monthly ITI attendance stats..."
                : "Loading college attendance..."}
            </p>
          </div>
        ) : filteredBatches.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-center p-6">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400 mb-3">
              <Search size={22} />
            </div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              No matching batches found
            </h3>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mt-1 mb-4">
              Try adjusting your search query, trade filter, or selected period.
            </p>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleResetFilters}
              className="rounded-xl text-xs font-bold"
            >
              Reset Filters
            </Button>
          </div>
        ) : viewMode === "table" ? (
          <CollegeTableView
            filteredBatches={filteredBatches}
            viewPeriod={viewPeriod}
            onOpenRoster={handleOpenRoster}
            onOpenRegister={handleOpenRegister}
          />
        ) : (
          <TradeMatrixView
            trades={computedData.trades}
            filteredBatches={filteredBatches}
            selectedTradeFilter={selectedTradeFilter}
            viewPeriod={viewPeriod}
            onOpenRoster={handleOpenRoster}
            onOpenRegister={handleOpenRegister}
          />
        )}

        {rosterModalBatch && (
          <Suspense fallback={null}>
            <BatchRosterModal
              batch={rosterModalBatch}
              onClose={() => setRosterModalBatchId(null)}
              profilesMap={rosterProfilesMap}
              loadingProfiles={loadingRosterProfiles}
              viewPeriod={viewPeriod}
              displayPeriodLabel={formattedDisplayPeriod}
              onOpenRegister={handleOpenRegister}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
};

export default CollegeAttendance;
