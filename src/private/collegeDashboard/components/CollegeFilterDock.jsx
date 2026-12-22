import React from "react";
import { Search, Layers, LayoutGrid, Table as TableIcon, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ITI_COMPULSORY_THRESHOLD } from "../utils/collegeAttendanceUtils";

const CollegeFilterDock = React.memo(function CollegeFilterDock({
  searchQuery,
  onSearchChange,
  selectedBatchFilter,
  onBatchFilterChange,
  hasActiveBatch,
  allBatches = [],
  statusFilter,
  onStatusFilterChange,
  sortBy,
  onSortByChange,
  viewMode,
  onViewModeChange,
  trades = [],
  selectedTradeFilter,
  onTradeFilterChange,
  viewPeriod,
}) {
  const isMonthly = viewPeriod === "monthly";

  return (
    <div className="rounded-2xl bg-white dark:bg-slate-900 p-3.5 sm:p-4 border border-slate-200/80 dark:border-slate-800 shadow-xs space-y-3">
      {/* Top Row: Search + Controls */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5">
        <div className="relative flex-1 min-w-[200px]">
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
          />
          <Input
            placeholder="Search batch or trade..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            className="pl-9 pr-8 h-9 rounded-xl bg-slate-50 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
              aria-label="Clear search"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Batch Scope */}
          <Select value={selectedBatchFilter} onValueChange={onBatchFilterChange}>
            <SelectTrigger className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[140px]">
              <SelectValue placeholder="Filter Batch" />
            </SelectTrigger>
            <SelectContent className="dark:bg-slate-800 dark:border-slate-700 rounded-xl">
              <SelectItem value="all">All Batches</SelectItem>
              {hasActiveBatch && (
                <SelectItem
                  value="active_only"
                  className="font-bold text-amber-600 dark:text-amber-400"
                >
                  My Active Batch
                </SelectItem>
              )}
              {allBatches.map((b) => (
                <SelectItem key={b.batchId} value={b.batchId}>
                  {b.batchName}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* 80% ITI Health Filter */}
          <Select value={statusFilter} onValueChange={onStatusFilterChange}>
            <SelectTrigger className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[145px]">
              <SelectValue placeholder="Health State" />
            </SelectTrigger>
            <SelectContent className="dark:bg-slate-800 dark:border-slate-700 rounded-xl">
              <SelectItem value="all">All Health States</SelectItem>
              <SelectItem value="on_track">
                On Track (≥{ITI_COMPULSORY_THRESHOLD}%)
              </SelectItem>
              <SelectItem value="below_80">
                Below {ITI_COMPULSORY_THRESHOLD}% ITI
              </SelectItem>
              <SelectItem value="watchlist">Watchlist (65–79%)</SelectItem>
              <SelectItem value="critical">Critical (&lt;65%)</SelectItem>
              <SelectItem value="unmarked">Unmarked</SelectItem>
              {!isMonthly && <SelectItem value="pending">Pending Review</SelectItem>}
              {!isMonthly && <SelectItem value="holiday">Holiday</SelectItem>}
            </SelectContent>
          </Select>

          {/* Sort */}
          <Select value={sortBy} onValueChange={onSortByChange}>
            <SelectTrigger className="h-9 px-3 rounded-xl bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-xs font-semibold min-w-[145px]">
              <SelectValue placeholder="Sort By" />
            </SelectTrigger>
            <SelectContent className="dark:bg-slate-800 dark:border-slate-700 rounded-xl">
              <SelectItem value="percentage_desc">Highest %</SelectItem>
              <SelectItem value="percentage_asc">Lowest %</SelectItem>
              <SelectItem value="students_desc">Most Enrolled</SelectItem>
              {isMonthly ? (
                <SelectItem value="below80_desc">Most Below 80%</SelectItem>
              ) : (
                <SelectItem value="absent_desc">Most Absent</SelectItem>
              )}
              <SelectItem value="name_asc">Batch Name (A–Z)</SelectItem>
            </SelectContent>
          </Select>

          {/* View Mode Toggle */}
          <div className="inline-flex items-center bg-slate-100 dark:bg-slate-800 rounded-xl p-0.5 border border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => onViewModeChange("matrix")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1 ${
                viewMode === "matrix"
                  ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
              title="Trade Matrix View"
            >
              <LayoutGrid size={14} />
              <span className="hidden sm:inline">Matrix</span>
            </button>
            <button
              type="button"
              onClick={() => onViewModeChange("table")}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold transition inline-flex items-center gap-1 ${
                viewMode === "table"
                  ? "bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-300 shadow-xs"
                  : "text-slate-500 hover:text-slate-900 dark:hover:text-white"
              }`}
              title="Comparison Table View"
            >
              <TableIcon size={14} />
              <span className="hidden sm:inline">Table</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Row: Trade Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-2 border-t border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={() => onTradeFilterChange("all")}
          className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition inline-flex items-center gap-1.5 ${
            selectedTradeFilter === "all"
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
          }`}
        >
          <Layers size={12} />
          All Trades ({trades.length})
        </button>

        {trades.map((trade) => {
          const isSelected = selectedTradeFilter === trade.tradeId;
          const isOnTrack = trade.attendanceRate >= ITI_COMPULSORY_THRESHOLD;

          return (
            <button
              key={trade.tradeId}
              type="button"
              onClick={() => onTradeFilterChange(trade.tradeId)}
              className={`px-3 py-1 rounded-full text-xs font-semibold whitespace-nowrap transition inline-flex items-center gap-1.5 ${
                isSelected
                  ? "bg-indigo-600 text-white shadow-xs font-bold"
                  : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
              }`}
            >
              <span>{trade.tradeName}</span>
              <span
                className={`text-[10px] px-1.5 rounded-full ${
                  isSelected
                    ? "bg-white/20 text-white"
                    : "bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300"
                }`}
              >
                {trade.batchesCount}
              </span>
              <span
                className={`text-[10px] font-bold ${
                  isOnTrack
                    ? isSelected
                      ? "text-emerald-200"
                      : "text-emerald-600 dark:text-emerald-400"
                    : isSelected
                    ? "text-rose-200"
                    : "text-rose-600 dark:text-rose-400"
                }`}
              >
                {trade.attendanceRateStr}%
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default CollegeFilterDock;
