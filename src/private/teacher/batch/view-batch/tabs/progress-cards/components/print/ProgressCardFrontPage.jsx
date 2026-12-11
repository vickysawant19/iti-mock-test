/* eslint-disable react/prop-types */
import { memo } from "react";
import devtLogo from "@/assets/dvet-logo.webp";
import { formatShortSlashDate } from "../../progressCardHelpers";
import {
  BORDER,
  DATA_INK,
  LINE_COLOR,
  cellBase,
} from "./progressCardPrintStyles";
import {
  SkillIndiaBadge,
  WeeklyPracticalTable,
} from "./ProgressCardShared";

const ProgressCardFrontPage = memo(function ProgressCardFrontPage({
  data,
  page,
  meta,
  photoUrl,
  weeklyRows,
  pageBg,
}) {
  const admissionDateText = formatShortSlashDate(data.enrolledAt);
  const dobDateText = formatShortSlashDate(data.DOB);

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        backgroundColor: pageBg,
        color: "#111827",
        boxSizing: "border-box",
        padding: "9mm 11mm",
        fontFamily: "Arial, Helvetica, sans-serif",
        display: "flex",
        flexDirection: "column",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
      {/* Official Top Header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "8px",
          marginBottom: "4px",
        }}
      >
        <SkillIndiaBadge />

        <div style={{ flex: 1, textAlign: "center", lineHeight: 1.24 }}>
          <div style={{ fontSize: "9.5px", fontWeight: "700" }}>
            GOVERNMENT OF MAHARASHTRA
          </div>
          <div style={{ fontSize: "9px", fontWeight: "700" }}>
            DIRECTORATE OF VOCATIONAL EDUCATION &amp; TRAINING, MUMBAI, 400001
          </div>
          <div
            style={{
              fontSize: "12.5px",
              fontWeight: "800",
              textTransform: "uppercase",
              marginTop: "1px",
            }}
          >
            INDUSTRIAL TRAINING INSTITUTE
            {data.collageName ? `, ${data.collageName}` : ""}
          </div>
          <div style={{ fontSize: "9.5px", fontWeight: "700" }}>
            CRAFTSMEN TRAINING SCHEME
          </div>
          <div
            style={{
              fontSize: "13px",
              fontWeight: "900",
              letterSpacing: "0.02em",
              marginTop: "1px",
            }}
          >
            PROGRESS CARD (NSQF LEVEL{" "}
            <span
              style={{
                display: "inline-block",
                minWidth: "48px",
                borderBottom: `1px dotted ${LINE_COLOR}`,
                color: DATA_INK,
              }}
            >
              {meta.nsqfLevel || ""}
            </span>
            )
          </div>
        </div>

        <img
          src={devtLogo}
          alt="DVET Seal"
          style={{ width: "56px", height: "56px", objectFit: "contain", flexShrink: 0 }}
        />
      </div>

      {/* Main Outer Frame (Metadata + Weekly Practical Table) */}
      <div
        style={{
          flex: 1,
          border: `1.5px solid ${BORDER}`,
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            textAlign: "center",
            fontSize: "10px",
            fontWeight: "800",
            padding: "3px 6px",
            borderBottom: `1px solid ${BORDER}`,
            letterSpacing: "0.04em",
          }}
        >
          APPENDIX A / ANNEXURE - II
        </div>

        {/* Trainee Details Grid */}
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            tableLayout: "fixed",
          }}
        >
          <colgroup>
            <col style={{ width: "39%" }} />
            <col style={{ width: "39%" }} />
            <col style={{ width: "22%" }} />
          </colgroup>
          <tbody>
            <tr>
              <td colSpan={3} style={cellBase}>
                <strong>NAME OF THE SECTOR :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.sectorName || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td style={cellBase}>
                <strong>TRADE :-</strong>{" "}
                <span style={{ textTransform: "uppercase", color: DATA_INK, fontWeight: "600" }}>
                  {data.tradeName || ""}
                </span>
              </td>
              <td colSpan={2} style={cellBase}>
                <strong>TRADE CODE :-</strong>{" "}
                <span style={{ textTransform: "uppercase", color: DATA_INK, fontWeight: "600" }}>
                  {data.tradeCode || meta.tradeCode || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td style={cellBase}>
                <strong>SEMESTER :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.semester || page.sessionName || ""}
                </span>
              </td>
              <td colSpan={2} style={cellBase}>
                <strong>DURATION :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.duration || data.tradeDurationLabel || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td colSpan={3} style={cellBase}>
                <strong>NAME OF THE TRAINEE :-</strong>{" "}
                <span style={{ textTransform: "uppercase", fontWeight: "700", color: DATA_INK }}>
                  {data.userName || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td colSpan={3} style={cellBase}>
                <strong>MOTHER&apos;S NAME :-</strong>{" "}
                <span style={{ textTransform: "uppercase", color: DATA_INK, fontWeight: "600" }}>
                  {meta.motherName || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td style={cellBase}>
                <strong>DATE OF ADMISSION :-</strong>{" "}
                <span
                  style={{
                    color: data.enrolledAt ? DATA_INK : "#111827",
                    fontWeight: data.enrolledAt ? "600" : "400",
                  }}
                >
                  {admissionDateText}
                </span>
              </td>
              <td colSpan={2} style={cellBase}>
                <strong>REGISTRATION NO. :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {data.registerId && data.registerId !== "NA" ? data.registerId : ""}
                </span>
              </td>
            </tr>
            <tr>
              <td style={cellBase}>
                <strong>RELIGION :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.religion || ""}
                </span>
              </td>
              <td style={cellBase}>
                <strong>CATEGORY :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.category || ""}
                </span>
              </td>
              <td
                rowSpan={4}
                style={{
                  ...cellBase,
                  textAlign: "center",
                  padding: "4px",
                  verticalAlign: "middle",
                }}
              >
                {photoUrl ? (
                  <img
                    src={photoUrl}
                    alt={data.userName || "Trainee"}
                    style={{
                      width: "62px",
                      height: "74px",
                      objectFit: "cover",
                      margin: "0 auto",
                      border: `1px solid ${BORDER}`,
                    }}
                  />
                ) : (
                  <span style={{ fontWeight: "700", fontSize: "9.5px" }}>PHOTO</span>
                )}
              </td>
            </tr>
            <tr>
              <td colSpan={2} style={cellBase}>
                <strong>EDUCATIONAL QUALIFICATION :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.qualification || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td style={cellBase}>
                <strong>DATE OF BIRTH :-</strong>{" "}
                <span
                  style={{
                    color: data.DOB ? DATA_INK : "#111827",
                    fontWeight: data.DOB ? "600" : "400",
                  }}
                >
                  {dobDateText}
                </span>
              </td>
              <td style={cellBase}>
                <strong>ROLL NO. :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {data.studentId && data.studentId !== "NA" ? data.studentId : ""}
                </span>
              </td>
            </tr>
            <tr>
              <td colSpan={2} style={{ ...cellBase, minHeight: "24px" }}>
                <strong>ADDRESS :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {data.address || ""}
                </span>
              </td>
            </tr>
            <tr>
              <td style={cellBase}>
                <strong>MOBILE NO. :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {data.phone ? String(data.phone) : ""}
                </span>
              </td>
              <td colSpan={2} style={cellBase}>
                <strong>AADHAR NO. :-</strong>{" "}
                <span style={{ color: DATA_INK, fontWeight: "600" }}>
                  {meta.aadharNo || ""}
                </span>
              </td>
            </tr>
          </tbody>
        </table>

        <WeeklyPracticalTable rows={weeklyRows} keyPrefix="wk" />
      </div>
    </div>
  );
});

export default ProgressCardFrontPage;
