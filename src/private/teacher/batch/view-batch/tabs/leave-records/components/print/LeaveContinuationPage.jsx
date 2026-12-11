/* eslint-disable react/prop-types */
import { memo } from "react";
import {
  ACCENT,
  BORDER_OUTER,
  outerFrameStyle,
  pageShellStyle,
  tdStyle,
  thStyle,
} from "./leavePrintStyles";
import {
  CasualLeaveColgroup,
  MedicalLeaveColgroup,
  SectionTitle,
  StyledTable,
} from "./LeavePrintShared";

const LeaveContinuationPage = memo(function LeaveContinuationPage({
  studentData,
  pageData,
  ext,
  extIdx,
}) {
  const clRowCount = Math.ceil((ext.clEntries?.length || 0) / 2);

  return (
    <div style={pageShellStyle}>
      <div style={outerFrameStyle}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderBottom: `2px solid ${BORDER_OUTER}`,
            paddingBottom: "6px",
            marginBottom: "8px",
            flexShrink: 0,
          }}
        >
          <div>
            <div
              style={{
                fontSize: "13px",
                fontWeight: "800",
                color: ACCENT,
                textTransform: "uppercase",
              }}
            >
              {studentData.collageName || "INDUSTRIAL TRAINING INSTITUTE"}
            </div>
            <div style={{ fontSize: "11px", fontWeight: "700", color: "#334155" }}>
              TRAINEE LEAVE RECORD — CONTINUATION SHEET ({extIdx + 2})
            </div>
          </div>
          <div style={{ textAlign: "right", fontSize: "10.5px", lineHeight: 1.35 }}>
            <div>
              <strong>Trainee:</strong>{" "}
              <span style={{ textTransform: "uppercase", fontWeight: "700" }}>
                {studentData.userName || "-"}
              </span>
            </div>
            <div>
              <strong>Code:</strong> {studentData.registerId || "-"} |{" "}
              <strong>Session:</strong> {pageData.yearRange || pageData.sessionName || "-"}
            </div>
          </div>
        </div>

        {ext.clEntries && ext.clEntries.length > 0 && (
          <>
            <SectionTitle>Casual Leave Record (Continued)</SectionTitle>
            <StyledTable style={{ marginBottom: "8px" }}>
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
                {Array.from({ length: clRowCount }).map((_, rowIdx) => {
                  const leftPos = rowIdx * 2;
                  const rightPos = leftPos + 1;
                  const lEntry = ext.clEntries[leftPos] || null;
                  const rEntry = ext.clEntries[rightPos] || null;
                  const leftSr = ext.clStartSr + leftPos;
                  const rightSr = rEntry ? ext.clStartSr + rightPos : "";
                  return (
                    <tr
                      key={rowIdx}
                      style={{
                        height: "24px",
                        background: rowIdx % 2 === 0 ? "#f8fafd" : "#ffffff",
                      }}
                    >
                      <td style={{ ...tdStyle, fontWeight: "700", color: ACCENT }}>{leftSr}</td>
                      <td style={{ ...tdStyle, textAlign: "left", paddingLeft: "5px", whiteSpace: "nowrap" }}>
                        {lEntry?.date || ""}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "left", paddingLeft: "5px", fontSize: "9px", wordBreak: "break-word" }}>
                        {lEntry?.reason || ""}
                      </td>
                      <td style={tdStyle}></td>
                      <td style={tdStyle}></td>
                      <td style={{ ...tdStyle, fontWeight: "700", color: ACCENT }}>{rightSr}</td>
                      <td style={{ ...tdStyle, textAlign: "left", paddingLeft: "5px", whiteSpace: "nowrap" }}>
                        {rEntry?.date || ""}
                      </td>
                      <td style={{ ...tdStyle, textAlign: "left", paddingLeft: "5px", fontSize: "9px", wordBreak: "break-word" }}>
                        {rEntry?.reason || ""}
                      </td>
                      <td style={tdStyle}></td>
                      <td style={tdStyle}></td>
                    </tr>
                  );
                })}
              </tbody>
            </StyledTable>
          </>
        )}

        {ext.slEntries && ext.slEntries.length > 0 && (
          <>
            <SectionTitle>Medical Leave Record (Continued)</SectionTitle>
            <StyledTable>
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
                {ext.slEntries.map((spell, idx) => (
                  <tr
                    key={idx}
                    style={{ background: idx % 2 === 0 ? "#f8fafd" : "#ffffff" }}
                  >
                    <td style={{ ...tdStyle, height: "24px", fontWeight: "700", color: ACCENT }}>
                      {ext.slStartSr + idx}
                    </td>
                    <td style={{ ...tdStyle, height: "24px", whiteSpace: "nowrap" }}>
                      {spell?.from || ""}
                    </td>
                    <td style={{ ...tdStyle, height: "24px", whiteSpace: "nowrap" }}>
                      {spell?.to || ""}
                    </td>
                    <td style={{ ...tdStyle, height: "24px", fontWeight: "700" }}>
                      {spell ? `${spell.days}d` : ""}
                    </td>
                    <td style={{ ...tdStyle, height: "24px", textAlign: "left", paddingLeft: "5px", fontSize: "9px", wordBreak: "break-word" }}>
                      {spell?.reason || ""}
                    </td>
                    <td style={{ ...tdStyle, height: "24px" }}></td>
                    <td style={{ ...tdStyle, height: "24px" }}></td>
                    <td style={{ ...tdStyle, height: "24px" }}></td>
                    <td style={{ ...tdStyle, height: "24px" }}></td>
                  </tr>
                ))}
              </tbody>
            </StyledTable>
          </>
        )}
      </div>
    </div>
  );
});

export default LeaveContinuationPage;
