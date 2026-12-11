/* eslint-disable react/prop-types */
import { Suspense, lazy, useCallback, useMemo, useState } from "react";
import AssignmentHeader from "./components/AssignmentHeader";
import AssignmentFilters from "./components/AssignmentFilters";
import AssignmentTabsAndControls from "./components/AssignmentTabsAndControls";
import PaginationControls from "./components/PaginationControls";
import ScoreTable from "./components/ScoreTable";
import Legend from "./components/Legend";
import ErrorMessage from "./components/ErrorMessage";
import LoadingState from "../../components/LoadingState";
import { useAssignmentData } from "./hooks/useAssignmentData";

const AnalyticsView = lazy(() => import("./components/AnalyticsView"));
const StudentDetailsModal = lazy(() => import("./components/StudentDetailsModal"));

const Assignment = ({ students = [], batchData }) => {
  const {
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
  } = useAssignmentData({ students, batchData });

  const [activeTab, setActiveTab] = useState("table");
  const [searchTerm, setSearchTerm] = useState("");
  const [scoreFilter, setScoreFilter] = useState("");
  const [sortConfig, setSortConfig] = useState({ key: null, direction: "asc" });
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [showModal, setShowModal] = useState(false);

  const scoreMap = useMemo(() => {
    const map = new Map();
    assignmentScore.forEach((assignment) => {
      const userScoreMap = new Map();
      assignment.scores.forEach((score) => {
        userScoreMap.set(score.userId, score);
      });
      map.set(assignment.assessmentPaperId, userScoreMap);
    });
    return map;
  }, [assignmentScore]);

  const studentStats = useMemo(() => {
    return students.map((student) => {
      let total = 0;
      let count = 0;
      let completed = 0;

      assignmentScore.forEach((assignment) => {
        const score = scoreMap
          .get(assignment.assessmentPaperId)
          ?.get(student.userId);
        if (score) {
          total += score.score;
          count++;
          completed++;
        }
      });

      return {
        ...student,
        average: count > 0 ? (total / count).toFixed(2) : 0,
        completed,
        total: assignmentScore.length,
      };
    });
  }, [students, assignmentScore, scoreMap]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.toLowerCase();
    const filtered = studentStats.filter((student) => {
      const name = student.userName || student.name || "";
      const matchesSearch = name.toLowerCase().includes(q);

      if (scoreFilter) {
        const hasScore = assignmentScore.some((assignment) => {
          const score = scoreMap
            .get(assignment.assessmentPaperId)
            ?.get(student.userId);
          if (scoreFilter === "NA") {
            return !score;
          }
          return score && score.score.toString() === scoreFilter;
        });
        return matchesSearch && hasScore;
      }

      return matchesSearch;
    });

    if (sortConfig.key) {
      filtered.sort((a, b) => {
        let aVal, bVal;

        if (sortConfig.key === "name") {
          aVal = (a.userName || a.name || "").toLowerCase();
          bVal = (b.userName || b.name || "").toLowerCase();
        } else if (sortConfig.key === "average") {
          aVal = parseFloat(a.average);
          bVal = parseFloat(b.average);
        } else {
          const aScore = scoreMap.get(sortConfig.key)?.get(a.userId);
          const bScore = scoreMap.get(sortConfig.key)?.get(b.userId);
          aVal = aScore ? aScore.score : -1;
          bVal = bScore ? bScore.score : -1;
        }

        if (aVal < bVal) return sortConfig.direction === "asc" ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === "asc" ? 1 : -1;
        return 0;
      });
    }

    return filtered;
  }, [studentStats, searchTerm, scoreFilter, sortConfig, assignmentScore, scoreMap]);

  const handleSort = useCallback((key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === "asc" ? "desc" : "asc",
    }));
  }, []);

  const handleReset = useCallback(() => {
    setSearchTerm("");
    setScoreFilter("");
    setSortConfig({ key: null, direction: "asc" });
  }, []);

  const handleStudentClick = useCallback((student) => {
    setSelectedStudent(student);
    setShowModal(true);
  }, []);

  const handleExport = useCallback(() => {
    let csv = "Student Name,";
    csv += assignmentScore.map((a) => a.moduleId).join(",");
    csv += ",Average,Completed,Total\n";

    filteredStudents.forEach((student) => {
      const name = student.userName || student.name || "Unknown";
      let row = `"${name}",`;

      assignmentScore.forEach((assignment) => {
        const score = scoreMap
          .get(assignment.assessmentPaperId)
          ?.get(student.userId);
        row += (score ? score.score : "NA") + ",";
      });

      row += `${student.average},${student.completed},${student.total}\n`;
      csv += row;
    });

    const blob = new Blob([csv], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "assignment_scores.csv";
    a.click();
    window.URL.revokeObjectURL(url);
  }, [assignmentScore, filteredStudents, scoreMap]);

  const getStudentScore = useCallback(
    (assessmentPaperId, userId) => scoreMap.get(assessmentPaperId)?.get(userId),
    [scoreMap]
  );

  const topPerformers = useMemo(
    () =>
      [...studentStats]
        .sort((a, b) => parseFloat(b.average) - parseFloat(a.average))
        .slice(0, 10),
    [studentStats]
  );

  const moduleAverages = useMemo(() => {
    return assignmentScore.map((assignment) => {
      let total = 0;
      let count = 0;

      students.forEach((student) => {
        const score = scoreMap
          .get(assignment.assessmentPaperId)
          ?.get(student.userId);
        if (score) {
          total += score.score;
          count++;
        }
      });

      return {
        moduleId: assignment.moduleId,
        moduleName: assignment.moduleName,
        average: count > 0 ? (total / count).toFixed(2) : 0,
      };
    });
  }, [assignmentScore, students, scoreMap]);

  const scoreDistribution = useMemo(() => {
    const dist = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0, 0: 0, NA: 0 };

    students.forEach((student) => {
      assignmentScore.forEach((assignment) => {
        const score = scoreMap
          .get(assignment.assessmentPaperId)
          ?.get(student.userId);
        if (score && score.score !== null) {
          dist[score.score.toString()]++;
        } else {
          dist.NA++;
        }
      });
    });

    return dist;
  }, [students, assignmentScore, scoreMap]);

  const hasData = subjectData.selectedSubject && year.selectedYear;
  const hasValidStudents = Array.isArray(students) && students.length > 0;
  const hasBatchData = Boolean(batchData && (batchData.tradeId || batchData.$id));

  if (!hasBatchData) {
    return (
      <div className="flex items-center justify-center p-12 text-gray-500 font-medium">
        Loading batch details...
      </div>
    );
  }

  if (!hasValidStudents) {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center bg-white dark:bg-gray-800 rounded-3xl border border-gray-100 dark:border-gray-700 shadow-sm my-6">
        <p className="text-gray-600 dark:text-gray-300 font-bold text-base">
          No students found in this batch to evaluate assignments.
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen">
      <div>
        <AssignmentHeader
          students={students}
          assignmentScore={assignmentScore}
          modules={modules}
        />
        <ErrorMessage error={error} />
        <AssignmentFilters
          subjectData={subjectData}
          handleSubjectChange={handleSubjectChange}
          year={year}
          handleYearChange={handleYearChange}
        />

        {assignmentScore.length > 0 && (
          <AssignmentTabsAndControls
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
            scoreFilter={scoreFilter}
            setScoreFilter={setScoreFilter}
            handleReset={handleReset}
            handleExport={handleExport}
          />
        )}

        {modules.data.length > 0 && activeTab === "table" && (
          <PaginationControls
            pagination={pagination}
            handlePageChange={handlePageChange}
            totalPages={totalPages}
          />
        )}

        {activeTab === "table" && (
          <ScoreTable
            filteredStudents={filteredStudents}
            handleStudentClick={handleStudentClick}
            assignmentScore={assignmentScore}
            getStudentScore={getStudentScore}
            handleSort={handleSort}
            sortConfig={sortConfig}
            hasData={hasData}
            pagination={pagination}
          />
        )}

        {activeTab === "analytics" && assignmentScore.length > 0 && (
          <Suspense fallback={<LoadingState />}>
            <AnalyticsView
              topPerformers={topPerformers}
              moduleAverages={moduleAverages}
              scoreDistribution={scoreDistribution}
              handleStudentClick={handleStudentClick}
            />
          </Suspense>
        )}

        {assignmentScore.length > 0 && activeTab === "table" && <Legend />}
      </div>

      {showModal && (
        <Suspense fallback={null}>
          <StudentDetailsModal
            showModal={showModal}
            setShowModal={setShowModal}
            selectedStudent={selectedStudent}
            assignmentScore={assignmentScore}
            getStudentScore={getStudentScore}
          />
        </Suspense>
      )}
    </div>
  );
};

export default Assignment;
