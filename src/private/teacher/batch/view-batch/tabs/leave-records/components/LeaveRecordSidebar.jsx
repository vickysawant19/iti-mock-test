/* eslint-disable react/prop-types */
import { memo } from "react";
import { Download, Layers, Loader2, Printer } from "lucide-react";
import SearchableSelectDropdown from "../../../components/SearchableSelectDropdown";

const LeaveRecordSidebar = memo(function LeaveRecordSidebar({
  studentProfiles,
  selectedStudent,
  onSelectStudent,
  leaveData,
  isBulkMode,
  isDownloadingPdf,
  isBulkGenerating,
  pdfProgress,
  onPrint,
  onDownloadPdf,
  onGenerateBatch,
  onExitBulkMode,
}) {
  return (
    <div className="w-full lg:w-80 shrink-0 flex flex-col gap-5">
      <SearchableSelectDropdown
        label="Select Student"
        items={studentProfiles}
        selectedItem={selectedStudent}
        getKey={(s) => s.userId}
        getLabel={(s) => s.userName}
        getSearchText={(s) => `${s.userName || ""} ${s.studentId || ""}`}
        getBadge={(s) => (s.studentId && s.studentId !== "NA" ? `#${s.studentId}` : null)}
        placeholder="Select student"
        searchPlaceholder="Search trainee..."
        onSelect={onSelectStudent}
      />

      <div className="flex flex-col gap-3 w-full">
        {!isBulkMode && leaveData && (
          <>
            <button
              type="button"
              onClick={onPrint}
              disabled={isDownloadingPdf || isBulkGenerating}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-60 transition-colors dark:bg-blue-700 dark:hover:bg-blue-800"
            >
              <Printer className="h-5 w-5" />
              Print Student Record
            </button>
            <button
              type="button"
              onClick={() => onDownloadPdf("single")}
              disabled={isDownloadingPdf || isBulkGenerating}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-md hover:bg-emerald-700 disabled:opacity-60 transition-colors"
            >
              {isDownloadingPdf ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Download className="h-4 w-4" />
              )}
              {isDownloadingPdf && pdfProgress
                ? `Downloading (${pdfProgress.current}/${pdfProgress.total})...`
                : "Download Student PDF"}
            </button>
          </>
        )}

        <div className="mt-1 p-3.5 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-gray-600 dark:text-gray-300">
              Whole Batch Bulk Export
            </span>
            <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300">
              {studentProfiles.length} Trainees
            </span>
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Generate all trainees&apos; leave records together and download as one PDF.
          </p>

          {isBulkMode ? (
            <>
              <button
                type="button"
                onClick={onPrint}
                disabled={isDownloadingPdf || isBulkGenerating}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-60 transition-colors"
              >
                <Printer className="h-4 w-4" />
                Print Batch Records
              </button>
              <button
                type="button"
                onClick={() => onDownloadPdf("batch")}
                disabled={isBulkGenerating || isDownloadingPdf}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium bg-emerald-600 text-white rounded-md hover:bg-emerald-700 disabled:opacity-60 transition-colors"
              >
                {isDownloadingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {isDownloadingPdf && pdfProgress
                  ? `Downloading (${pdfProgress.current}/${pdfProgress.total})...`
                  : "Download Batch PDF"}
              </button>
              <button
                type="button"
                onClick={onExitBulkMode}
                className="text-xs font-medium text-blue-600 hover:underline dark:text-blue-400 text-center pt-1"
              >
                {selectedStudent
                  ? `Back to Single Student (${selectedStudent.userName})`
                  : "Close Batch Preview"}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onGenerateBatch}
                disabled={isBulkGenerating || isDownloadingPdf}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-60 transition-colors"
              >
                {isBulkGenerating ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Layers className="h-4 w-4" />
                )}
                {isBulkGenerating ? "Generating All..." : "Preview All Batch Records"}
              </button>
              <button
                type="button"
                onClick={() => onDownloadPdf("batch")}
                disabled={isBulkGenerating || isDownloadingPdf}
                className="w-full flex items-center justify-center gap-2 px-3 py-2 text-sm font-medium border border-emerald-600 text-emerald-700 dark:text-emerald-400 dark:border-emerald-500 rounded-md hover:bg-emerald-50 dark:hover:bg-emerald-950/30 disabled:opacity-60 transition-colors"
              >
                {isDownloadingPdf ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                Download Batch PDF
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
});

export default LeaveRecordSidebar;
