import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "react-toastify";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import holidayService from "@/services/attendance/holidaysService";
import { getMonthsArray } from "../../../../util/util";
import { normalizeBatchSessions, formatSessionLabel } from "../../../../util/batchSessionUtil";
import { buildStudentLeaveSummary } from "../leaveRecordHelpers";

/**
 * Caches batch holidays once per batch and per-student attendance per userId.
 * Bulk batch generation also hydrates the per-student attendance cache so single-student
 * navigation afterward has zero redundant network fetches.
 */
export function useLeaveRecordData({
  batchData,
  studentProfiles = [],
  college,
  trade,
  selectedStudent,
}) {
  const [leaveData, setLeaveData] = useState(null);
  const [bulkLeaveData, setBulkLeaveData] = useState(null);
  const [isFetchingStats, setIsFetchingStats] = useState(false);
  const [isBulkGenerating, setIsBulkGenerating] = useState(false);

  const holidayCacheRef = useRef({ batchId: null, holidays: [] });
  const inFlightHolidaysRef = useRef(null);
  const studentAttendanceCacheRef = useRef(new Map());

  useEffect(() => {
    const nextId = batchData?.$id || null;
    if (holidayCacheRef.current.batchId !== nextId) {
      holidayCacheRef.current = { batchId: nextId, holidays: [] };
      inFlightHolidaysRef.current = null;
      studentAttendanceCacheRef.current.clear();
      setBulkLeaveData(null);
    }
  }, [batchData?.$id]);

  const getBatchHolidaysCached = useCallback(async (batchId) => {
    if (!batchId) return [];
    if (
      holidayCacheRef.current.batchId === batchId &&
      inFlightHolidaysRef.current === "done"
    ) {
      return holidayCacheRef.current.holidays;
    }
    if (inFlightHolidaysRef.current && inFlightHolidaysRef.current !== "done") {
      return inFlightHolidaysRef.current;
    }

    const promise = holidayService
      .getBatchHolidays(batchId)
      .catch(() => [])
      .then((holidays) => {
        holidayCacheRef.current = { batchId, holidays };
        inFlightHolidaysRef.current = "done";
        return holidays;
      });
    inFlightHolidaysRef.current = promise;
    return promise;
  }, []);

  const processStudentData = useMemo(() => {
    return (student, batch, attendanceRecords = [], batchHolidays = []) => {
      if (!student || !batch) return null;

      const {
        attendanceMap,
        clRecords,
        slRecords,
        rawSL,
        buildSlSpells,
      } = buildStudentLeaveSummary({
        attendanceRecords,
        holidays: batchHolidays,
        enrollmentDate: student.enrolledAt || student.enrollmentDate || null,
        isTeacher: Boolean(student.isTeacher),
      });

      const sessions = normalizeBatchSessions(batch);
      const pages = [];

      sessions.forEach((session) => {
        const sessionMonths = getMonthsArray(
          session.startDate || batch.start_date,
          session.endDate || batch.end_date,
          "MMM yyyy"
        );
        const sessionMonthSet = new Set(sessionMonths);

        const pageData = {};
        sessionMonths.forEach((month) => {
          const raw = attendanceMap[month] || {
            possibleDays: 0,
            presentDays: 0,
            sickLeave: 0,
            casualLeave: 0,
          };
          const possible = Number(raw.possibleDays) || 0;
          const present = Number(raw.presentDays) || 0;
          const rawPct = possible > 0 ? (present / possible) * 100 : 0;
          const percentVal = possible > 0 ? `${Math.min(100, rawPct).toFixed(1)}%` : "0%";

          pageData[month] = {
            possibleDays: possible > 0 ? possible : "",
            presentDays: possible > 0 ? present : "",
            sickLeave: raw.sickLeave || "",
            casualLeave: raw.casualLeave || "",
            percent: percentVal,
          };
        });

        const sessionClRecords =
          sessions.length > 1
            ? clRecords.filter((rec) => sessionMonthSet.has(rec.monthKey))
            : clRecords;
        const sessionSlEntries =
          sessions.length > 1
            ? rawSL.filter((rec) => sessionMonthSet.has(rec.monthKey))
            : rawSL;

        pages.push({
          sessionId: session.id,
          sessionName: session.name || session.year,
          months: sessionMonths,
          data: pageData,
          clRecords: sessionClRecords,
          slRecords: buildSlSpells(sessionSlEntries),
          yearRange: formatSessionLabel(session) || `${session.startDate} to ${session.endDate}`,
        });
      });

      const collegeInfo = college ? { collageName: college.collageName } : {};
      const tradeInfo = trade ? { tradeName: trade.name || trade.tradeName } : {};

      return {
        ...student,
        ...collegeInfo,
        ...tradeInfo,
        pages,
        clRecords,
        slRecords,
        stipend: "Yes",
        casualLeaveRecords: [],
        medicalLeaveRecords: [],
        parentMeetings: [],
      };
    };
  }, [college, trade]);

  useEffect(() => {
    let isCancelled = false;

    const fetchAndProcessData = async () => {
      if (!selectedStudent || !batchData?.$id) {
        setLeaveData(null);
        return;
      }

      setIsFetchingStats(true);
      try {
        const cachedRecords = studentAttendanceCacheRef.current.get(selectedStudent.userId);
        const [attendanceRecords, batchHolidays] = await Promise.all([
          cachedRecords
            ? Promise.resolve(cachedRecords)
            : newAttendanceService
                .getStudentAttendance(selectedStudent.userId, batchData.$id)
                .then((recs) => {
                  studentAttendanceCacheRef.current.set(selectedStudent.userId, recs);
                  return recs;
                }),
          getBatchHolidaysCached(batchData.$id),
        ]);

        if (isCancelled) return;
        const data = processStudentData(
          selectedStudent,
          batchData,
          attendanceRecords,
          batchHolidays
        );
        setLeaveData(data);
      } catch (error) {
        if (!isCancelled) {
          console.error("Error fetching leave stats:", error);
        }
      } finally {
        if (!isCancelled) {
          setIsFetchingStats(false);
        }
      }
    };

    fetchAndProcessData();
    return () => {
      isCancelled = true;
    };
  }, [selectedStudent, batchData, getBatchHolidaysCached, processStudentData]);

  const generateBatchLeaveRecords = useCallback(async () => {
    if (!batchData?.$id || !Array.isArray(studentProfiles) || !studentProfiles.length) {
      return [];
    }
    setIsBulkGenerating(true);
    try {
      const [batchAttendanceRes, batchHolidays] = await Promise.all([
        newAttendanceService.getAllBatchAttendance(batchData.$id),
        getBatchHolidaysCached(batchData.$id),
      ]);

      const byUserId = new Map();
      (batchAttendanceRes?.documents || []).forEach((rec) => {
        if (!rec?.userId) return;
        if (!byUserId.has(rec.userId)) byUserId.set(rec.userId, []);
        byUserId.get(rec.userId).push(rec);
      });

      // Hydrate per-student attendance cache for fast single-student inspection afterward
      studentProfiles.forEach((student) => {
        if (student?.userId) {
          studentAttendanceCacheRef.current.set(
            student.userId,
            byUserId.get(student.userId) || []
          );
        }
      });

      const generated = studentProfiles
        .map((student) => {
          const enrichedStudent = {
            ...student,
            collageName: college?.collageName || student.collageName,
            tradeName: trade?.tradeName || student.tradeName,
          };
          return processStudentData(
            enrichedStudent,
            batchData,
            byUserId.get(student.userId) || [],
            batchHolidays
          );
        })
        .filter(Boolean);

      setBulkLeaveData(generated);
      toast.success(`Generated leave records for ${generated.length} trainees.`);
      return generated;
    } catch (error) {
      console.error("Error generating bulk leave records:", error);
      toast.error("Failed to generate batch leave records.");
      return [];
    } finally {
      setIsBulkGenerating(false);
    }
  }, [batchData, studentProfiles, college, trade, getBatchHolidaysCached, processStudentData]);

  return {
    leaveData,
    bulkLeaveData,
    setBulkLeaveData,
    isFetchingStats,
    isBulkGenerating,
    generateBatchLeaveRecords,
  };
}
