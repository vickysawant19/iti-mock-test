/* eslint-disable react/prop-types */
import { FileDown, Loader2, Pause, Play, X } from "lucide-react";

const PdfExportProgressModal = ({
  isOpen,
  title = "Exporting PDF",
  fileName = "",
  phase = "exporting", // "preparing" | "exporting" | "paused" | "saving"
  current = 0,
  total = 0,
  isPaused = false,
  canPause = true,
  onTogglePause,
  onCancel,
}) => {
  if (!isOpen) return null;

  const hasKnownTotal = total > 0;
  const percent = hasKnownTotal
    ? Math.min(100, Math.round((current / total) * 100))
    : 0;

  let statusLabel = "Preparing batch attendance records...";
  if (phase === "saving") {
    statusLabel = "Finalizing and saving PDF file...";
  } else if (isPaused || phase === "paused") {
    statusLabel = hasKnownTotal
      ? `Paused at page ${current} of ${total}`
      : "Paused";
  } else if (phase === "exporting" && hasKnownTotal) {
    statusLabel = `Rendering page ${current} of ${total}...`;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdf-export-modal-title"
    >
      <div className="w-full max-w-md rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/60">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="p-2 rounded-lg bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400 shrink-0">
              {phase === "preparing" || phase === "saving" ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
            </div>
            <div className="min-w-0">
              <h3
                id="pdf-export-modal-title"
                className="text-sm font-bold text-gray-900 dark:text-white truncate"
              >
                {title}
              </h3>
              {fileName && (
                <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                  {fileName}
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-md text-gray-500 hover:text-gray-700 hover:bg-gray-200/70 dark:text-gray-400 dark:hover:text-gray-200 dark:hover:bg-gray-700 transition-colors"
            title="Cancel download"
            aria-label="Cancel download"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 py-4 space-y-4">
          <div className="flex items-center justify-between text-xs font-medium">
            <span className="text-gray-700 dark:text-gray-300">{statusLabel}</span>
            {hasKnownTotal && (
              <span className="font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                {percent}%
              </span>
            )}
          </div>

          {/* Progress Bar */}
          <div className="w-full h-3 rounded-full bg-gray-200 dark:bg-gray-800 overflow-hidden">
            {hasKnownTotal ? (
              <div
                className={`h-full rounded-full transition-all duration-200 ${
                  isPaused
                    ? "bg-amber-500"
                    : "bg-gradient-to-r from-emerald-500 to-blue-600"
                }`}
                style={{ width: `${percent}%` }}
              />
            ) : (
              <div className="h-full w-2/5 rounded-full bg-gradient-to-r from-emerald-500 to-blue-600 animate-pulse" />
            )}
          </div>

          <div className="flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
            <span>
              {hasKnownTotal
                ? `${current} / ${total} A4 ${total === 1 ? "page" : "pages"} processed`
                : "Gathering trainee records..."}
            </span>
            {isPaused && (
              <span className="font-semibold text-amber-600 dark:text-amber-400">
                Paused
              </span>
            )}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="flex items-center justify-end gap-2.5 px-5 py-3 border-t border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/40">
          {canPause && (
            <button
              type="button"
              onClick={onTogglePause}
              disabled={!hasKnownTotal || phase === "saving" || phase === "preparing"}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
                isPaused
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-amber-500 text-white hover:bg-amber-600"
              }`}
            >
              {isPaused ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  Resume
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  Pause
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold border border-red-300 text-red-700 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950/40 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default PdfExportProgressModal;
