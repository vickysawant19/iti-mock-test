/* eslint-disable react/prop-types */
import { memo } from "react";
import PrintHeader from "../../../../components/PrintHeader";
import PrintStudentInfo from "../../../../components/PrintStudentInfo";
import {
  ACCENT,
  calculateLeavePercentage,
  outerFrameStyle,
  pageShellStyle,
  tdLabelStyle,
  tdStyle,
  thStyle,
} from "./leavePrintStyles";
import {
  CasualLeaveColgroup,
  MedicalLeaveColgroup,
  SectionTitle,
  StyledTable,
} from "./LeavePrintShared";

const CL_TOTAL = 12;
const CL_PER_COL = 6;
const SL_ROWS = 4;

const ATTENDANCE_METRIC_ROWS = [
  { label: "Possible Days", key: "possibleDays", fmt: (v) => (v === 0 || v ? v : "") },
  { label: "Present Days", key: "presentDays", fmt: (v) => (v === 0 || v ? v : "") },
  { label: "Sick Leave", key: "sickLeave", fmt: (v) => v ?? "" },
  { label: "Casual Leave", key: "casualLeave", fmt: (v) => v ?? "" },
];

const LeavePrimaryPage = memo(function LeavePrimaryPage({
  studentData,
  pageData,
  primaryCL,
  primarySL,
  hasExtensions,
}) {
  return (
    <div style={pageShellStyle}>
      <div style={outerFrameStyle}>
        <PrintHeader
          collageName={studentData.collageName}
          heading="TRAINEE LEAVE RECORD"
        />

        <PrintStudentInfo
          data={studentData}
          yearRange={pageData.yearRange}
          sessionName={pageData.sessionName}
        />

        <SectionTitle>Attendance Details</SectionTitle>
        <StyledTable style={{ marginBottom: "2px" }}>
          <thead>
            <tr>
              <th style={{ ...thStyle, width: "16%", textAlign: "left", paddingLeft: "8px" }}>
                Months
              </th>
              {pageData.months.map((month, i) => (
                <th key={i} style={{ ...thStyle, width: "7%" }}>
                  {month.slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ATTENDANCE_METRIC_ROWS.map(({ label, key, fmt }, rowIdx) => (
              <tr
                key={label}
                style={{ background: rowIdx % 2 === 0 ? "#f8fafd" : "#ffffff" }}
              >
                <td style={tdLabelStyle}>{label}</td>
                {pageData.months.map((month, i) => (
                  <td key={i} style={tdStyle}>
                    {fmt(pageData?.data[month]?.[key])}
                  </td>
                ))}
              </tr>
            ))}
            <tr style={{ background: "#dbeafe" }}>
              <td
                style={{
                  ...tdLabelStyle,
                  background: "#bfdbfe",
                  color: "#1e40af",
                }}
              >
                Percentage %
              </td>
              {pageData.months.map((month, i) => (
                <td
                  key={i}
                  style={{
                    ...tdStyle,
                    fontWeight: "700",
                    fontSize: "10px",
                    color: "#1e40af",
                  }}
                >
                  {calculateLeavePercentage(pageData?.data[month])}
                </td>
              ))}
            </tr>
          </tbody>
        </StyledTable>

        <SectionTitle>
          Casual Leave Record{hasExtensions ? " (Page 1)" : ""}
        </SectionTitle>
        <StyledTable style={{ marginBottom: "2px" }}>
          <CasualLeaveColgroup />
          <thead>
            <tr>
              {["Sr.", "Date", "Reason", "CI", "GI",
                "Sr.", "Date", "Reason", "CI", "GI"].map((h, i) => (
                <th key={i} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: CL_PER_COL }).map((_, rowIdx) => {
              const leftIdx = rowIdx;
              const rightIdx = CL_PER_COL + rowIdx;
              const leftSr = CL_TOTAL - rowIdx;
              const rightSr = CL_PER_COL - rowIdx;
              const lEntry = primaryCL[leftIdx] || null;
              const rEntry = primaryCL[rightIdx] || null;
              return (
                <tr
                  key={rowIdx}
                  style={{
                    height: "23px",
                    background: rowIdx % 2 === 0 ? "#f8fafd" : "#ffffff",
                  }}
                >
                  <td style={{ ...tdStyle, fontWeight: "700", color: ACCENT }}>{leftSr}</td>
                  <td style={{ ...tdStyle, textAlign: "left", paddingLeft: "5px", whiteSpace: "nowrap" }}>
                    {lEntry?.date || ""}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      textAlign: "left",
                      paddingLeft: "5px",
                      fontSize: "9px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={lEntry?.reason || ""}
                  >
                    {lEntry?.reason || ""}
                  </td>
                  <td style={tdStyle}></td>
                  <td style={tdStyle}></td>
                  <td style={{ ...tdStyle, fontWeight: "700", color: ACCENT }}>{rightSr}</td>
                  <td style={{ ...tdStyle, textAlign: "left", paddingLeft: "5px", whiteSpace: "nowrap" }}>
                    {rEntry?.date || ""}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      textAlign: "left",
                      paddingLeft: "5px",
                      fontSize: "9px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={rEntry?.reason || ""}
                  >
                    {rEntry?.reason || ""}
                  </td>
                  <td style={tdStyle}></td>
                  <td style={tdStyle}></td>
                </tr>
              );
            })}
          </tbody>
        </StyledTable>

        <SectionTitle>Medical Leave Record</SectionTitle>
        <StyledTable style={{ marginBottom: "2px" }}>
          <MedicalLeaveColgroup />
          <thead>
            <tr>
              {["Sr.", "From", "To", "Days", "Reason / Diagnosis",
                "Order", "Trai.", "Inst.", "G.I."].map((h, i) => (
                <th key={i} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: SL_ROWS }).map((_, i) => {
              const spell = primarySL[i] || null;
              return (
                <tr key={i} style={{ background: i % 2 === 0 ? "#f8fafd" : "#ffffff" }}>
                  <td style={{ ...tdStyle, height: "23px", fontWeight: "700", color: ACCENT }}>
                    {i + 1}
                  </td>
                  <td style={{ ...tdStyle, height: "23px", whiteSpace: "nowrap" }}>
                    {spell?.from || ""}
                  </td>
                  <td style={{ ...tdStyle, height: "23px", whiteSpace: "nowrap" }}>
                    {spell?.to || ""}
                  </td>
                  <td style={{ ...tdStyle, height: "23px", fontWeight: spell ? "700" : "400" }}>
                    {spell ? `${spell.days}d` : ""}
                  </td>
                  <td
                    style={{
                      ...tdStyle,
                      height: "23px",
                      textAlign: "left",
                      paddingLeft: "5px",
                      fontSize: "9px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                    title={spell?.reason || ""}
                  >
                    {spell?.reason || ""}
                  </td>
                  <td style={{ ...tdStyle, height: "23px" }}></td>
                  <td style={{ ...tdStyle, height: "23px" }}></td>
                  <td style={{ ...tdStyle, height: "23px" }}></td>
                  <td style={{ ...tdStyle, height: "23px" }}></td>
                </tr>
              );
            })}
          </tbody>
        </StyledTable>

        <SectionTitle>Meeting with Parents</SectionTitle>
        <StyledTable>
          <thead>
            <tr>
              {["Sr.", "Reason", "Report", "Par.", "Ins.", "GI", "Pri."].map((h, i) => (
                <th key={i} style={thStyle}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 5 }).map((_, i) => (
              <tr
                key={i}
                style={{ background: i % 2 === 0 ? "#f8fafd" : "#ffffff" }}
              >
                <td style={{ ...tdStyle, height: "23px", fontWeight: "600", color: ACCENT }}>
                  {i + 1}
                </td>
                {Array.from({ length: 6 }).map((__, j) => (
                  <td key={j} style={{ ...tdStyle, height: "23px" }}></td>
                ))}
              </tr>
            ))}
          </tbody>
        </StyledTable>
      </div>
    </div>
  );
});

export default LeavePrimaryPage;
