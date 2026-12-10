import { useState, useEffect, useMemo, useRef } from "react";
import { Printer } from "lucide-react";
import { useReactToPrint } from "react-to-print";
import TraineeLeaveRecordPrint from "./TraineeLeaveRecordPrint";
import { useGetCollegeQuery } from "@/store/api/collegeApi";
import { useGetTradeQuery } from "@/store/api/tradeApi";
import { getMonthsArray } from "../../../util/util";
import LoadingState from "../../components/LoadingState";
import { useSearchParams } from "react-router-dom";
import { newAttendanceService } from "@/services/attendance/newAttendanceService";
import holidayService from "@/services/attendance/holidaysService";
import { normalizeBatchSessions, formatSessionLabel } from "../../../util/batchSessionUtil";
import { buildStudentLeaveSummary } from "./leaveRecordHelpers";

const TraineeLeaveRecord = ({ studentProfiles = [], batchData }) => {
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [leaveData, setLeaveData] = useState(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [, setIsFetchingStats] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();

  const printRef = useRef(null);

  const { data: college, isLoading: collegeDataLoading } = useGetCollegeQuery(
    batchData?.collegeId,
    { skip: !batchData?.collegeId }
  );
  const { data: trade, isLoading: tradeDataLoading } = useGetTradeQuery(
    batchData?.tradeId,
    { skip: !batchData?.tradeId }
  );

  const handlePrint = useReactToPrint({
    contentRef: printRef,
    documentTitle: `leave-record-${leaveData?.userName || "student"}`,
  });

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

        // Scope CL and SL records cleanly to the session's months when multi-year
        const sessionClRecords =
          sessions.length > 1
            ? clRecords.filter((rec) => sessionMonthSet.has(rec.monthKey))
            : clRecords;
        const sessionSlEntries =
          sessions.length > 1
            ? rawSL.filter((rec) => sessionMonthSet.has(rec.monthKey))
            : rawSL;
        const sessionSlRecords = buildSlSpells(sessionSlEntries);

        pages.push({
          sessionId: session.id,
          sessionName: session.name || session.year,
          months: sessionMonths,
          data: pageData,
          clRecords: sessionClRecords,
          slRecords: sessionSlRecords,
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
    if (selectedStudent) {
      setSearchParams((prevData) => {
        const data = Object.fromEntries(prevData);
        return { ...data, userId: selectedStudent.userId };
      });
    }
  }, [selectedStudent, setSearchParams]);

  useEffect(() => {
    if (selectedStudent) return;

    const userIdFromUrl = searchParams.get("userId");
    if (!userIdFromUrl || !studentProfiles.length) return;

    const foundStudent = studentProfiles.find(
      (student) => student.userId === userIdFromUrl
    );

    if (
      foundStudent &&
      (!selectedStudent || selectedStudent.userId !== userIdFromUrl)
    ) {
      const newSelectedStudent = {
        ...foundStudent,
        collageName: college?.collageName,
        tradeName: trade?.tradeName,
      };
      setSelectedStudent(newSelectedStudent);
    }
  }, [studentProfiles, college, trade, searchParams, selectedStudent]);

  useEffect(() => {
    const fetchAndProcessData = async () => {
      if (!selectedStudent || !batchData) {
        setLeaveData(null);
        return;
      }

      setIsFetchingStats(true);
      try {
        const [attendanceRecords, batchHolidays] = await Promise.all([
          newAttendanceService.getStudentAttendance(
            selectedStudent.userId,
            batchData.$id
          ),
          holidayService.getBatchHolidays(batchData.$id).catch(() => []),
        ]);

        const data = processStudentData(
          selectedStudent,
          batchData,
          attendanceRecords,
          batchHolidays
        );
        setLeaveData(data);
      } catch (error) {
        console.error("Error fetching leave stats:", error);
      } finally {
        setIsFetchingStats(false);
      }
    };

    fetchAndProcessData();
  }, [selectedStudent, batchData, processStudentData]);

  const handleStudentSelect = (student) => {
    const newSelectedStudent = {
      ...student,
      collageName: college?.collageName,
      tradeName: trade?.tradeName,
    };
    setSelectedStudent(newSelectedStudent);
    setIsDropdownOpen(false);
  };

  if (collegeDataLoading || tradeDataLoading) return <LoadingState />;

  if (!studentProfiles || !studentProfiles.length) {
    return (
      <div className="text-center text-gray-500 py-10">
        No students found in this batch
      </div>
    );
  }

  return (
    <div className="w-full h-full flex flex-col lg:flex-row gap-6 p-4 sm:p-6 dark:bg-gray-900 bg-gray-50 min-h-screen">
      
      {/* Left Sidebar */}
      <div className="w-full lg:w-80 shrink-0 flex flex-col gap-6">
        {/* Student Selector Dropdown */}
        <div className="relative w-full">
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Select Student
          </label>
          <button
            onClick={() => setIsDropdownOpen(!isDropdownOpen)}
            className="w-full flex justify-between items-center px-4 py-2 bg-white border border-gray-300 rounded-md shadow-xs hover:bg-gray-50 dark:bg-gray-800 dark:border-gray-700 dark:text-white dark:hover:bg-gray-700"
          >
            <span className="text-gray-700 dark:text-white truncate">
              {selectedStudent ? selectedStudent.userName : "Select student"}
            </span>
            <svg
              className="w-4 h-4 text-gray-500 dark:text-gray-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </button>

          {isDropdownOpen && (
            <div className="absolute w-full mt-1 bg-white border border-gray-300 rounded-md shadow-lg z-10 max-h-60 overflow-y-auto dark:bg-gray-800 dark:border-gray-700 dark:text-white">
              {studentProfiles.map((student) => (
                <div
                  key={student.userId}
                  className="px-4 py-2 hover:bg-gray-100 cursor-pointer dark:hover:bg-gray-700 dark:text-white"
                  onClick={() => handleStudentSelect(student)}
                >
                  {student.userName}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col gap-3 w-full">
          {leaveData && (
            <button
              onClick={handlePrint}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors dark:bg-blue-700 dark:hover:bg-blue-800"
            >
              <Printer className="h-5 w-5" />
              Print / Save PDF
            </button>
          )}
        </div>
      </div>

      {/* Right Side: Live Preview */}
      <div className="w-full lg:flex-1 min-w-0">
        <div className="overflow-auto border rounded-lg shadow-xs dark:border-gray-700 bg-white">
          {leaveData ? (
            <TraineeLeaveRecordPrint ref={printRef} data={leaveData} />
          ) : (
            <div className="w-full h-[600px] sm:h-[842px] flex items-center justify-center bg-white dark:bg-gray-800">
              <p className="text-gray-500 dark:text-gray-400">
                Select a student to view their leave record
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TraineeLeaveRecord;
