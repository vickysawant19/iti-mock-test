import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import holidayService from "@/services/attendance/holidaysService";
import dailyDiaryService from "@/services/attendance/dailyDiaryService";
import { getMonthsArray } from "../../../../util/util";
import { normalizeBatchSessions, formatSessionLabel } from "../../../../util/batchSessionUtil";
import { buildStudentLeaveSummary } from "../../leave-records/leaveRecordHelpers";
import {
  buildMonthlyTestRows,
  buildQuarterlyAssessmentRows,
  buildWeeklyJobRows,
  loadStoredProgressCard,
} from "../progressCardHelpers";

/**
 * Fetches batch-wide shared data (holidays & Daily Diary) once per batch,
 * caches student attendance per userId, and assembles memoized Progress Card pages.
 */
export function useProgressCardData({ batchData, college, trade, selectedStudent }) {
  const [progressData, setProgressData] = useState(null);
  const [isLoading, setIsLoading] = useState(false);

  const batchSharedCacheRef = useRef({ batchId: null, holidays: [], diaryEntries: [] });
  const studentAttendanceCacheRef = useRef(new Map());
  const inFlightBatchRef = useRef(null);

  // Reset caches if batch changes
  useEffect(() => {
    const nextBatchId = batchData?.$id || null;
    if (batchSharedCacheRef.current.batchId !== nextBatchId) {
      batchSharedCacheRef.current = { batchId: nextBatchId, holidays: [], diaryEntries: [] };
      studentAttendanceCacheRef.current.clear();
      inFlightBatchRef.current = null;
    }
  }, [batchData?.$id]);

  const getBatchSharedData = useCallback(async (batchId) => {
    if (!batchId) return { holidays: [], diaryEntries: [] };
    if (
      batchSharedCacheRef.current.batchId === batchId &&
      inFlightBatchRef.current === "done"
    ) {
      return {
        holidays: batchSharedCacheRef.current.holidays,
        diaryEntries: batchSharedCacheRef.current.diaryEntries,
      };
    }

    if (inFlightBatchRef.current && inFlightBatchRef.current !== "done") {
      return inFlightBatchRef.current;
    }

    const promise = Promise.all([
      holidayService.getBatchHolidays(batchId).catch(() => []),
      dailyDiaryService.getBatchInstructorDiary(batchId).catch(() => []),
    ]).then(([holidays, diaryEntries]) => {
      batchSharedCacheRef.current = { batchId, holidays, diaryEntries };
      inFlightBatchRef.current = "done";
      return { holidays, diaryEntries };
    });

    inFlightBatchRef.current = promise;
    return promise;
  }, []);

  const buildProgressData = useMemo(() => {
    return (student, batch, attendanceRecords = [], batchHolidays = [], diaryEntries = []) => {
      if (!student || !batch) return null;

      const { attendanceMap } = buildStudentLeaveSummary({
        attendanceRecords,
        holidays: batchHolidays,
        enrollmentDate: student.enrolledAt || student.enrollmentDate || null,
        isTeacher: Boolean(student.isTeacher),
      });

      const batchMarksParsed = (batch.batchMarks || []).map((item) =>
        typeof item === "string" ? JSON.parse(item) : item
      );
      const studentMarks = batchMarksParsed.find(({ userId }) => userId === student.userId);
      const legacyMarks = studentMarks ? Object.fromEntries(studentMarks.marks) : {};

      const stored = loadStoredProgressCard(batch.$id, student.userId) || {};
      const storedMeta = stored.meta || {};
      const baseMeta = {
        nsqfLevel: storedMeta.nsqfLevel || "",
        sectorName: storedMeta.sectorName || "",
        motherName: storedMeta.motherName || student.motherName || "",
        religion: storedMeta.religion || student.religion || "",
        category: storedMeta.category || student.category || "",
        qualification: storedMeta.qualification || student.qualification || "",
        aadharNo: storedMeta.aadharNo || student.aadharNo || "",
      };

      const sessions = normalizeBatchSessions(batch);
      const tradeDurationLabel = trade?.duration
        ? `${trade.duration} Year${Number(trade.duration) > 1 ? "s" : ""}`
        : "";

      const pages = sessions.map((session, idx) => {
        const sessionKey = session.id || `page_${idx}`;
        const sessionStored = stored.sessions?.[sessionKey] || {};
        const sessionMonths = getMonthsArray(
          session.startDate || batch.start_date,
          session.endDate || batch.end_date,
          "MMMM yyyy"
        );

        const defaultSemester =
          session.year === "SECOND" ? "II Year (Sem III & IV)" : "I Year (Sem I & II)";
        const storedSessionMeta = sessionStored.meta || {};
        const sessionMeta = {
          ...baseMeta,
          semester: storedSessionMeta.semester || defaultSemester,
          duration: storedSessionMeta.duration || tradeDurationLabel,
          nsqfLevel: storedSessionMeta.nsqfLevel || baseMeta.nsqfLevel,
          sectorName: storedSessionMeta.sectorName || baseMeta.sectorName,
          motherName: storedSessionMeta.motherName || baseMeta.motherName,
          religion: storedSessionMeta.religion || baseMeta.religion,
          category: storedSessionMeta.category || baseMeta.category,
          qualification: storedSessionMeta.qualification || baseMeta.qualification,
          aadharNo: storedSessionMeta.aadharNo || baseMeta.aadharNo,
        };

        const weeklyRows = buildWeeklyJobRows({
          diaryEntries,
          savedWeeklyRows: sessionStored.weeklyRows || [],
          weeklyCustomized: Boolean(sessionStored.weeklyCustomized),
          sessionStartDate: session.startDate || batch.start_date,
          sessionEndDate: session.endDate || batch.end_date,
          minRows: 52,
        });

        const monthlyTestRows = buildMonthlyTestRows({
          sessionMonths,
          savedMonthlyTests: sessionStored.monthlyTests || [],
          legacyMarks,
        });

        const quarterlyRows = buildQuarterlyAssessmentRows({
          sessionMonths,
          attendanceMap,
          savedQuarterly: sessionStored.quarterlyAssessments || [],
          sessionStartDate: session.startDate || batch.start_date,
          sessionEndDate: session.endDate || batch.end_date,
        });

        return {
          sessionId: sessionKey,
          sessionName: session.name || session.year,
          sessionStartDate: session.startDate || batch.start_date,
          sessionEndDate: session.endDate || batch.end_date,
          yearRange: formatSessionLabel(session) || `${session.startDate} to ${session.endDate}`,
          meta: sessionMeta,
          weeklyRows,
          weeklyCustomized: Boolean(sessionStored.weeklyCustomized),
          monthlyTestRows,
          quarterlyRows,
        };
      });

      return {
        ...student,
        collageName: college?.collageName || student.collageName || "",
        tradeName: trade?.tradeName || student.tradeName || "",
        tradeCode: trade?.tradeCode || student.tradeCode || "",
        tradeDurationLabel,
        meta: baseMeta,
        diaryEntries,
        pages,
      };
    };
  }, [college, trade]);

  useEffect(() => {
    let isCancelled = false;

    const loadStudent = async () => {
      if (!selectedStudent || !batchData?.$id) {
        setProgressData(null);
        return;
      }

      setIsLoading(true);
      try {
        const cachedAttendance = studentAttendanceCacheRef.current.get(selectedStudent.userId);
        const [shared, attendanceRecords] = await Promise.all([
          getBatchSharedData(batchData.$id),
          cachedAttendance
            ? Promise.resolve(cachedAttendance)
            : newAttendanceService
                .getStudentAttendance(selectedStudent.userId, batchData.$id)
                .then((recs) => {
                  studentAttendanceCacheRef.current.set(selectedStudent.userId, recs);
                  return recs;
                }),
        ]);

        if (isCancelled) return;
        const built = buildProgressData(
          selectedStudent,
          batchData,
          attendanceRecords,
          shared.holidays,
          shared.diaryEntries
        );
        setProgressData(built);
      } catch (error) {
        if (!isCancelled) {
          console.error("Error fetching progress card data:", error);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    loadStudent();
    return () => {
      isCancelled = true;
    };
  }, [selectedStudent, batchData, getBatchSharedData, buildProgressData]);

  return { progressData, setProgressData, isLoading };
}
