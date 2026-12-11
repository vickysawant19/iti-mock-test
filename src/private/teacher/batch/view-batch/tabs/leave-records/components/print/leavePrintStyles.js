export const ACCENT = "#1a3a5c";
export const ACCENT_LIGHT = "#e8f0f7";
export const HEADER_BG = "#1a3a5c";
export const HEADER_TEXT = "#ffffff";
export const BORDER_OUTER = "#1a3a5c";
export const BORDER_INNER = "#b0c4d8";
export const SECTION_LINE = "#3b82f6";

export const thStyle = {
  background: HEADER_BG,
  color: HEADER_TEXT,
  fontWeight: "700",
  padding: "4px 5px",
  textAlign: "center",
  fontSize: "10.5px",
  letterSpacing: "0.02em",
  border: `1px solid ${BORDER_OUTER}`,
  verticalAlign: "middle",
};

export const tdStyle = {
  padding: "3px 5px",
  textAlign: "center",
  fontSize: "10.5px",
  border: `1px solid ${BORDER_INNER}`,
  verticalAlign: "middle",
  color: "#1e293b",
};

export const tdLabelStyle = {
  ...tdStyle,
  textAlign: "left",
  paddingLeft: "8px",
  fontWeight: "600",
  color: ACCENT,
  background: ACCENT_LIGHT,
  fontSize: "10px",
  letterSpacing: "0.02em",
};

export const pageShellStyle = {
  width: "100%",
  height: "100%",
  background: "#ffffff",
  color: "#1e293b",
  boxSizing: "border-box",
  padding: "16px 20px",
  fontFamily: "'Segoe UI', 'Helvetica Neue', Arial, sans-serif",
};

export const outerFrameStyle = {
  height: "100%",
  border: `2px solid ${BORDER_OUTER}`,
  borderTop: `5px solid ${ACCENT}`,
  borderRadius: "4px",
  display: "flex",
  flexDirection: "column",
  padding: "12px 16px",
  boxSizing: "border-box",
  background: "#ffffff",
  overflow: "hidden",
};

export function calculateLeavePercentage(attendanceData) {
  if (!attendanceData || !attendanceData.possibleDays) return "-";
  const pct = (attendanceData.presentDays / attendanceData.possibleDays) * 100;
  return isNaN(pct) ? "-" : `${Math.min(100, Math.round(pct))}%`;
}
