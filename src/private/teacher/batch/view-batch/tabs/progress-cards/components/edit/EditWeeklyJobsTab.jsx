/* eslint-disable react/prop-types */
import { memo } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";

const EditWeeklyJobsTab = memo(function EditWeeklyJobsTab({
  weeklyForm,
  weeklyCustomized,
  onSyncFromDiary,
  onAddRow,
  onChangeRow,
  onRemoveRow,
}) {
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap justify-between items-center gap-2">
        <span className="text-xs text-gray-500">
          Showing {weeklyForm.length} rows (
          {weeklyCustomized ? "custom edits" : "auto-synced from Daily Diary"}).
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onSyncFromDiary}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md border border-blue-600 text-blue-600 hover:bg-blue-50 dark:border-blue-400 dark:text-blue-400 dark:hover:bg-blue-950/30"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Sync from Daily Diary
          </button>
          <button
            type="button"
            onClick={onAddRow}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-md bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Row
          </button>
        </div>
      </div>

      <div className="overflow-x-auto max-h-[420px] border rounded-lg dark:border-gray-700">
        <table className="w-full text-xs border-collapse">
          <thead className="bg-gray-100 dark:bg-gray-800 sticky top-0">
            <tr>
              <th className="p-2 border dark:border-gray-700 w-24">Month/Year</th>
              <th className="p-2 border dark:border-gray-700 w-20">Week</th>
              <th className="p-2 border dark:border-gray-700">Job No. &amp; Exercise Done</th>
              <th className="p-2 border dark:border-gray-700 w-16">Grade</th>
              <th className="p-2 border dark:border-gray-700 w-28">Remark</th>
              <th className="p-2 border dark:border-gray-700 w-10"></th>
            </tr>
          </thead>
          <tbody>
            {weeklyForm.map((row, idx) => (
              <tr key={idx} className="border-b dark:border-gray-800">
                <td className="p-1 border dark:border-gray-700">
                  <input
                    type="text"
                    value={row.monthYear}
                    onChange={(e) => onChangeRow(idx, "monthYear", e.target.value)}
                    placeholder="NOV 2026"
                    className="w-full px-1.5 py-1 bg-transparent border rounded dark:border-gray-700"
                  />
                </td>
                <td className="p-1 border dark:border-gray-700">
                  <input
                    type="text"
                    value={row.weekNo}
                    onChange={(e) => onChangeRow(idx, "weekNo", e.target.value)}
                    placeholder="Week 1"
                    className="w-full px-1.5 py-1 bg-transparent border rounded dark:border-gray-700 text-center"
                  />
                </td>
                <td className="p-1 border dark:border-gray-700">
                  <input
                    type="text"
                    value={row.jobExercise}
                    onChange={(e) => onChangeRow(idx, "jobExercise", e.target.value)}
                    placeholder="Practical job details..."
                    className="w-full px-1.5 py-1 bg-transparent border rounded dark:border-gray-700"
                  />
                </td>
                <td className="p-1 border dark:border-gray-700">
                  <input
                    type="text"
                    value={row.grade}
                    onChange={(e) => onChangeRow(idx, "grade", e.target.value)}
                    placeholder="A"
                    className="w-full px-1.5 py-1 bg-transparent border rounded dark:border-gray-700 text-center"
                  />
                </td>
                <td className="p-1 border dark:border-gray-700">
                  <input
                    type="text"
                    value={row.remark}
                    onChange={(e) => onChangeRow(idx, "remark", e.target.value)}
                    className="w-full px-1.5 py-1 bg-transparent border rounded dark:border-gray-700"
                  />
                </td>
                <td className="p-1 border dark:border-gray-700 text-center">
                  <button
                    type="button"
                    onClick={() => onRemoveRow(idx)}
                    className="text-red-500 hover:text-red-700 p-1"
                    title="Remove row"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
});

export default EditWeeklyJobsTab;
