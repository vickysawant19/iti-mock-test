/* eslint-disable react/prop-types */
import { memo } from "react";
import { ImagePlus, Printer, Settings2, X } from "lucide-react";
import SearchableSelectDropdown from "../../../components/SearchableSelectDropdown";

const YEAR_OPTIONS = [
  { id: "FIRST", label: "FIRST" },
  { id: "SECOND", label: "SECOND" },
];

const JobEvaluationSidebar = memo(function JobEvaluationSidebar({
  selectedYear,
  onSelectYear,
  modules,
  selectedModule,
  onSelectModule,
  canManageAndPrint,
  onOpenManageScores,
  onPrint,
  studentCount,
  tempImages,
  onUploadImages,
  onRemoveImage,
}) {
  const selectedYearObj = YEAR_OPTIONS.find((y) => y.id === selectedYear) || YEAR_OPTIONS[0];

  return (
    <div className="w-full lg:w-80 shrink-0 flex flex-col gap-5 lg:sticky lg:top-6">
      {/* Info Box */}
      <div className="bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-md shadow-xs dark:bg-gray-800 dark:border-gray-700 dark:text-blue-300">
        <ul className="list-disc ml-5 space-y-1.5 text-xs dark:text-gray-300">
          <li>Add students attendance to ensure accurate evaluations.</li>
          <li>
            Include daily diary entries with Practical Number to support a correct job evaluation report.
          </li>
        </ul>
      </div>

      {/* Dropdowns */}
      <div className="grid grid-cols-1 gap-4">
        <SearchableSelectDropdown
          label="Select Year:"
          items={YEAR_OPTIONS}
          selectedItem={selectedYearObj}
          getKey={(y) => y.id}
          getLabel={(y) => y.label}
          placeholder="Select Year"
          searchThreshold={99}
          onSelect={(y) => onSelectYear(y.id)}
        />

        <SearchableSelectDropdown
          label="Select Job:"
          items={modules || []}
          selectedItem={selectedModule}
          getKey={(m) => m.$id || m.moduleId}
          getLabel={(m) => `${m.moduleId?.slice(1) || ""}. ${m.moduleName || ""}`}
          getSearchText={(m) => `${m.moduleId || ""} ${m.moduleName || ""} ${m.loNumber || ""}`}
          placeholder="Select Module"
          searchPlaceholder="Search practical job..."
          searchThreshold={6}
          onSelect={onSelectModule}
        />
      </div>

      {/* Actions */}
      {canManageAndPrint && (
        <div className="flex flex-col gap-3 w-full">
          <button
            type="button"
            onClick={onOpenManageScores}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 transition-colors dark:bg-indigo-700 dark:hover:bg-indigo-800 shadow-xs"
          >
            <Settings2 className="h-5 w-5" />
            Manage Scores
          </button>
          <button
            type="button"
            onClick={onPrint}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors dark:bg-blue-700 dark:hover:bg-blue-800 shadow-xs"
          >
            <Printer className="h-5 w-5" />
            Print / Save PDF
          </button>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Showing {studentCount} student{studentCount !== 1 ? "s" : ""} — pagination auto-applied ({Math.min(studentCount || 1, 24)} per page).
          </p>
        </div>
      )}

      {/* Attach Report Images */}
      <div className="border border-gray-300 dark:border-gray-700 rounded-md p-4 bg-white dark:bg-gray-800">
        <h2 className="text-gray-700 dark:text-white font-semibold mb-3 flex items-center gap-2 text-xs uppercase tracking-wider">
          <ImagePlus className="w-4 h-4" />
          Attach Report Images
        </h2>
        <label className="block w-full cursor-pointer text-center px-4 py-3 border-2 border-dashed border-gray-300 dark:border-gray-600 rounded-md hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors">
          <span className="text-xs text-gray-500 dark:text-gray-400">
            Click to add local images
          </span>
          <input
            type="file"
            className="hidden"
            multiple
            accept="image/*"
            onChange={onUploadImages}
          />
        </label>

        {tempImages.length > 0 && (
          <div className="mt-3 grid grid-cols-2 gap-2">
            {tempImages.map((imgUrl, idx) => (
              <div
                key={idx}
                className="relative group rounded border border-gray-200 dark:border-gray-600 overflow-hidden aspect-video bg-gray-100 dark:bg-gray-700"
              >
                <img
                  src={imgUrl}
                  alt={`Preview ${idx + 1}`}
                  className="w-full h-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => onRemoveImage(idx)}
                  className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-600"
                  title="Remove Image"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

export default JobEvaluationSidebar;
