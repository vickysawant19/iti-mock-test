/* eslint-disable react/prop-types */
import React, { memo } from "react";
import { PRACTICAL_GRADES, WRITING_GRADES } from "../../progressCardHelpers";
import { BORDER, DATA_INK, tdBackStyle, thBackStyle } from "./progressCardPrintStyles";

const ProgressCardBackPage = memo(function ProgressCardBackPage({
  monthlyRows = [],
  quarterlyRows = [],
  pageBg,
}) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: pageBg,
        color: "#111827",
        boxSizing: "border-box",
        padding: "9mm 10mm",
        fontFamily: "Arial, Helvetica, sans-serif",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {/* 1. Monthly Test Table (12 Months) */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          tableLayout: "fixed",
          border: `1.5px solid ${BORDER}`,
        }}
      >
        <colgroup>
          <col style={{ width: "4%" }} />
          <col style={{ width: "13%" }} />
          <col style={{ width: "5.5%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "7.5%" }} />
          <col style={{ width: "7.5%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "8%" }} />
        </colgroup>
        <thead>
          <tr>
            <th style={thBackStyle}>SR.<br />NO.</th>
            <th style={thBackStyle}>MONTHLY<br />TEST FOR</th>
            <th style={thBackStyle}>PR<br />300</th>
            <th style={thBackStyle}>PART<br />&apos;A&apos; TT<br />100</th>
            <th style={thBackStyle}>PART<br />&apos;B&apos; ES<br />50</th>
            <th style={thBackStyle}>PART &apos;A&apos;<br />W/CAL SCI<br />50</th>
            <th style={thBackStyle}>ENG.<br />DRG.<br />50</th>
            <th style={thBackStyle}>TOTAL<br />550</th>
            <th style={thBackStyle}>INST.<br />SIGN.</th>
            <th style={thBackStyle}>DRG<br />INST SIGN</th>
            <th style={thBackStyle}>MATH<br />INST SIGN</th>
            <th style={thBackStyle}>G. I.<br />SIGN.</th>
            <th style={thBackStyle}>P./VP<br />SIGN.</th>
            <th style={thBackStyle}>REMARK</th>
          </tr>
        </thead>
        <tbody>
          {monthlyRows.map((row) => (
            <tr key={`m-${row.srNo}`} style={{ height: "23px" }}>
              <td style={tdBackStyle}>{row.srNo}</td>
              <td
                style={{
                  ...tdBackStyle,
                  textAlign: "left",
                  paddingLeft: "5px",
                  fontWeight: "600",
                }}
              >
                {row.monthLabel}
              </td>
              <td style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                {row.pr ?? ""}
              </td>
              <td style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                {row.tt ?? ""}
              </td>
              <td style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                {row.es ?? ""}
              </td>
              <td style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                {row.wcal ?? ""}
              </td>
              <td style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                {row.engDrg ?? ""}
              </td>
              <td style={{ ...tdBackStyle, fontWeight: "700", color: DATA_INK }}>
                {row.total ?? ""}
              </td>
              <td style={tdBackStyle}></td>
              <td style={tdBackStyle}></td>
              <td style={tdBackStyle}></td>
              <td style={tdBackStyle}></td>
              <td style={tdBackStyle}></td>
              <td
                style={{
                  ...tdBackStyle,
                  textAlign: "left",
                  paddingLeft: "4px",
                  fontSize: "7.5px",
                  color: DATA_INK,
                }}
              >
                {row.remark || ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* 2. Grade Legend Table */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          tableLayout: "fixed",
          borderLeft: `1.5px solid ${BORDER}`,
          borderRight: `1.5px solid ${BORDER}`,
          borderBottom: `1.5px solid ${BORDER}`,
        }}
      >
        <colgroup>
          <col style={{ width: "4%" }} />
          <col style={{ width: "4%" }} />
          <col style={{ width: "46%" }} />
          <col style={{ width: "46%" }} />
        </colgroup>
        <tbody>
          <tr>
            <td rowSpan={3} style={tdBackStyle}></td>
            <td rowSpan={3} style={tdBackStyle}></td>
            <td
              colSpan={2}
              style={{
                ...tdBackStyle,
                fontSize: "10.5px",
                fontWeight: "800",
                padding: "3px",
              }}
            >
              Grade Legend
            </td>
          </tr>
          <tr>
            <td style={{ ...tdBackStyle, fontSize: "9.5px", fontWeight: "700", padding: "3px" }}>
              For Writing
            </td>
            <td style={{ ...tdBackStyle, fontSize: "9.5px", fontWeight: "700", padding: "3px" }}>
              For Practical
            </td>
          </tr>
          <tr>
            <td
              style={{
                ...tdBackStyle,
                textAlign: "left",
                padding: "4px 12px",
                fontSize: "9px",
                lineHeight: 1.4,
              }}
            >
              {WRITING_GRADES.map((g) => (
                <div key={g.grade} style={{ display: "flex" }}>
                  <span style={{ width: "110px", fontWeight: "600" }}>{g.range}</span>
                  <span style={{ fontWeight: "700" }}>: {g.grade}</span>
                </div>
              ))}
            </td>
            <td
              style={{
                ...tdBackStyle,
                textAlign: "left",
                padding: "4px 12px",
                fontSize: "9px",
                lineHeight: 1.4,
              }}
            >
              {PRACTICAL_GRADES.map((g) => (
                <div key={g.grade} style={{ display: "flex" }}>
                  <span style={{ width: "110px", fontWeight: "600" }}>{g.range}</span>
                  <span style={{ fontWeight: "700" }}>: {g.grade}</span>
                </div>
              ))}
            </td>
          </tr>
        </tbody>
      </table>

      {/* 3. Quarterly Assessment & Sessional Marks (Quarterly) */}
      <table
        style={{
          width: "100%",
          borderCollapse: "collapse",
          tableLayout: "fixed",
          borderLeft: `1.5px solid ${BORDER}`,
          borderRight: `1.5px solid ${BORDER}`,
          borderBottom: `1.5px solid ${BORDER}`,
        }}
      >
        <colgroup>
          <col style={{ width: "9.5%" }} />
          <col style={{ width: "15%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "5.5%" }} />
          <col style={{ width: "5%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "6.5%" }} />
          <col style={{ width: "7%" }} />
          <col style={{ width: "6.5%" }} />
        </colgroup>
        <thead>
          <tr>
            <th colSpan={5} style={{ ...thBackStyle, fontSize: "9.5px", padding: "3.5px 4px" }}>
              QUARTERLY ASSESSMENT
            </th>
            <th colSpan={9} style={{ ...thBackStyle, fontSize: "9.5px", padding: "3.5px 4px" }}>
              SESSIONAL MARKS (QUARTERLY)
            </th>
          </tr>
          <tr>
            <th rowSpan={2} style={{ ...thBackStyle, fontSize: "7px" }}>
              NO.<br />OF<br />QRTS.
            </th>
            <th rowSpan={2} style={thBackStyle}>
              QUARTERLY<br />ATTENDANCE
            </th>
            <th rowSpan={2} style={{ ...thBackStyle, fontSize: "7px" }}>
              LOSS OF<br />TRAINEE<br />IF ANY
            </th>
            <th rowSpan={2} style={{ ...thBackStyle, fontSize: "6.8px" }}>
              EXTRA<br />HRS. SUGG.<br />TO MAKE UP
            </th>
            <th rowSpan={2} style={{ ...thBackStyle, fontSize: "7px" }}>
              PROGRESS<br />OF LOSS OF<br />TRG.
            </th>
            <th style={thBackStyle}>PRT.</th>
            <th style={thBackStyle}>TT</th>
            <th style={thBackStyle}>W.<br />CAL/<br />SCI</th>
            <th style={thBackStyle}>ENGG<br />DRG.</th>
            <th style={thBackStyle}>TOTAL</th>
            <th rowSpan={2} style={thBackStyle}>INST.<br />SIGN.</th>
            <th rowSpan={2} style={thBackStyle}>G. I.<br />SIGN.</th>
            <th rowSpan={2} style={thBackStyle}>PRIN/<br />V.P.<br />SIGN.</th>
            <th rowSpan={2} style={thBackStyle}>REMARK</th>
          </tr>
          <tr>
            <th style={thBackStyle}>100</th>
            <th style={thBackStyle}>20</th>
            <th style={thBackStyle}>10</th>
            <th style={thBackStyle}>20</th>
            <th style={thBackStyle}>150</th>
          </tr>
        </thead>
        <tbody>
          {quarterlyRows.map((q) => (
            <React.Fragment key={q.quarter}>
              <tr style={{ height: "22px" }}>
                <td rowSpan={3} style={{ ...tdBackStyle, fontWeight: "800", padding: "2px" }}>
                  <div>{q.quarter}</div>
                  {q.quarterPeriod && (
                    <div
                      style={{
                        fontSize: "6.3px",
                        lineHeight: 1.15,
                        fontWeight: "600",
                        color: DATA_INK,
                        marginTop: "2px",
                      }}
                    >
                      {q.quarterPeriod}
                    </div>
                  )}
                </td>
                <td
                  style={{
                    ...tdBackStyle,
                    textAlign: "left",
                    paddingLeft: "4px",
                    fontSize: "7.8px",
                    fontWeight: "600",
                  }}
                >
                  POSSIBLE DAYS :-{" "}
                  <span style={{ fontWeight: "700", color: DATA_INK }}>
                    {q.possibleDays ?? ""}
                  </span>
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.lossOfTrainee || ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.extraHours || ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.progressLoss || ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.prt ?? ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.tt ?? ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.wcal ?? ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, color: DATA_INK, fontWeight: "600" }}>
                  {q.engDrg ?? ""}
                </td>
                <td rowSpan={3} style={{ ...tdBackStyle, fontWeight: "700", color: DATA_INK }}>
                  {q.total ?? ""}
                </td>
                <td rowSpan={3} style={tdBackStyle}></td>
                <td rowSpan={3} style={tdBackStyle}></td>
                <td rowSpan={3} style={tdBackStyle}></td>
                <td rowSpan={3} style={{ ...tdBackStyle, fontSize: "7.5px", color: DATA_INK }}>
                  {q.remark || ""}
                </td>
              </tr>
              <tr style={{ height: "22px" }}>
                <td
                  style={{
                    ...tdBackStyle,
                    textAlign: "left",
                    paddingLeft: "4px",
                    fontSize: "7.8px",
                    fontWeight: "600",
                  }}
                >
                  WORKING DAYS :-{" "}
                  <span style={{ fontWeight: "700", color: DATA_INK }}>
                    {q.presentDays ?? ""}
                  </span>
                </td>
              </tr>
              <tr style={{ height: "22px" }}>
                <td
                  style={{
                    ...tdBackStyle,
                    textAlign: "left",
                    paddingLeft: "4px",
                    fontSize: "7.8px",
                    fontWeight: "600",
                  }}
                >
                  PERCENTAGE % :-{" "}
                  <span style={{ fontWeight: "700", color: DATA_INK }}>
                    {q.percentage || ""}
                  </span>
                </td>
              </tr>
            </React.Fragment>
          ))}
        </tbody>
      </table>

      {/* 4. General Remarks Footer */}
      <div
        style={{
          borderLeft: `1.5px solid ${BORDER}`,
          borderRight: `1.5px solid ${BORDER}`,
          borderBottom: `1.5px solid ${BORDER}`,
          padding: "6px 8px",
          fontSize: "8.5px",
          lineHeight: 1.35,
        }}
      >
        <div style={{ fontWeight: "700", marginBottom: "2px" }}>
          General Remarks if any :
        </div>
        <div>
          01. Minimum marks for passing theory 40%. Employability skill are 35% &amp;
          for practical 60% i.e. in trade theory &amp; employability skill must take 25%
          out of marks.
        </div>
        <div>
          02. For syllabus and any other resources visit on ncvt mis portal follow this
          link.
        </div>
        <div
          style={{
            marginTop: "4px",
            display: "flex",
            gap: "22px",
            fontWeight: "700",
            fontSize: "9px",
          }}
        >
          <span>https://ncvtmis.gov.in</span>
          <span>www.dget.nic.in</span>
          <span>www.dvet.gov.in</span>
        </div>
      </div>
    </div>
  );
});

export default ProgressCardBackPage;
