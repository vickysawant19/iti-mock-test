import { useCallback, useEffect, useRef, useState } from "react";
import { Query } from "appwrite";
import { format, max, min, parseISO } from "date-fns";
import moduleServices from "@/services/academic/moduleServices";
import subjectService from "@/services/academic/subjectService";
import dailyDiaryService from "@/services/attendance/dailyDiaryService";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import { sortModulesBySyllabusOrder } from "@/utils/moduleHelpers";

/**
 * Caches the resolved Trade Practical subject, per-year syllabus modules,
 * and per-module Daily Diary dates + batch attendance to avoid repeat queries.
 */
export function useJobEvaluationData({ batchData, selectedYear, selectedModule }) {
  const [modules, setModules] = useState([]);
  const [selectedModuleWithDates, setSelectedModuleWithDates] = useState(null);
  const [studentAttendance, setStudentAttendance] = useState({});
  const [isLoading, setIsLoading] = useState(false);

  const practicalSubjectRef = useRef(null);
  const modulesCacheRef = useRef(new Map());
  const moduleEvalCacheRef = useRef(new Map());

  const batchId = batchData?.$id;
  const tradeId = batchData?.tradeId?.$id || batchData?.tradeId;

  useEffect(() => {
    moduleEvalCacheRef.current.clear();
  }, [batchId]);

  const resolvePracticalSubject = useCallback(async () => {
    if (practicalSubjectRef.current?.$id) {
      return practicalSubjectRef.current;
    }
    try {
      let res = await subjectService.getSubjectByName("Trade Practical");
      if (!res?.$id) {
        res = await subjectService.getSubjectByName("Practical");
      }
      if (!res?.$id) {
        const allSubjects = await subjectService.listAllSubjects();
        res =
          allSubjects.find((s) =>
            (s.subjectName || s.name || "").toLowerCase().includes("practical")
          ) || allSubjects[0];
      }
      if (res?.$id) {
        practicalSubjectRef.current = res;
      }
      return res;
    } catch (error) {
      console.error("Error fetching subject:", error);
      return null;
    }
  }, []);

  useEffect(() => {
    let isCancelled = false;

    const loadModules = async () => {
      if (!batchData || !selectedYear) {
        setModules([]);
        return;
      }
      if (!tradeId) {
        setModules([]);
        return;
      }

      const cacheKey = `${tradeId}:${selectedYear}`;
      if (modulesCacheRef.current.has(cacheKey)) {
        setModules(modulesCacheRef.current.get(cacheKey));
        return;
      }

      setModules([]);
      try {
        const subject = await resolvePracticalSubject();
        if (isCancelled || !subject?.$id) {
          if (!isCancelled) setModules([]);
          return;
        }
        const data = await moduleServices.getNewModulesData(
          tradeId,
          subject.$id,
          selectedYear
        );
        if (isCancelled) return;
        const sortedData = sortModulesBySyllabusOrder(data || []);
        modulesCacheRef.current.set(cacheKey, sortedData);
        setModules(sortedData);
      } catch (error) {
        if (!isCancelled) {
          console.error("Error fetching modules:", error);
        }
      }
    };

    loadModules();
    return () => {
      isCancelled = true;
    };
  }, [batchData, tradeId, selectedYear, resolvePracticalSubject]);

  useEffect(() => {
    let isCancelled = false;

    const fetchDatesForModule = async () => {
      if (!selectedModule || !batchId) {
        setSelectedModuleWithDates(null);
        setStudentAttendance({});
        return;
      }

      const evalCacheKey = `${batchId}:${selectedModule.$id || selectedModule.moduleId}`;
      if (moduleEvalCacheRef.current.has(evalCacheKey)) {
        const cached = moduleEvalCacheRef.current.get(evalCacheKey);
        setSelectedModuleWithDates(cached.moduleWithDates);
        setStudentAttendance(cached.attendance);
        return;
      }

      setIsLoading(true);
      try {
        const moduleIdNumber = +selectedModule.moduleId?.match(/\d+/)?.[0];
        let minDate = null;
        let maxDate = null;
        let dateKeysAttendance = {};

        if (moduleIdNumber) {
          const rawDates = await dailyDiaryService.getDatesByPracticalNumber(
            batchId,
            moduleIdNumber
          );
          if (isCancelled) return;

          const dateObjects = rawDates
            .map((date) => (date ? parseISO(date) : null))
            .filter((date) => date instanceof Date && !isNaN(date));

          minDate = dateObjects.length ? format(min(dateObjects), "yyyy-MM-dd") : null;
          maxDate = dateObjects.length ? format(max(dateObjects), "yyyy-MM-dd") : null;

          if (minDate && maxDate) {
            const queries = [
              Query.greaterThanEqual("date", minDate),
              Query.lessThanEqual("date", maxDate),
              Query.select(["userId", "date", "status"]),
            ];
            const attendanceRes = await newAttendanceService.getAllBatchAttendance(
              batchId,
              queries
            );
            if (isCancelled) return;

            dateKeysAttendance = attendanceRes.documents.reduce((acc, doc) => {
              if (!acc[doc.userId]) acc[doc.userId] = {};
              if (!acc[doc.userId][doc.date]) {
                const raw = doc.leaveType
                  ? doc.leaveType.toLowerCase()
                  : doc.attendanceStatus
                    ? doc.attendanceStatus.toLowerCase()
                    : doc.status;
                acc[doc.userId][doc.date] = raw;
              }
              return acc;
            }, {});
          }
        }

        const moduleWithDates = {
          ...selectedModule,
          startDate: minDate,
          endDate: maxDate,
        };
        moduleEvalCacheRef.current.set(evalCacheKey, {
          moduleWithDates,
          attendance: dateKeysAttendance,
        });
        setStudentAttendance(dateKeysAttendance);
        setSelectedModuleWithDates(moduleWithDates);
      } catch (err) {
        if (!isCancelled) {
          console.error("Failed to map module practical dates or fetch attendance:", err);
        }
      } finally {
        if (!isCancelled) {
          setIsLoading(false);
        }
      }
    };

    fetchDatesForModule();
    return () => {
      isCancelled = true;
    };
  }, [selectedModule, batchId]);

  return {
    modules,
    selectedModuleWithDates,
    studentAttendance,
    isLoading,
  };
}
