/* eslint-disable react/prop-types */
import { tdBackStyle, thBackStyle, DATA_INK } from "./progressCardPrintStyles";

export const SkillIndiaBadge = () => (
  <svg
    viewBox="0 0 110 74"
    style={{ width: "68px", height: "46px", flexShrink: 0 }}
    aria-label="Skill India"
  >
    <path
      d="M28 16 C36 6, 52 7, 57 18 C50 18, 45 24, 46 31 C36 30, 29 24, 28 16 Z"
      fill="#111827"
    />
    <circle cx="52" cy="11" r="4.5" fill="#111827" />
    <path
      d="M57 22 C67 14, 79 20, 76 31 C68 29, 62 31, 57 35 Z"
      fill="#374151"
    />
    <text
      x="55"
      y="50"
      textAnchor="middle"
      fontSize="13.5"
      fontWeight="800"
      fontFamily="Arial, sans-serif"
      fill="#111827"
    >
      Skill India
    </text>
    <text
      x="55"
      y="62"
      textAnchor="middle"
      fontSize="6.6"
      fontWeight="700"
      fontFamily="Arial, sans-serif"
      fill="#1f2937"
    >
      कौशल भारत - कुशल भारत
    </text>
  </svg>
);

export const WeeklyPracticalTable = ({ rows = [], keyPrefix = "wk" }) => (
  <table
    style={{
      width: "100%",
      borderCollapse: "collapse",
      tableLayout: "fixed",
      flex: 1,
    }}
  >
    <colgroup>
      <col style={{ width: "12%" }} />
      <col style={{ width: "9%" }} />
      <col style={{ width: "40%" }} />
      <col style={{ width: "8%" }} />
      <col style={{ width: "10%" }} />
      <col style={{ width: "10%" }} />
      <col style={{ width: "11%" }} />
    </colgroup>
    <thead>
      <tr>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          MONTH/<br />YEAR
        </th>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          WEEK<br />NO.
        </th>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          JOB NO. &amp;<br />EXERCISE DONE DURING<br />THE WEEK
        </th>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          GRADE
        </th>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          INST.<br />SIGN.
        </th>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          G. I.<br />SIGN.
        </th>
        <th style={{ ...thBackStyle, fontSize: "8.5px", padding: "4px 3px" }}>
          REMARK
        </th>
      </tr>
    </thead>
    <tbody>
      {rows.map((row, idx) => (
        <tr key={`${keyPrefix}-${idx}`} style={{ height: "23px" }}>
          <td style={{ ...tdBackStyle, fontSize: "8px", color: DATA_INK, fontWeight: "600" }}>
            {row.monthYear || ""}
          </td>
          <td
            style={{
              ...tdBackStyle,
              fontSize: "8px",
              color: DATA_INK,
              fontWeight: "600",
              whiteSpace: "nowrap",
            }}
          >
            {row.weekNo || ""}
          </td>
          <td
            style={{
              ...tdBackStyle,
              textAlign: "left",
              padding: "2px 4px",
              fontSize: "7.8px",
              lineHeight: 1.15,
              color: DATA_INK,
              fontWeight: "500",
              wordBreak: "break-word",
            }}
            title={row.jobExercise || ""}
          >
            {row.jobExercise || ""}
          </td>
          <td
            style={{
              ...tdBackStyle,
              fontSize: "8.5px",
              fontWeight: "700",
              color: DATA_INK,
            }}
          >
            {row.grade || ""}
          </td>
          <td style={tdBackStyle}></td>
          <td style={tdBackStyle}></td>
          <td
            style={{
              ...tdBackStyle,
              fontSize: "7.8px",
              textAlign: "left",
              paddingLeft: "4px",
              color: DATA_INK,
            }}
          >
            {row.remark || ""}
          </td>
        </tr>
      ))}
    </tbody>
  </table>
);
