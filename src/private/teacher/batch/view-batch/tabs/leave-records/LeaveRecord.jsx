/* eslint-disable react/prop-types */
import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useReactToPrint } from "react-to-print";
import { useSearchParams } from "react-router-dom";
import { toast } from "react-toastify";

import LoadingState from "../../components/LoadingState";
import PrintPreviewFrame from "../../components/PrintPreviewFrame";
import { useBatchSchoolInfo } from "../../hooks/useBatchSchoolInfo";
import { isPdfExportCancelledError } from "@/utils/pdfExportErrors";
import TraineeLeaveRecordPrint from "./TraineeLeaveRecordPrint";
import LeaveRecordSidebar from "./components/LeaveRecordSidebar";
import { useLeaveRecordData } from "./hooks/useLeaveRecordData";

const PdfExportProgressModal = lazy(
  () => import("../../components/PdfExportProgressModal"),
);

const TraineeLeaveRecord = ({ studentProfiles = [], batchData }) => {
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [pdfProgress, setPdfProgress] = useState(null);
  const [exportModalState, setExportModalState] = useState({
    open: false,
    title: "Downloading Leave Records PDF",
    fileName: "",
    phase: "preparing",
    current: 0,
    total: 0,
    isPaused: false,
  });
  const [searchParams, setSearchParams] = useSearchParams();

  const printRef = useRef(null);
  const exportControllerRef = useRef({ isPaused: false, isCancelled: false });

  useEffect(() => {
    const controller = exportControllerRef.current;
    return () => {
      controller.isCancelled = true;
    };
  }, []);

  const { college, trade, collegeDataLoading, tradeDataLoading } =
    useBatchSchoolInfo(batchData);

  const {
    leaveData,
    bulkLeaveData,
    setBulkLeaveData,
    isFetchingStats,
    isBulkGenerating,
    generateBatchLeaveRecords,
  } = useLeaveRecordData({
    batchData,
    studentProfiles,
    college,
    trade,
    selectedStudent,
  });

  const isBulkMode = Array.isArray(bulkLeaveData) && bulkLeaveData.length > 0;
  const activeBatchSlug = (batchData?.BatchName || "batch")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: isBulkMode
      ? `${activeBatchSlug}-leave-records`
      : `leave-record-${leaveData?.userName || "student"}`,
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
    if (
      selectedStudent ||
      !Array.isArray(studentProfiles) ||
      !studentProfiles.length
    ) {
      return;
    }

    const userIdFromUrl = searchParams.get("userId");
    if (!userIdFromUrl) return;

    const foundStudent = studentProfiles.find(
      (student) => student.userId === userIdFromUrl,
    );
    if (foundStudent) {
      setSelectedStudent(foundStudent);
    }
  }, [studentProfiles, searchParams, selectedStudent]);

  const handleStudentSelect = useCallback(
    (student) => {
      setBulkLeaveData(null);
      setSelectedStudent(student);
    },
    [setBulkLeaveData],
  );

  const handleTogglePauseExport = useCallback(() => {
    const controller = exportControllerRef.current;
    const nextPaused = !controller.isPaused;
    controller.isPaused = nextPaused;
    setExportModalState((prev) => ({
      ...prev,
      isPaused: nextPaused,
      phase: nextPaused ? "paused" : "exporting",
    }));
  }, []);

  const handleCancelExport = useCallback(() => {
    exportControllerRef.current.isCancelled = true;
    exportControllerRef.current.isPaused = false;
    setExportModalState((prev) => ({
      ...prev,
      open: false,
      isPaused: false,
    }));
  }, []);

  const handleDownloadPdf = useCallback(
    async (mode = "current") => {
      const controller = { isPaused: false, isCancelled: false };
      exportControllerRef.current = controller;

      const initialBulk = mode === "batch" || isBulkMode;
      const targetFileName = initialBulk
        ? `${activeBatchSlug}-leave-records.pdf`
        : `leave-record-${(leaveData?.userName || "student")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")}.pdf`;

      setIsDownloadingPdf(true);
      setPdfProgress(null);
      setExportModalState({
        open: true,
        title: initialBulk
          ? "Downloading Batch Leave Records PDF"
          : "Downloading Leave Record PDF",
        fileName: targetFileName,
        phase: mode === "batch" && !isBulkMode ? "preparing" : "exporting",
        current: 0,
        total: 0,
        isPaused: false,
      });

      try {
        let targetBulk = isBulkMode ? bulkLeaveData : null;
        if (mode === "batch" && (!targetBulk || !targetBulk.length)) {
          targetBulk = await generateBatchLeaveRecords();
          if (controller.isCancelled) return;
          if (!targetBulk.length) return;
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
          );
          if (controller.isCancelled) return;
        }

        // Lazy-load jspdf + html-to-image only when user downloads a PDF
        const { exportPrintRootToPdf } = await import("@/utils/pdfExport");
        await exportPrintRootToPdf({
          printRootEl: printRef.current,
          fileName: targetFileName,
          orientation: "portrait",
          controller,
          onProgress: (prog) => {
            setPdfProgress(prog);
            setExportModalState((prev) => ({
              ...prev,
              phase:
                prog.status || (controller.isPaused ? "paused" : "exporting"),
              current: prog.current ?? prev.current,
              total: prog.total ?? prev.total,
              isPaused: controller.isPaused,
            }));
          },
        });
        toast.success("PDF downloaded!");
      } catch (error) {
        if (isPdfExportCancelledError(error)) {
          toast.info("PDF download cancelled.");
        } else {
          console.error("PDF export failed:", error);
          toast.error(error?.message || "Failed to download PDF");
        }
      } finally {
        setIsDownloadingPdf(false);
        setPdfProgress(null);
        setExportModalState((prev) => ({
          ...prev,
          open: false,
          isPaused: false,
        }));
      }
    },
    [
      isBulkMode,
      activeBatchSlug,
      leaveData?.userName,
      bulkLeaveData,
      generateBatchLeaveRecords,
    ],
  );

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

  const bulkBanner = isBulkMode ? (
    <div className="mb-2 px-3 py-2 rounded-md bg-indigo-50 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-indigo-800 dark:text-indigo-200">
      <span>
        Batch Mode: Showing leave records for all{" "}
        <strong>{bulkLeaveData.length}</strong> trainees
      </span>
      {pdfProgress && (
        <span>
          Exporting PDF page {pdfProgress.current} of {pdfProgress.total}...
        </span>
      )}
    </div>
  ) : null;

  return (
    <div className="w-full h-full flex flex-col lg:flex-row gap-6 p-4 sm:p-6 dark:bg-gray-900 bg-gray-50 min-h-screen">
      <LeaveRecordSidebar
        studentProfiles={studentProfiles}
        selectedStudent={selectedStudent}
        onSelectStudent={handleStudentSelect}
        leaveData={leaveData}
        isBulkMode={isBulkMode}
        isDownloadingPdf={isDownloadingPdf}
        isBulkGenerating={isBulkGenerating}
        pdfProgress={pdfProgress}
        onPrint={handlePrint}
        onDownloadPdf={handleDownloadPdf}
        onGenerateBatch={generateBatchLeaveRecords}
        onExitBulkMode={() => setBulkLeaveData(null)}
      />

      <PrintPreviewFrame
        isLoading={isBulkGenerating || isFetchingStats}
        hasContent={isBulkMode || Boolean(leaveData)}
        emptyMessage="Select a student or click Preview All Batch Records to view & download leave records"
        banner={bulkBanner}
      >
        <TraineeLeaveRecordPrint
          ref={printRef}
          data={isBulkMode ? null : leaveData}
          bulkData={isBulkMode ? bulkLeaveData : null}
        />
      </PrintPreviewFrame>

      {exportModalState.open && (
        <Suspense fallback={null}>
          <PdfExportProgressModal
            isOpen={exportModalState.open}
            title={exportModalState.title}
            fileName={exportModalState.fileName}
            phase={exportModalState.phase}
            current={exportModalState.current}
            total={exportModalState.total}
            isPaused={exportModalState.isPaused}
            onTogglePause={handleTogglePauseExport}
            onCancel={handleCancelExport}
          />
        </Suspense>
      )}
    </div>
  );
};

export default TraineeLeaveRecord;
