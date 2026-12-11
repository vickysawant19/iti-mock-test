/* eslint-disable react/prop-types */
import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { useReactToPrint } from "react-to-print";
import { useSearchParams } from "react-router-dom";
import { useBatchSchoolInfo } from "../../hooks/useBatchSchoolInfo";
import LoadingState from "../../components/LoadingState";
import PrintPreviewFrame from "../../components/PrintPreviewFrame";
import ProgressCardPrint from "./ProgressCardPrint";
import ProgressCardSidebar from "./components/ProgressCardSidebar";
import { useProgressCardData } from "./hooks/useProgressCardData";

const EditProgressCard = lazy(() => import("./EditProgressCard"));

const ProgressCard = ({ studentProfiles = [], batchData }) => {
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [editMode, setEditMode] = useState(false);
  const [pinkForm, setPinkForm] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();

  const printRef = useRef(null);

  const { college, trade, collegeDataLoading, tradeDataLoading } = useBatchSchoolInfo(batchData);

  const { progressData, setProgressData, isLoading: isFetchingStats } = useProgressCardData({
    batchData,
    college,
    trade,
    selectedStudent,
  });

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `progress-card-${progressData?.userName || "student"}`,
  });

  useEffect(() => {
    if (selectedStudent) {
      setSearchParams((prevData) => {
        const data = Object.fromEntries(prevData);
        return { ...data, userId: selectedStudent.userId };
      });
    }
  }, [selectedStudent, setSearchParams]);

  useEffect(() => {
    if (selectedStudent || !Array.isArray(studentProfiles) || !studentProfiles.length) {
      return;
    }

    const userIdFromUrl = searchParams.get("userId");
    if (!userIdFromUrl) return;

    const foundStudent = studentProfiles.find(
      (student) => student.userId === userIdFromUrl
    );
    if (foundStudent) {
      setSelectedStudent(foundStudent);
    }
  }, [studentProfiles, searchParams, selectedStudent]);

  const handleStudentSelect = useCallback((student) => {
    setSelectedStudent(student);
    setEditMode(false);
  }, []);

  const handleToggleEditMode = useCallback(() => {
    setEditMode((prev) => !prev);
  }, []);

  if (collegeDataLoading || tradeDataLoading || studentProfiles === null) {
    return <LoadingState />;
  }

  if (!Array.isArray(studentProfiles) || !studentProfiles.length) {
    return (
      <div className="text-center text-gray-500 py-10">
        No students found in this batch
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col lg:flex-row gap-6 p-4 sm:p-6 dark:bg-gray-900 bg-gray-50 min-h-screen">
      <ProgressCardSidebar
        studentProfiles={studentProfiles}
        selectedStudent={selectedStudent}
        onSelectStudent={handleStudentSelect}
        hasProgressData={Boolean(progressData)}
        editMode={editMode}
        onToggleEditMode={handleToggleEditMode}
        pinkForm={pinkForm}
        onTogglePinkForm={setPinkForm}
        onPrint={handlePrint}
      />

      {/* Right Side: Edit Mode or Progress Card Preview */}
      {editMode ? (
        <div className="w-full lg:flex-1 min-w-0">
          <div className="w-full h-full rounded-md dark:bg-gray-800">
            <Suspense fallback={<LoadingState />}>
              <EditProgressCard
                progressData={progressData}
                setProgressdata={setProgressData}
                setEditMode={setEditMode}
                batchData={batchData}
              />
            </Suspense>
          </div>
        </div>
      ) : (
        <PrintPreviewFrame
          isLoading={isFetchingStats}
          hasContent={Boolean(progressData)}
          emptyMessage="Select a student to view their progress card"
        >
          <ProgressCardPrint
            ref={printRef}
            data={progressData}
            pinkForm={pinkForm}
          />
        </PrintPreviewFrame>
      )}
    </div>
  );
};

export default ProgressCard;
