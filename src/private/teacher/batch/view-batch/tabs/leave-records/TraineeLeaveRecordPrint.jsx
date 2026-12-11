/* eslint-disable react/prop-types */
import { forwardRef, memo } from "react";
import PrintLayout from "../../components/PrintLayout";
import { paginateSessionLeaveRecords } from "./leaveRecordHelpers";
import LeavePrimaryPage from "./components/print/LeavePrimaryPage";
import LeaveContinuationPage from "./components/print/LeaveContinuationPage";

/**
 * TraineeLeaveRecordPrint — Clean orchestrator supporting single trainee (`data`)
 * and whole-batch (`bulkData`) rendering with automatic CL/SL continuation pages.
 */
const TraineeLeaveRecordPrint = memo(
  forwardRef(function TraineeLeaveRecordPrint({ data, bulkData }, ref) {
    const studentsList =
      Array.isArray(bulkData) && bulkData.length > 0
        ? bulkData
        : data
          ? [data]
          : [];

    if (!studentsList.length) return null;

    return (
      <PrintLayout ref={ref} pageSize="a4" orientation="portrait">
        {studentsList.flatMap((studentData, studentIdx) =>
          (studentData?.pages || []).flatMap((pageData, pageIndex) => {
            const pageKey = `${studentData.userId || studentIdx}-${pageData.sessionId || pageIndex}`;
            const { primaryCL, primarySL, extensionPages } = paginateSessionLeaveRecords({
              clRecords: pageData.clRecords ?? studentData.clRecords ?? [],
              slRecords: pageData.slRecords ?? studentData.slRecords ?? [],
            });

            return [
              <LeavePrimaryPage
                key={`${pageKey}-main`}
                studentData={studentData}
                pageData={pageData}
                primaryCL={primaryCL}
                primarySL={primarySL}
                hasExtensions={extensionPages.length > 0}
              />,
              ...extensionPages.map((ext, extIdx) => (
                <LeaveContinuationPage
                  key={`${pageKey}-ext-${extIdx}`}
                  studentData={studentData}
                  pageData={pageData}
                  ext={ext}
                  extIdx={extIdx}
                />
              )),
            ];
          })
        )}
      </PrintLayout>
    );
  })
);

export default TraineeLeaveRecordPrint;
