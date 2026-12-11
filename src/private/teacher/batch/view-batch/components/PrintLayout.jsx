/* eslint-disable react/prop-types */
import React, { forwardRef, useState, useEffect, useRef } from "react";

const PAGE_DIMS = {
  a4: {
    portrait: { width: "210mm", height: "297mm", targetWidth: 794 },
    landscape: { width: "297mm", height: "210mm", targetWidth: 1122 },
  },
  legal: {
    portrait: { width: "216mm", height: "356mm", targetWidth: 816 },
    landscape: { width: "356mm", height: "216mm", targetWidth: 1344 },
  },
};

/**
 * PrintLayout - Print-ready wrapper for A4/Legal documents.
 *
 * Props:
 *  - pageSize: "a4" | "legal" (default "a4")
 *  - orientation: "portrait" | "landscape" (default "portrait")
 *  - children: one or more page elements (each should be sized to the page)
 *
 * The ref is passed to the inner wrapper div for useReactToPrint.
 * Each child is expected to be exactly one page in size.
 * In preview mode, pages are shown stacked vertically with native scroll & zoom controls.
 * In print mode, each child page gets a page-break-after.
 */
const PrintLayout = forwardRef(function PrintLayout(
  { children, pageSize = "a4", orientation = "portrait" },
  ref,
) {
  const [fitScale, setFitScale] = useState(null);
  const [userZoom, setUserZoom] = useState(1);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const observer = new ResizeObserver((entries) => {
      const { width } = entries[0].contentRect;
      const targetWidth = PAGE_DIMS[pageSize]?.[orientation]?.targetWidth || 1122;
      // 32px accounts for comfortable padding inside the scrollable preview box
      setFitScale(Math.max(0.25, Math.min(1, (width - 32) / targetWidth)));
    });
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [pageSize, orientation]);

  const pageDims = PAGE_DIMS[pageSize]?.[orientation] || PAGE_DIMS.a4.portrait;
  const pageList = React.Children.toArray(children).filter(Boolean);
  const effectiveScale = fitScale !== null ? fitScale * userZoom : 1;

  return (
    <>
      <style>{`
        /* ── Print styles ── */
        @media print {
          @page {
            size: ${pageSize} ${orientation};
            margin: 0;
          }
          html, body {
            margin: 0;
            padding: 0;
            background: white;
          }
          body * {
            visibility: hidden;
          }
          .print-root,
          .print-root * {
            visibility: visible;
          }
          .print-root {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white;
            color: black;
          }
          .no-print {
            display: none !important;
          }
          .print-page {
            width: ${pageDims.width};
            height: ${pageDims.height};
            overflow: hidden;
            page-break-after: always;
            page-break-inside: avoid;
            box-sizing: border-box;
          }
          .print-page:last-child {
            page-break-after: auto;
          }
          table {
            border-collapse: collapse;
          }
        }

        /* ── Preview styles (screen only) ── */
        @media screen {
          .preview-container {
            background-color: #e5e7eb;
            padding: 12px 12px 24px;
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 14px;
            width: 100%;
            min-height: 200px;
            box-sizing: border-box;
          }

          .dark .preview-container {
            background-color: #1f2937;
          }

          .preview-toolbar {
            position: sticky;
            top: 8px;
            z-index: 20;
            margin: 0 auto;
            display: inline-flex;
            align-items: center;
            gap: 8px;
            padding: 4px 10px;
            border-radius: 9999px;
            background: rgba(17, 24, 39, 0.85);
            color: #ffffff;
            font-size: 12px;
            font-weight: 600;
            box-shadow: 0 2px 10px rgba(0, 0, 0, 0.22);
            backdrop-filter: blur(6px);
          }

          .preview-toolbar button {
            padding: 2px 8px;
            border-radius: 6px;
            background: rgba(255, 255, 255, 0.14);
            color: #ffffff;
            cursor: pointer;
            border: none;
            font-weight: 700;
          }

          .preview-toolbar button:hover:not(:disabled) {
            background: rgba(255, 255, 255, 0.28);
          }

          .preview-toolbar button:disabled {
            opacity: 0.4;
            cursor: not-allowed;
          }

          .print-page {
            background: white;
            color: black;
            width: ${pageDims.width};
            height: ${pageDims.height};
            box-shadow: 0 4px 24px rgba(0,0,0,0.18);
            flex-shrink: 0;
            overflow: hidden;
            box-sizing: border-box;
            position: relative;
          }

          .print-root {
            display: flex;
            flex-direction: column;
            align-items: center;
            width: fit-content;
            gap: 20px;
            margin: 0 auto;
          }

          .dark .print-page {
            background: white;
            color: black;
          }
        }
      `}</style>

      {/* Preview wrapper (hidden during print via no-print) */}
      <div ref={containerRef} className="preview-container no-print">
        {pageList.length > 0 && (
          <div className="preview-toolbar">
            <span>
              {pageList.length} {pageList.length === 1 ? "Page" : "Pages"}
            </span>
            <span style={{ opacity: 0.4 }}>|</span>
            <button
              type="button"
              onClick={() => setUserZoom((z) => Math.max(0.5, +(z - 0.15).toFixed(2)))}
              disabled={userZoom <= 0.5}
              title="Zoom out"
            >
              −
            </button>
            <button
              type="button"
              onClick={() => setUserZoom(1)}
              title="Fit width"
            >
              {Math.round(userZoom * 100)}%
            </button>
            <button
              type="button"
              onClick={() => setUserZoom((z) => Math.min(2, +(z + 0.15).toFixed(2)))}
              disabled={userZoom >= 2}
              title="Zoom in"
            >
              +
            </button>
          </div>
        )}
        {fitScale !== null && (
          <div style={{ zoom: effectiveScale, margin: "0 auto" }}>
            {/* The ref is on the root element that useReactToPrint will capture. Unaffected by outer scaling. */}
            <div ref={ref} className="print-root">
              {pageList.map((child, idx) => (
                <div key={child.key || idx} className="print-page">
                  {child}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </>
  );
});

export default PrintLayout;
