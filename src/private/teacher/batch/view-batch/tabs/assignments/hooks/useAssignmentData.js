import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Query } from "appwrite";
import mockTestService from "@/services/academic/mocktest.service";
import moduleServices from "@/services/academic/moduleServices";
import subjectService from "@/services/academic/subjectService";
import { sortModulesBySyllabusOrder } from "@/utils/moduleHelpers";

/**
 * Caches subjects, per-(trade, subject, year) syllabus modules, and paginated assessment scores
 * so toggling filters or switching pages does not trigger duplicate Appwrite reads.
 */
export function useAssignmentData({ students = [], batchData }) {
  const [subjectData, setSubjectData] = useState({
    data: [],
    selectedSubject: null,
  });

  const [year, setYear] = useState({
    data: ["FIRST", "SECOND"],
    selectedYear: null,
  });

  const [modules, setModules] = useState({
    data: [],
    selectedModule: null,
  });

  const [pagination, setPagination] = useState({
    currentPage: 1,
    pageSize: 30,
    totalItems: 0,
    isLoading: false,
  });

  const [assignmentScore, setAssignmentsScore] = useState([]);
  const [error, setError] = useState(null);

  const modulesCacheRef = useRef(new Map());
  const scoresCacheRef = useRef(new Map());

  const effectiveTradeId = batchData?.tradeId?.$id || batchData?.tradeId;

  // Fetch subjects once on mount
  useEffect(() => {
    let isCancelled = false;
    const fetchSubjects = async () => {
      try {
        setError(null);
        const response = await subjectService.listAllSubjects();
        if (!isCancelled) {
          setSubjectData((prev) => ({
            ...prev,
            data: response || [],
          }));
        }
      } catch (err) {
        if (!isCancelled) {
          console.error("Error fetching subjects:", err);
          setError("Failed to load subjects");
        }
      }
    };

    fetchSubjects();
    return () => {
      isCancelled = true;
    };
  }, []);

  // Fetch modules when subject, year, or trade changes (with per-key caching)
  useEffect(() => {
    let isCancelled = false;

    const fetchModules = async () => {
      if (!subjectData.selectedSubject || !year.selectedYear || !effectiveTradeId) {
        setModules({ data: [], selectedModule: null });
        setAssignmentsScore([]);
        return;
      }

      const modCacheKey = `${effectiveTradeId}:${subjectData.selectedSubject.$id}:${year.selectedYear}`;
      if (modulesCacheRef.current.has(modCacheKey)) {
        const cached = modulesCacheRef.current.get(modCacheKey);
        setModules({ data: cached, selectedModule: null });
        setPagination((prev) => ({
          ...prev,
          currentPage: 1,
          totalItems: cached.length,
          isLoading: false,
        }));
        return;
      }

      try {
        setError(null);
        setPagination((prev) => ({ ...prev, isLoading: true }));

        const data = await moduleServices.getNewModulesData(
          effectiveTradeId,
          subjectData.selectedSubject.$id,
          year.selectedYear
        );
        if (isCancelled) return;

        const sorted = sortModulesBySyllabusOrder(data);
        modulesCacheRef.current.set(modCacheKey, sorted);
        setModules({ data: sorted, selectedModule: null });
        setPagination((prev) => ({
          ...prev,
          currentPage: 1,
          totalItems: sorted.length,
          isLoading: false,
        }));
      } catch (err) {
        if (!isCancelled) {
          console.error("Error fetching modules:", err);
          setError("Failed to load modules");
          setModules({ data: [], selectedModule: null });
          setPagination((prev) => ({ ...prev, isLoading: false }));
        }
      }
    };

    fetchModules();
    return () => {
      isCancelled = true;
    };
  }, [subjectData.selectedSubject, year.selectedYear, effectiveTradeId]);

  // Clear scores cache when batch students change
  useEffect(() => {
    scoresCacheRef.current.clear();
  }, [students]);

  // Fetch assignment scores when modules or page changes (cached per page)
  useEffect(() => {
    let isCancelled = false;

    const fetchAssignmentsScore = async () => {
      if (!modules.data || modules.data.length === 0 || !students?.length) {
        setAssignmentsScore([]);
        return;
      }

      const startIndex = (pagination.currentPage - 1) * pagination.pageSize;
      const endIndex = startIndex + pagination.pageSize;
      const paginatedModules = modules.data.slice(startIndex, endIndex);
      const assessmentPaperIds = paginatedModules
        .map((m) => m.assessmentPaperId)
        .filter((id) => id && typeof id === "string" && id.trim() !== "");

      const scoreCacheKey = `${assessmentPaperIds.join(",")}|${students.length}`;
      if (scoresCacheRef.current.has(scoreCacheKey)) {
        setAssignmentsScore(scoresCacheRef.current.get(scoreCacheKey));
        return;
      }

      setPagination((prev) => ({ ...prev, isLoading: true }));
      try {
        setError(null);
        const studentsIds = students.map((st) => st.userId);

        let paperData = [];
        if (assessmentPaperIds.length > 0) {
          paperData = await mockTestService.listQuestions([
            Query.equal("paperId", assessmentPaperIds),
            Query.orderDesc("$updatedAt"),
            Query.equal("userId", studentsIds),
            Query.select(["$id", "paperId", "userName", "userId", "score"]),
          ]);
        }
        if (isCancelled) return;

        const paperMap = new Map();
        (paperData || []).forEach((paper) => {
          if (!paperMap.has(paper.paperId)) {
            paperMap.set(paper.paperId, []);
          }
          paperMap.get(paper.paperId).push(paper);
        });

        const assessmentDataWithScores = paginatedModules.map((m) => ({
          moduleId: m.moduleId,
          moduleName: m.moduleName,
          assessmentPaperId: m.assessmentPaperId,
          scores: paperMap.get(m.assessmentPaperId) || [],
        }));

        scoresCacheRef.current.set(scoreCacheKey, assessmentDataWithScores);
        setAssignmentsScore(assessmentDataWithScores);
      } catch (err) {
        if (!isCancelled) {
          console.error("Error fetching assignment scores:", err);
          setError("Failed to load assignment scores");
          setAssignmentsScore([]);
        }
      } finally {
        if (!isCancelled) {
          setPagination((prev) => ({ ...prev, isLoading: false }));
        }
      }
    };

    fetchAssignmentsScore();
    return () => {
      isCancelled = true;
    };
  }, [modules.data, pagination.currentPage, pagination.pageSize, students]);

  const handleSubjectChange = useCallback(
    (e) => {
      const selectedId = e.target.value;
      const selected = subjectData.data.find((item) => item.$id === selectedId);
      setSubjectData((prev) => ({ ...prev, selectedSubject: selected || null }));
      setAssignmentsScore([]);
      setPagination((prev) => ({ ...prev, currentPage: 1 }));
    },
    [subjectData.data]
  );

  const handleYearChange = useCallback((e) => {
    setYear((prev) => ({ ...prev, selectedYear: e.target.value || null }));
    setAssignmentsScore([]);
    setPagination((prev) => ({ ...prev, currentPage: 1 }));
  }, []);

  const totalPages = useMemo(
    () => Math.ceil(pagination.totalItems / pagination.pageSize) || 1,
    [pagination.totalItems, pagination.pageSize]
  );

  const handlePageChange = useCallback(
    (newPage) => {
      if (newPage >= 1 && newPage <= totalPages) {
        setPagination((prev) => ({ ...prev, currentPage: newPage }));
      }
    },
    [totalPages]
  );

  return {
    subjectData,
    year,
    modules,
    pagination,
    assignmentScore,
    error,
    totalPages,
    handleSubjectChange,
    handleYearChange,
    handlePageChange,
  };
}
