/* eslint-disable react/prop-types */
import { memo } from "react";
import { BORDER, DATA_INK } from "./progressCardPrintStyles";
import { WeeklyPracticalTable } from "./ProgressCardShared";

const ProgressCardExtensionPage = memo(function ProgressCardExtensionPage({
  data,
  page,
  meta,
  rows,
  chunkIndex,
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
        padding: "9mm 11mm",
        fontFamily: "Arial, Helvetica, sans-serif",
        display: "flex",
        flexDirection: "column",
        WebkitPrintColorAdjust: "exact",
        printColorAdjust: "exact",
      }}
    >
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
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: "9px",
            fontWeight: "700",
            padding: "4px 6px",
            borderBottom: `1px solid ${BORDER}`,
          }}
        >
          <span>
            APPENDIX A / ANNEXURE - II (CONTD.) —{" "}
            <span style={{ color: DATA_INK, textTransform: "uppercase" }}>
              {data.userName || ""}
            </span>
          </span>
          <span>
            ROLL NO.:{" "}
            <span style={{ color: DATA_INK }}>
              {data.studentId && data.studentId !== "NA" ? data.studentId : "-"}
            </span>{" "}
            | TRADE:{" "}
            <span style={{ color: DATA_INK, textTransform: "uppercase" }}>
              {data.tradeName || "-"}
            </span>{" "}
            |{" "}
            <span style={{ color: DATA_INK }}>
              {meta.semester || page.sessionName || ""}
            </span>
          </span>
        </div>

        <WeeklyPracticalTable rows={rows} keyPrefix={`wk-c${chunkIndex}`} />
      </div>
    </div>
  );
});

export default ProgressCardExtensionPage;
