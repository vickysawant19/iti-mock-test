/* eslint-disable react/prop-types */
import { memo } from "react";

const LOSS_COLS = ["lossOfTrainee", "extraHours", "progressLoss"];
const SESSIONAL_COLS = [
  { key: "prt", max: 100 },
  { key: "tt", max: 20 },
  { key: "wcal", max: 10 },
  { key: "engDrg", max: 20 },
];

const EditQuarterlyTab = memo(function EditQuarterlyTab({ quarterlyForm, onChangeRow }) {
  return (
    <div className="overflow-x-auto border rounded-lg dark:border-gray-700">
      <table className="w-full text-xs border-collapse">
        <thead className="bg-gray-100 dark:bg-gray-800">
          <tr>
            <th className="p-2 border dark:border-gray-700">Qrt</th>
            <th className="p-2 border dark:border-gray-700">Attendance (Auto)</th>
            <th className="p-2 border dark:border-gray-700">Loss of Trainee</th>
            <th className="p-2 border dark:border-gray-700">Extra Hrs</th>
            <th className="p-2 border dark:border-gray-700">Loss Progress</th>
            <th className="p-2 border dark:border-gray-700">PRT (100)</th>
            <th className="p-2 border dark:border-gray-700">TT (20)</th>
            <th className="p-2 border dark:border-gray-700">W.Cal (10)</th>
            <th className="p-2 border dark:border-gray-700">Eng.Drg (20)</th>
            <th className="p-2 border dark:border-gray-700">Total (150)</th>
            <th className="p-2 border dark:border-gray-700">Remark</th>
          </tr>
        </thead>
        <tbody>
          {quarterlyForm.map((q, idx) => (
            <tr key={q.quarter} className="border-b dark:border-gray-800">
              <td className="p-2 border dark:border-gray-700 font-bold text-center">
                <div>{q.quarter}</div>
                {q.quarterPeriod && (
                  <div className="text-[10px] font-normal text-blue-600 dark:text-blue-400">
                    {q.quarterPeriod}
                  </div>
                )}
              </td>
              <td className="p-2 border dark:border-gray-700 text-[11px] text-gray-600 dark:text-gray-300">
                <div>Possible: {q.possibleDays || "-"}</div>
                <div>Working: {q.presentDays || "-"}</div>
                <div>Pct: {q.percentage || "-"}</div>
              </td>
              {LOSS_COLS.map((k) => (
                <td key={k} className="p-1 border dark:border-gray-700">
                  <input
                    type="text"
                    value={q[k]}
                    onChange={(e) => onChangeRow(idx, k, e.target.value)}
                    className="w-20 px-1.5 py-1 bg-transparent border rounded dark:border-gray-700"
                  />
                </td>
              ))}
              {SESSIONAL_COLS.map((col) => (
                <td key={col.key} className="p-1 border dark:border-gray-700">
                  <input
                    type="number"
                    min="0"
                    max={col.max}
                    value={q[col.key]}
                    onChange={(e) => onChangeRow(idx, col.key, e.target.value)}
                    className="w-16 px-1.5 py-1 bg-transparent border rounded dark:border-gray-700 text-center"
                  />
                </td>
              ))}
              <td className="p-2 border dark:border-gray-700 text-center font-bold">
                {q.total || "-"}
              </td>
              <td className="p-1 border dark:border-gray-700">
                <input
                  type="text"
                  value={q.remark}
                  onChange={(e) => onChangeRow(idx, "remark", e.target.value)}
                  className="w-24 px-1.5 py-1 bg-transparent border rounded dark:border-gray-700"
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
});

export default EditQuarterlyTab;
