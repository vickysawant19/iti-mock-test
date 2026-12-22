/* eslint-disable react/prop-types */
import { lazy, Suspense, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useSelector } from "react-redux";
import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowRight,
  Briefcase,
  Building,
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  GraduationCap,
  Loader2,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import useLocationManager from "@/hooks/useLocationManager";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import { selectProfile } from "@/store/profileSlice";
import { useGetBatchQuery } from "@/store/api/batchApi";
import { useGetTradeQuery } from "@/store/api/tradeApi";
import { useGetCollegeQuery } from "@/store/api/collegeApi";
import holidayService from "@/services/attendance/holidaysService";
import { formatAttendanceTime } from "@/services/attendance/attendanceTrackingService";
import InteractiveAvatar from "@/components/components/InteractiveAvatar";
import NoBatchTeacherView from "@/components/components/NoBatchTeacherView";

const LiveGeofenceMap = lazy(() =>
  import("@/private/Attendance/components/LiveGeofenceMap"),
);

const formatDistance = (meters) => {
  if (!Number.isFinite(meters)) return "---";
  if (meters < 1000) return `${Math.round(meters)}m`;
  return `${(meters / 1000).toFixed(2)}km`;
};

const AttendanceTracker = () => {
  const [userLocation, setUserLocation] = useState(null);
  const [circleRadius, setCircleRadius] = useState(null);
  const [attendanceMarked, setAttendanceMarked] = useState(false);
  const [existingAttendance, setExistingAttendance] = useState(null);
  const [marking, setMarking] = useState(false);
  const [distance, setDistance] = useState(null);
  const [checkingAttendance, setCheckingAttendance] = useState(true);
  const [holiday, setHoliday] = useState(null);
  const [showDetails, setShowDetails] = useState(false);
  const [currentTime, setCurrentTime] = useState(() => new Date());

  // Real-time ticking clock
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const profile = useSelector(selectProfile);
  const { activeBatchId: resolvedBatchId, isLoading: batchStateLoading } =
    useSelector((state) => state.activeBatch);
  const isResolvingBatch = batchStateLoading;
  const isTeacher =
    profile?.role?.includes("Teacher") || profile?.role?.includes("Admin");

  const { data: batchData, isLoading: batchLoading } = useGetBatchQuery(
    { batchId: resolvedBatchId },
    { skip: !resolvedBatchId },
  );

  const tradeId = batchData?.tradeId?.$id || batchData?.tradeId;
  const collegeId = batchData?.collegeId?.$id || batchData?.collegeId;

  const { data: tradeData } = useGetTradeQuery(tradeId, { skip: !tradeId });
  const { data: collegeData } = useGetCollegeQuery(collegeId, {
    skip: !collegeId,
  });

  // Gate continuous GPS tracking: pause when no batch, already marked, or holiday for students
  const shouldTrackLocation =
    Boolean(resolvedBatchId) && !attendanceMarked && !(holiday && !isTeacher);

  const {
    deviceLocation,
    loading: locationLoading,
    getDeviceLocation,
    calculateDistance,
  } = useLocationManager(shouldTrackLocation);

  // Sync batch radius (defaults to 1000m if not set or 0)
  useEffect(() => {
    if (batchData) {
      const parsed = parseInt(batchData?.circleRadius);
      setCircleRadius(Number.isFinite(parsed) && parsed > 0 ? parsed : 1000);
    }
  }, [batchData]);

  // Check for holiday
  useEffect(() => {
    if (!resolvedBatchId) {
      setCheckingAttendance(false);
      return;
    }

    (async () => {
      try {
        const res = await holidayService.getHolidayByDate(
          format(new Date(), "yyyy-MM-dd"),
          resolvedBatchId,
        );
        setHoliday(res);
      } catch (e) {
        console.log(e);
      } finally {
        setCheckingAttendance(false);
      }
    })();
  }, [resolvedBatchId]);

  // Check existing attendance for today
  useEffect(() => {
    if (!resolvedBatchId || (holiday && !isTeacher)) {
      setCheckingAttendance(false);
      return;
    }

    const fetchExistingAttendance = async () => {
      try {
        const response = await newAttendanceService.getAttendanceByDate(
          profile.userId,
          resolvedBatchId,
          new Date(),
        );
        if (response) {
          setExistingAttendance(response);
          const statusVal = String(
            response?.attendanceStatus || response?.status || "",
          ).toLowerCase();
          if (statusVal === "present") {
            setAttendanceMarked(true);
          }
        }
      } catch (e) {
        console.log(e);
      } finally {
        setCheckingAttendance(false);
      }
    };

    fetchExistingAttendance();
  }, [profile?.userId, resolvedBatchId, holiday, isTeacher]);

  // Calculate distance when location updates
  useEffect(() => {
    if ((!holiday || isTeacher) && deviceLocation && batchData?.location) {
      setUserLocation(deviceLocation);
      const dist = calculateDistance(
        deviceLocation.lat,
        deviceLocation.lon,
        batchData.location.lat,
        batchData.location.lon,
      );
      setDistance(dist);
    }
  }, [deviceLocation, batchData, calculateDistance, holiday, isTeacher]);

  const effectiveRadius = circleRadius || 1000;
  const allowedGeofenceRadius = effectiveRadius + 75;

  const handleMarkAttendance = async () => {
    if (distance === null || distance > allowedGeofenceRadius) return;
    if (attendanceMarked) return;
    if (!resolvedBatchId) return;

    setMarking(true);
    try {
      if (existingAttendance) {
        const res = await newAttendanceService.updateAttendanceStatus(
          existingAttendance.$id,
          "present",
        );
        setExistingAttendance((prev) => ({
          ...(prev || {}),
          ...(res || {}),
          status: "present",
          attendanceStatus: "PRESENT",
          markedAt: res?.markedAt || new Date().toISOString(),
        }));
        setAttendanceMarked(true);
      } else {
        const nowIso = new Date().toISOString();
        const res = await newAttendanceService.createAttendance({
          userId: profile.userId,
          batchId: resolvedBatchId,
          tradeId: batchData?.tradeId || null,
          date: new Date(),
          dayType: holiday ? "HOLIDAY" : "WORKING",
          attendanceStatus: "PRESENT",
          source: "MANUAL",
          status: "present",
          remarks: "",
          markedAt: nowIso,
        });
        setExistingAttendance(
          res || {
            markedAt: nowIso,
            status: "present",
            attendanceStatus: "PRESENT",
          },
        );
        setAttendanceMarked(true);
      }
    } catch (error) {
      console.error("Failed to mark attendance:", error);
    } finally {
      setMarking(false);
    }
  };

  const isWithinRange = distance !== null && distance <= allowedGeofenceRadius;
  const distPercent =
    distance !== null && Number.isFinite(distance)
      ? Math.min(100, Math.round((distance / allowedGeofenceRadius) * 100))
      : 0;

  const loading =
    isResolvingBatch ||
    batchLoading ||
    (shouldTrackLocation && locationLoading && distance === null) ||
    checkingAttendance;

  if (!resolvedBatchId && !batchLoading && !checkingAttendance && !isResolvingBatch) {
    return (
      <div className="min-h-[calc(100dvh-3rem)] bg-slate-50 dark:bg-[#090d16] p-4 md:p-6 flex items-center justify-center">
        <NoBatchTeacherView isTeacher={isTeacher} />
      </div>
    );
  }

  if (loading) {
    return (
      <div className="min-h-[calc(100dvh-3rem)] bg-slate-50 dark:bg-[#090d16] p-6 flex flex-col items-center justify-center text-center">
        <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200/70 dark:border-indigo-900 flex items-center justify-center mb-4">
          <Loader2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400 animate-spin" />
        </div>
        <h2 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
          Connecting to Campus Location…
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Verifying GPS coordinates and geofence perimeter
        </p>
      </div>
    );
  }

  const secondaryLink = isTeacher ? "/attendance/register" : "/student-attendance";
  const secondaryLabel = isTeacher ? "Open Register" : "My Attendance";

  return (
    <div className="min-h-[calc(100dvh-3rem)] bg-slate-50 dark:bg-[#090d16] px-3 sm:px-5 lg:px-6 py-4 sm:py-6 font-sans">
      <div className="max-w-5xl mx-auto space-y-4">
        {/* Top Elevated Identity & Clock Header Card */}
        <header className="relative overflow-hidden rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs">
          <div className="h-1 w-full bg-gradient-to-r from-indigo-600 via-indigo-500 to-slate-800 dark:from-indigo-500 dark:via-sky-400 dark:to-indigo-600" />

          <div className="px-4 py-4 sm:px-6 sm:py-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5">
              {/* Identity */}
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="relative shrink-0">
                  <InteractiveAvatar
                    src={profile?.profileImage}
                    fallbackText={
                      profile?.userName?.charAt(0) ||
                      profile?.name?.charAt(0) ||
                      "U"
                    }
                    userId={profile?.userId}
                    editable={false}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-xs"
                  />
                  <span
                    className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                      attendanceMarked || isWithinRange
                        ? "bg-emerald-500"
                        : holiday && !isTeacher
                        ? "bg-amber-500"
                        : "bg-rose-500"
                    }`}
                  />
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                      {profile?.userName ||
                        profile?.name ||
                        (isTeacher ? "Teacher" : "Student")}
                    </h1>
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider border ${
                        isTeacher
                          ? "bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800/70"
                          : "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70"
                      }`}
                    >
                      {isTeacher ? "Teacher" : "Student"}
                    </span>
                  </div>

                  <div className="mt-1 flex items-center gap-2 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5 text-slate-400" />
                      {format(currentTime, "EEE, MMM d")}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                      <Clock className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400" />
                      {format(currentTime, "hh:mm:ss a")}
                    </span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex items-center gap-2 shrink-0 flex-wrap">
                <Link
                  to={secondaryLink}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-200/80 dark:border-slate-700 transition-colors"
                >
                  <span>{secondaryLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>

                <button
                  type="button"
                  onClick={() => setShowDetails((prev) => !prev)}
                  aria-expanded={showDetails}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                    showDetails
                      ? "bg-indigo-50 text-indigo-700 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-indigo-800"
                      : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800"
                  }`}
                >
                  <span>{showDetails ? "Hide Details" : "Details"}</span>
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${
                      showDetails ? "rotate-180" : ""
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Collapsible Batch / Trade / College / Geofence Details */}
            <div
              className={`grid transition-[grid-template-rows,opacity,padding] duration-200 ease-out ${
                showDetails
                  ? "grid-rows-[1fr] opacity-100 pt-3.5 mt-3.5 border-t border-slate-100 dark:border-slate-800"
                  : "grid-rows-[0fr] opacity-0 pt-0 mt-0 pointer-events-none"
              }`}
            >
              <div className="overflow-hidden">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                      <GraduationCap className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Batch
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 break-words leading-snug">
                        {batchData?.BatchName || "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-lg bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
                      <Briefcase className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Trade
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 break-words leading-snug">
                        {tradeData?.tradeName || "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-lg bg-sky-50 dark:bg-sky-950/60 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <Building className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        College
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 break-words leading-snug">
                        {collegeData?.collageName || "—"}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800">
                    <div className="w-8 h-8 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                      <Radio className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        Geofence
                      </span>
                      <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                        {effectiveRadius}m Radius
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </header>

        {/* Main 2-Column Responsive Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_380px] gap-4 items-start">
          {/* Left Card: Shared Lazy-Loaded LiveGeofenceMap */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2 min-w-0">
                <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                  Campus Geofence Map
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold border shrink-0 ${
                  attendanceMarked
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70"
                    : holiday && !isTeacher
                    ? "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800/70"
                    : isWithinRange
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70"
                    : "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-800/70"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    attendanceMarked || isWithinRange
                      ? "bg-emerald-500"
                      : holiday && !isTeacher
                      ? "bg-amber-500"
                      : "bg-rose-500"
                  }`}
                />
                {attendanceMarked
                  ? "GPS Paused"
                  : holiday && !isTeacher
                  ? "Holiday"
                  : isWithinRange
                  ? "In Range"
                  : "Out of Range"}
              </span>
            </div>

            <Suspense
              fallback={
                <div className="h-72 sm:h-[380px] lg:h-[430px] w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-500" />
                  Loading campus map…
                </div>
              }
            >
              <LiveGeofenceMap
                campusLocation={batchData?.location}
                userLocation={userLocation}
                radiusMeters={effectiveRadius}
                distance={distance === null ? Infinity : distance}
                isInRange={isWithinRange}
                campusName={
                  collegeData?.collageName ||
                  batchData?.BatchName ||
                  "College Campus"
                }
                onRefreshLocation={
                  shouldTrackLocation ? getDeviceLocation : undefined
                }
                heightClass="h-72 sm:h-[380px] lg:h-[430px]"
                allowExpand={true}
              />
            </Suspense>
          </section>

          {/* Right Card: Clean State-Aware Check-In Station */}
          <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs p-5 sm:p-6">
            {holiday && !isTeacher ? (
              <div className="text-center space-y-4 py-4">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-900 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
                  <Calendar className="w-7 h-7" />
                </div>
                <div className="space-y-1.5">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800">
                    Campus Holiday
                  </span>
                  <h3 className="text-xl font-bold text-slate-900 dark:text-white">
                    {holiday?.holidayText || "Day Off"}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Attendance marking is excused for today. GPS tracking is
                    paused to save battery.
                  </p>
                </div>
              </div>
            ) : attendanceMarked ? (
              <div className="text-center space-y-5 py-2">
                <div className="w-16 h-16 rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-8 h-8" />
                </div>

                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    Verified Attendance
                  </div>
                  <h2 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight pt-1">
                    Attendance Recorded
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Your presence is locked into today&apos;s register. GPS is
                    now paused.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-800/40 border border-slate-100 dark:border-slate-800 flex items-center justify-between text-left">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center border border-emerald-200/70 dark:border-emerald-900">
                      <Clock className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        Check-In Time
                      </div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white tabular-nums">
                        {formatAttendanceTime(
                          existingAttendance || new Date(),
                          "hh:mm:ss a",
                        )}
                      </div>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800">
                    PRESENT
                  </span>
                </div>

                <Link
                  to={secondaryLink}
                  className="inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:hover:bg-slate-100 dark:text-slate-900 transition-colors"
                >
                  <span>{secondaryLabel}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            ) : (
              <div className="space-y-5">
                <div className="text-center space-y-2">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                    Distance From Campus
                  </span>
                  <div className="text-4xl font-bold tracking-tight text-slate-900 dark:text-white tabular-nums">
                    {distance !== null ? formatDistance(distance) : "---"}
                  </div>
                  <div className="flex justify-center">
                    {isWithinRange ? (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800">
                        <Radio className="w-3.5 h-3.5" />
                        Inside Geofence ({effectiveRadius}m Limit)
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Outside Campus ({effectiveRadius}m Limit)
                      </span>
                    )}
                  </div>
                </div>

                {/* Distance Progress Indicator */}
                <div className="space-y-1.5">
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        isWithinRange ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                      style={{
                        width: `${distance === null ? 0 : distPercent}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400 tabular-nums">
                    <span>0m</span>
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Limit: {effectiveRadius}m (+75m grace)
                    </span>
                  </div>
                </div>

                {!isWithinRange && distance !== null && (
                  <div className="p-3 rounded-xl bg-rose-50/80 dark:bg-rose-950/30 border border-rose-200/80 dark:border-rose-900/60 text-xs font-medium text-rose-800 dark:text-rose-300 flex items-start gap-2">
                    <Navigation className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                    <span>
                      Move inside the college campus boundary to enable
                      attendance marking.
                    </span>
                  </div>
                )}

                <div className="space-y-2.5 pt-1">
                  <Button
                    onClick={handleMarkAttendance}
                    disabled={!isWithinRange || marking || distance === null}
                    className={`w-full h-12 text-sm font-bold rounded-xl transition-colors ${
                      isWithinRange
                        ? "bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm cursor-pointer"
                        : "bg-slate-100 text-slate-400 border border-slate-200 dark:bg-slate-800 dark:text-slate-500 dark:border-slate-700 cursor-not-allowed"
                    }`}
                  >
                    {marking ? (
                      <>
                        <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                        Locking Attendance…
                      </>
                    ) : isWithinRange ? (
                      <>
                        <Sparkles className="w-4 h-4 mr-2" />
                        Mark My Attendance Now
                      </>
                    ) : (
                      <>
                        <Navigation className="w-4 h-4 mr-2" />
                        Move Inside Campus to Mark
                      </>
                    )}
                  </Button>

                  <button
                    type="button"
                    onClick={getDeviceLocation}
                    className="w-full py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <LocateFixed className="w-3.5 h-3.5" />
                    Re-detect GPS Location
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};

export default AttendanceTracker;
