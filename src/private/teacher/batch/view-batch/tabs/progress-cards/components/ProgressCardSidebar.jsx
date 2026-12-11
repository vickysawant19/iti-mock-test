/* eslint-disable react/prop-types */
import { memo } from "react";
import { Edit2, Printer } from "lucide-react";
import SearchableSelectDropdown from "../../../components/SearchableSelectDropdown";

const ProgressCardSidebar = memo(function ProgressCardSidebar({
  studentProfiles,
  selectedStudent,
  onSelectStudent,
  hasProgressData,
  editMode,
  onToggleEditMode,
  pinkForm,
  onTogglePinkForm,
  onPrint,
}) {
  return (
    <div className="w-full lg:w-80 shrink-0 flex flex-col gap-5">
      <SearchableSelectDropdown
        label="Select Student"
        items={studentProfiles}
        selectedItem={selectedStudent}
        getKey={(s) => s.userId}
        getLabel={(s) => s.userName}
        getSearchText={(s) => `${s.userName || ""} ${s.studentId || ""}`}
        getBadge={(s) => (s.studentId && s.studentId !== "NA" ? `#${s.studentId}` : null)}
        placeholder="Select student"
        searchPlaceholder="Search trainee..."
        onSelect={onSelectStudent}
      />

      {hasProgressData && !editMode && (
        <label className="flex items-center gap-2.5 p-3 rounded-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-300 cursor-pointer">
          <input
            type="checkbox"
            checked={pinkForm}
            onChange={(e) => onTogglePinkForm(e.target.checked)}
            className="w-4 h-4 accent-pink-600 rounded"
          />
          <span>Classic DVET Pink Form Style</span>
        </label>
      )}

      <div className="flex flex-col gap-3 w-full">
        {hasProgressData && (
          <button
            type="button"
            onClick={onToggleEditMode}
            className="w-full bg-white border border-blue-600 text-blue-600 p-2 rounded-md flex items-center justify-center gap-2 hover:bg-blue-50 transition-colors dark:bg-gray-800 dark:border-blue-500 dark:text-blue-400 dark:hover:bg-gray-700"
          >
            <Edit2 className="h-4 w-4" />
            {editMode ? "Close Edit" : "Edit Progress Data"}
          </button>
        )}

        {hasProgressData && !editMode && (
          <button
            type="button"
            onClick={onPrint}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors dark:bg-blue-700 dark:hover:bg-blue-800"
          >
            <Printer className="h-5 w-5" />
            Print / Save PDF
          </button>
        )}
      </div>
    </div>
  );
});

export default ProgressCardSidebar;
