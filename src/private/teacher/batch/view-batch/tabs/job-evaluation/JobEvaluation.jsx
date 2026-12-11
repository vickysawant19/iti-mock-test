/* eslint-disable react/prop-types */
import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";

import PrintPreviewFrame from "../../components/PrintPreviewFrame";
import { useBatchSchoolInfo } from "../../hooks/useBatchSchoolInfo";
import JobEvaluationPrintDynamic from "./JobEvaluationPrintDynamic";
import { jobEvaluationDataAdapter } from "./jobEvaluationDataAdapter";
import JobEvaluationSidebar from "./components/JobEvaluationSidebar";
import { useJobEvaluationData } from "./hooks/useJobEvaluationData";

const ManageScoresModal = lazy(() => import("./ManageScoresModal"));

const JobEvaluation = ({ studentProfiles = [], batchData }) => {
  const printRef = useRef(null);
  const [selectedYear, setSelectedYear] = useState("FIRST");
  const [selectedModule, setSelectedModule] = useState(null);
  const [tempImages, setTempImages] = useState([]);
  const [customScores, setCustomScores] = useState({});
  const [isManageScoresOpen, setIsManageScoresOpen] = useState(false);

  const tempImagesRef = useRef(tempImages);
  useEffect(() => {
    tempImagesRef.current = tempImages;
  }, [tempImages]);

  useEffect(() => {
    return () => {
      tempImagesRef.current.forEach((url) => URL.revokeObjectURL(url));
    };
  }, []);

  const { college, collegeDataLoading } = useBatchSchoolInfo(batchData);
  const { modules, selectedModuleWithDates, studentAttendance, isLoading } =
    useJobEvaluationData({ batchData, selectedYear, selectedModule });

  const studentsMap = useMemo(() => {
    if (!Array.isArray(studentProfiles)) return new Map();
    return new Map(studentProfiles.map((item, idx) => [idx + 1, item]));
  }, [studentProfiles]);

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `P${selectedModuleWithDates?.moduleId?.slice(1) || ""}-${
      selectedModuleWithDates?.moduleName?.slice(0, 40).split(" ").join("-") || "report"
    }`,
  });

  const handleSelectYear = useCallback((year) => {
    setSelectedYear(year);
    setSelectedModule(null);
  }, []);

  const handleSelectModule = useCallback((mod) => {
    setCustomScores({});
    setTempImages((prev) => {
      prev.forEach((url) => URL.revokeObjectURL(url));
      return [];
    });
    setSelectedModule(mod);
  }, []);

  const handleImageUpload = useCallback((e) => {
    if (!e.target.files) return;
    const files = Array.from(e.target.files);
    const newImages = files.map((file) => URL.createObjectURL(file));
    setTempImages((prev) => [...prev, ...newImages]);
  }, []);

  const removeTempImage = useCallback((indexToRemove) => {
    setTempImages((prev) => {
      const newImages = [...prev];
      URL.revokeObjectURL(newImages[indexToRemove]);
      newImages.splice(indexToRemove, 1);
      return newImages;
    });
  }, []);

  const baseData = useMemo(() => {
    if (!selectedModuleWithDates) return null;
    return jobEvaluationDataAdapter.adaptLegacyData(
      studentsMap,
      college,
      selectedModuleWithDates,
      studentAttendance,
      tempImages
    );
  }, [studentsMap, college, selectedModuleWithDates, studentAttendance, tempImages]);

  const finalData = useMemo(() => {
    if (!baseData) return null;

    const newStudents = baseData.students.map((std) => {
      const custom = customScores[std.userId];
      if (!custom) return std;

      if (custom.isAbsent) {
        const emptyScores = {};
        Object.keys(std.scores).forEach((k) => {
          emptyScores[k] = "-";
        });
        return { ...std, scores: emptyScores, total: "AB" };
      }

      const mergedScores = { ...std.scores, ...custom.scores };
      let sum = 0;
      Object.values(mergedScores).forEach((val) => {
        const n = Number(val);
        if (!isNaN(n)) sum += n;
      });
      return { ...std, scores: mergedScores, total: sum };
    });

    return {
      ...baseData,
      students: newStudents,
    };
  }, [baseData, customScores]);

  if (!Array.isArray(studentProfiles) || !studentProfiles.length) {
    return (
      <div className="text-center text-gray-500 py-10">
        No students found in this batch
      </div>
    );
  }

  return (
    <div className="w-full mx-auto p-4 sm:p-6 text-sm dark:bg-gray-900 flex flex-col lg:flex-row gap-6 items-start">
      <JobEvaluationSidebar
        selectedYear={selectedYear}
        onSelectYear={handleSelectYear}
        modules={modules}
        selectedModule={selectedModule}
        onSelectModule={handleSelectModule}
        canManageAndPrint={Boolean(Array.isArray(modules) && selectedModuleWithDates && finalData)}
        onOpenManageScores={() => setIsManageScoresOpen(true)}
        onPrint={handlePrint}
        studentCount={studentsMap.size}
        tempImages={tempImages}
        onUploadImages={handleImageUpload}
        onRemoveImage={removeTempImage}
      />

      <PrintPreviewFrame
        isLoading={isLoading || collegeDataLoading}
        hasContent={Boolean(finalData)}
        emptyMessage="Select a module to view the job evaluation report."
      >
        {finalData && (
          <JobEvaluationPrintDynamic
            ref={printRef}
            data={finalData}
            studentsPerPage={Math.min(studentsMap.size || 1, 24)}
          />
        )}
      </PrintPreviewFrame>

      {isManageScoresOpen && finalData && baseData && (
        <Suspense fallback={null}>
          <ManageScoresModal
            isOpen={isManageScoresOpen}
            setIsOpen={setIsManageScoresOpen}
            evaluationPoints={finalData.evaluationPoints}
            students={baseData.students}
            customScores={customScores}
            setCustomScores={setCustomScores}
            jobData={finalData.job}
          />
        </Suspense>
      )}
    </div>
  );
};

export default JobEvaluation;
