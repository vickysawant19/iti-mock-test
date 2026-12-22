/* eslint-disable react/prop-types */
import { lazy, memo, Suspense } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Loader2,
  LocateFixed,
  Lock,
  Map as MapIcon,
  MapPin,
  ChevronDown,
  AlertTriangle,
} from "lucide-react";

const LiveGeofenceMap = lazy(() =>
  import("@/private/Attendance/components/LiveGeofenceMap"),
);

const formatDistanceLabel = (meters) => {
  if (!Number.isFinite(meters)) return "Locating…";
  if (meters >= 1000) return `${(meters / 1000).toFixed(2)} km away`;
  return `${Math.round(meters)}m from campus center`;
};

const TodayCheckInBar = memo(function TodayCheckInBar({
  batchData,
  isTodayMarkedPresent,
  todayMarkedTime = null,
  isHolidayToday = false,
  holidayTodayText = "",
  isOutsideAttendanceWindow = false,
  attendanceWindowLabel = "09:00 – 18:00",
  shouldTrackLocation = false,
  deviceLocation = null,
  locationText = "",
  locLoading = false,
  locError = null,
  distance = Infinity,
  isInLocationRange = false,
  isMapOpen = false,
  onToggleMap,
  onRefreshLocation,
  onQuickMarkPresent,
  isQuickMarking = false,
  onOpenModal,
  pendingPreviousCount = 0,
  onViewPendingRequests,
}) {
  const canMark = Boolean(batchData?.canMarkAttendance);
  const canQuickMarkNow =
    canMark &&
    !isTodayMarkedPresent &&
    !isHolidayToday &&
    !isOutsideAttendanceWindow &&
    isInLocationRange &&
    !locLoading &&
    !locError;

  const radiusMeters = Number(batchData?.circleRadius) || 1000;

  let badgeClass =
    "bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
  let titleText = "Checking status…";
  let subtitleText = "";
  let IconComp = MapPin;

  if (isHolidayToday) {
    badgeClass =
      "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900";
    titleText = `Holiday today · ${holidayTodayText || "Campus closed"}`;
    subtitleText = "Attendance check-in paused; GPS turned off to save battery";
    IconComp = CalendarCheck2;
  } else if (isTodayMarkedPresent) {
    badgeClass =
      "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900";
    titleText = "Verified for today";
    subtitleText = todayMarkedTime
      ? `Marked Present at ${todayMarkedTime} · GPS paused`
      : "Marked Present today · GPS paused to save battery";
    IconComp = CheckCircle2;
  } else if (!canMark) {
    badgeClass =
      "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700";
    titleText = "Check-in paused";
    subtitleText = "Attendance marking is disabled by your instructor";
    IconComp = Lock;
  } else if (isOutsideAttendanceWindow) {
    badgeClass =
      "bg-amber-50 text-amber-600 border-amber-200 dark:bg-amber-950/50 dark:text-amber-400 dark:border-amber-900";
    titleText = "Outside marking window";
    subtitleText = `Daily check-in window: ${attendanceWindowLabel}`;
    IconComp = Clock;
  } else if (locLoading) {
    badgeClass =
      "bg-slate-100 text-slate-500 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700";
    titleText = "Verifying GPS location…";
    subtitleText = locationText || "Locating institute bounds…";
    IconComp = Loader2;
  } else if (locError) {
    badgeClass =
      "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-900";
    titleText = "Location access needed";
    subtitleText = locError.message || "Enable GPS permission to check in";
    IconComp = AlertTriangle;
  } else if (isInLocationRange) {
    badgeClass =
      "bg-emerald-50 text-emerald-600 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-400 dark:border-emerald-900";
    titleText = "Inside college campus";
    subtitleText = `${formatDistanceLabel(distance)} · Limit ${radiusMeters}m`;
    IconComp = MapPin;
  } else {
    badgeClass =
      "bg-rose-50 text-rose-600 border-rose-200 dark:bg-rose-950/50 dark:text-rose-400 dark:border-rose-900";
    titleText = "Outside campus geofence";
    subtitleText = `${formatDistanceLabel(distance)} · Limit ${radiusMeters}m`;
    IconComp = MapPin;
  }

  return (
    <div className="bg-slate-50/80 dark:bg-slate-950/50 border-t border-slate-100 dark:border-slate-800">
      <div className="px-4 py-2.5 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        {/* Status Indicator */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 border ${badgeClass}`}
          >
            <IconComp
              className={`w-4 h-4 ${locLoading && shouldTrackLocation ? "animate-spin" : ""}`}
            />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {titleText}
              </span>
              {pendingPreviousCount > 0 && (
                <button
                  type="button"
                  onClick={onViewPendingRequests}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:hover:bg-amber-900/60 dark:text-amber-300 dark:border-amber-800/70 transition-colors cursor-pointer"
                  title="Jump to pending attendance requests"
                >
                  <Clock className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                  {pendingPreviousCount} Pending Review
                </button>
              )}
            </div>
            {subtitleText && (
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                {subtitleText}
              </p>
            )}
          </div>
        </div>

        {/* Inline Controls */}
        <div className="flex items-center gap-2 flex-wrap sm:justify-end shrink-0">
          {shouldTrackLocation && (
            <button
              type="button"
              onClick={onRefreshLocation}
              title="Refresh GPS location"
              aria-label="Refresh GPS location"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Re-detect</span>
            </button>
          )}

          {batchData?.location && (
            <button
              type="button"
              onClick={onToggleMap}
              aria-expanded={isMapOpen}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                isMapOpen
                  ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                  : "bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>{isMapOpen ? "Hide Map" : "Campus Map"}</span>
              <ChevronDown
                className={`w-3.5 h-3.5 transition-transform duration-200 ${
                  isMapOpen ? "rotate-180" : ""
                }`}
              />
            </button>
          )}

          {canQuickMarkNow && (
            <button
              type="button"
              onClick={onQuickMarkPresent}
              disabled={isQuickMarking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {isQuickMarking ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" />
              )}
              <span>{isQuickMarking ? "Marking…" : "Quick Check-In"}</span>
            </button>
          )}

          {!canQuickMarkNow && isTodayMarkedPresent && (
            <button
              type="button"
              onClick={onOpenModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70 transition-colors cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Present Today</span>
            </button>
          )}
        </div>
      </div>

      {/* Collapsible Lazy-Loaded Live Geofence Map */}
      {isMapOpen && (
        <div className="px-4 pb-3.5 sm:px-6">
          <Suspense
            fallback={
              <div className="h-56 sm:h-64 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                Loading campus map…
              </div>
            }
          >
            <LiveGeofenceMap
              campusLocation={batchData?.location}
              userLocation={deviceLocation}
              radiusMeters={radiusMeters}
              distance={distance}
              isInRange={isInLocationRange}
              campusName={batchData?.BatchName || "College Campus"}
              onRefreshLocation={shouldTrackLocation ? onRefreshLocation : undefined}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
});

export default TodayCheckInBar;
