/* eslint-disable react/prop-types */
import { memo } from "react";
import LoadingState from "./LoadingState";

/**
 * Shared scrollable preview viewport used by Progress Cards, Leave Records, and Job Evaluation.
 */
const PrintPreviewFrame = memo(function PrintPreviewFrame({
  isLoading = false,
  hasContent = false,
  emptyMessage = "Select an item to preview.",
  banner = null,
  children,
}) {
  return (
    <div className="w-full lg:flex-1 min-w-0">
      {banner}
      <div className="h-[75vh] sm:h-[calc(100vh-140px)] overflow-y-auto overflow-x-auto modal-scrollbar border rounded-lg shadow-xs dark:border-gray-700 bg-gray-100 dark:bg-gray-800">
        {isLoading ? (
          <div className="w-full h-full flex items-center justify-center bg-white dark:bg-gray-800">
            <LoadingState />
          </div>
        ) : hasContent ? (
          children
        ) : (
          <div className="w-full h-full flex items-center justify-center bg-white dark:bg-gray-800">
            <p className="text-gray-500 dark:text-gray-400 text-center px-4">
              {emptyMessage}
            </p>
          </div>
        )}
      </div>
    </div>
  );
});

export default PrintPreviewFrame;
