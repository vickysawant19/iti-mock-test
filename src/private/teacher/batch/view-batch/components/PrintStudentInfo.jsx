/* eslint-disable react/prop-types */
import { format } from "date-fns";

const formatDate = (dateString) => {
  try {
    return format(new Date(dateString), "dd/MM/yyyy");
  } catch {
    return "-";
  }
};

const fieldStyle = {
  display: "flex",
  flexDirection: "row",
  alignItems: "baseline",
  marginBottom: "4px",
  gap: "4px",
};

const labelStyle = {
  fontWeight: "bold",
  marginRight: "4px",
  whiteSpace: "nowrap",
  fontSize: "12px",
  color: "#333",
  flexShrink: 0,
};

const valueStyle = {
  borderBottom: "1px solid #999",
  flex: 1,
  paddingBottom: "1px",
  fontSize: "12px",
  minWidth: "80px",
  color: "#000",
  textTransform: "uppercase",
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

/**
 * PrintStudentInfo (HTML version)
 * Replaces the old @react-pdf/renderer PdfStudentInfo.
 * Shows a 2-column grid of student details plus a dedicated full-width address row
 * so long addresses never push downstream tables off the page.
 */
const PrintStudentInfo = ({ data, yearRange, sessionName }) => {
  const displayYear = yearRange || sessionName || "-";

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "2px",
        marginBottom: "8px",
        paddingBottom: "6px",
        borderBottom: "1px solid #ccc",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          gap: "20px",
        }}
      >
        {/* Left column */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={fieldStyle}>
            <span style={labelStyle}>Name of Trainee:</span>
            <span style={valueStyle} title={data?.userName || ""}>
              {data?.userName || "-"}
            </span>
          </div>
          <div style={fieldStyle}>
            <span style={labelStyle}>Date of Birth:</span>
            <span style={valueStyle}>
              {data?.DOB ? formatDate(data.DOB) : "-"}
            </span>
          </div>
          <div style={fieldStyle}>
            <span style={labelStyle}>Trade:</span>
            <span style={valueStyle} title={data?.tradeName || ""}>
              {data?.tradeName || "-"}
            </span>
          </div>
        </div>

        {/* Right column */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={fieldStyle}>
            <span style={labelStyle}>Trainee Code:</span>
            <span style={valueStyle}>{data?.registerId || "-"}</span>
          </div>
          <div style={fieldStyle}>
            <span style={labelStyle}>Session / Term:</span>
            <span style={valueStyle}>{displayYear}</span>
          </div>
          <div style={fieldStyle}>
            <span style={labelStyle}>Roll No.:</span>
            <span style={valueStyle}>
              {data?.studentId && data.studentId !== "NA" ? data.studentId : "-"}
            </span>
          </div>
        </div>
      </div>

      {/* Dedicated Full-Width Address Row */}
      <div
        style={{
          display: "flex",
          flexDirection: "row",
          alignItems: "flex-start",
          gap: "6px",
          marginTop: "1px",
        }}
      >
        <span style={{ ...labelStyle, paddingTop: "1px" }}>Permanent Address:</span>
        <span
          style={{
            borderBottom: "1px solid #999",
            flex: 1,
            paddingBottom: "2px",
            fontSize: "11px",
            lineHeight: 1.25,
            color: "#000",
            textTransform: "uppercase",
            wordBreak: "break-word",
            display: "-webkit-box",
            WebkitLineClamp: 2,
            WebkitBoxOrient: "vertical",
            overflow: "hidden",
          }}
          title={data?.address || ""}
        >
          {data?.address || "-"}
        </span>
      </div>
    </div>
  );
};

export default PrintStudentInfo;
