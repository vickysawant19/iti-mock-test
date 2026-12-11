/* eslint-disable react/prop-types */
import { BORDER_OUTER, SECTION_LINE, ACCENT } from "./leavePrintStyles";

export const SectionTitle = ({ children }) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "8px",
      margin: "8px 0 4px",
      flexShrink: 0,
    }}
  >
    <div
      style={{
        width: "4px",
        height: "16px",
        background: SECTION_LINE,
        borderRadius: "2px",
        flexShrink: 0,
      }}
    />
    <span
      style={{
        fontWeight: "800",
        fontSize: "11px",
        textTransform: "uppercase",
        letterSpacing: "0.12em",
        color: ACCENT,
      }}
    >
      {children}
    </span>
    <div
      style={{
        flex: 1,
        height: "1px",
        background: `linear-gradient(to right, ${SECTION_LINE}55, transparent)`,
      }}
    />
  </div>
);

export const StyledTable = ({ style, children }) => (
  <table
    style={{
      width: "100%",
      borderCollapse: "collapse",
      tableLayout: "fixed",
      border: `2px solid ${BORDER_OUTER}`,
      borderRadius: "4px",
      overflow: "hidden",
      ...style,
    }}
  >
    {children}
  </table>
);

export const CasualLeaveColgroup = () => (
  <colgroup>
    <col style={{ width: "6%" }} />
    <col style={{ width: "13%" }} />
    <col style={{ width: "17%" }} />
    <col style={{ width: "7%" }} />
    <col style={{ width: "7%" }} />
    <col style={{ width: "6%" }} />
    <col style={{ width: "13%" }} />
    <col style={{ width: "17%" }} />
    <col style={{ width: "7%" }} />
    <col style={{ width: "7%" }} />
  </colgroup>
);

export const MedicalLeaveColgroup = () => (
  <colgroup>
    <col style={{ width: "5%" }} />
    <col style={{ width: "11%" }} />
    <col style={{ width: "11%" }} />
    <col style={{ width: "7%" }} />
    <col style={{ width: "30%" }} />
    <col style={{ width: "9%" }} />
    <col style={{ width: "9%" }} />
    <col style={{ width: "9%" }} />
    <col style={{ width: "9%" }} />
  </colgroup>
);
