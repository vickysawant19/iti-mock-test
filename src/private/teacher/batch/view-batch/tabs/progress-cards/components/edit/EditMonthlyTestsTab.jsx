/* eslint-disable react/prop-types */
import { memo } from "react";

const SCORE_COLS = [
  { key: "pr", max: 300 },
  { key: "tt", max: 100 },
  { key: "es", max: 50 },
  { key: "wcal", max: 50 },
  { key: "engDrg", max: 50 },
];

const EditMonthlyTestsTab = memo(function EditMonthlyTestsTab({ monthlyForm, onChangeRow }) {
  return (
    <div className="overflow-x-auto border rounded-lg dark:border-gray-700">
      <table className="w-full text-xs border-collapse">
        <thead className="bg-gray-100 dark:bg-gray-800">
          <tr>
            <th className="p-2 border dark:border-gray-700 w-10">Sr</th>
            <th className="p-2 border dark:border-gray-700 text-left">Month</th>
            <th className="p-2 border dark:border-gray-700">PR (300)</th>
            <th className="p-2 border dark:border-gray-700">TT (100)</th>
            <th className="p-2 border dark:border-gray-700">ES (50)</th>
            <th className="p-2 border dark:border-gray-700">W/Cal (50)</th>
            <th className="p-2 border dark:border-gray-700">Eng.Drg (50)</th>
            <th className="p-2 border dark:border-gray-700">Total (550)</th>
            <th className="p-2 border dark:border-gray-700">Remark</th>
          </tr>
        </thead>
        <tbody>
          {monthlyForm.map((row, idx) => (
            <tr key={row.srNo} className="border-b dark:border-gray-800">
              <td className="p-2 border dark:border-gray-700 text-center font-semibold">
                {row.srNo}
              </td>
              <td className="p-2 border dark:border-gray-700 font-semibold">
                {row.monthLabel}
              </td>
              {SCORE_COLS.map((col) => (
                <td key={col.key} className="p-1 border dark:border-gray-700">
                  <input
                    type="number"
                    min="0"
                    max={col.max}
                    value={row[col.key]}
                    onChange={(e) => onChangeRow(idx, col.key, e.target.value)}
                    className="w-16 px-1.5 py-1 bg-transparent border rounded dark:border-gray-700 text-center"
                  />
                </td>
              ))}
              <td className="p-2 border dark:border-gray-700 text-center font-bold">
                {row.total || "-"}
              </td>
              <td className="p-1 border dark:border-gray-700">
                <input
                  type="text"
                  value={row.remark}
                  onChange={(e) => onChangeRow(idx, "remark", e.target.value)}
                  className="w-28 px-1.5 py-1 bg-transparent border rounded dark:border-gray-700"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

export default EditMonthlyTestsTab;
