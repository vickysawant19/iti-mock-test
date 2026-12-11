import { toJpeg } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  PDF_EXPORT_CANCELLED_CODE,
  isPdfExportCancelledError,
} from "./pdfExportErrors";

export { PDF_EXPORT_CANCELLED_CODE, isPdfExportCancelledError };

function createCancelledError() {
  const err = new Error("PDF download cancelled.");
  err.code = PDF_EXPORT_CANCELLED_CODE;
  return err;
}

async function waitWhilePaused(controller, onStatusChange) {
  if (!controller) return;
  if (controller.isCancelled) {
    throw createCancelledError();
  }
  if (!controller.isPaused) return;

  if (typeof onStatusChange === "function") {
    onStatusChange("paused");
  }
  while (controller.isPaused) {
    if (controller.isCancelled) {
      throw createCancelledError();
    }
    await new Promise((resolve) => setTimeout(resolve, 120));
  }
  if (controller.isCancelled) {
    throw createCancelledError();
  }
  if (typeof onStatusChange === "function") {
    onStatusChange("exporting");
  }
}

/**
 * Capture every `.print-page` inside a PrintLayout `.print-root` element at unscaled A4 dimensions
 * and download a single multi-page PDF. Supports live Pause/Resume and Cancel via `controller`.
 */
export async function exportPrintRootToPdf({
  printRootEl,
  fileName = "document.pdf",
  orientation = "portrait",
  controller = null,
  onProgress,
} = {}) {
  if (!printRootEl) {
    throw new Error("Print container is not ready yet.");
  }

  const pageNodes = Array.from(printRootEl.querySelectorAll(".print-page"));
  if (!pageNodes.length) {
    throw new Error("No pages found to export.");
  }

  const zoomWrapper = printRootEl.parentElement;
  const previousZoom = zoomWrapper?.style?.zoom ?? "";
  if (zoomWrapper?.style) {
    zoomWrapper.style.zoom = "1";
  }

  try {
    await new Promise((resolve) => requestAnimationFrame(() => resolve()));

    const pdf = new jsPDF({
      orientation,
      unit: "mm",
      format: "a4",
      compress: true,
    });
    const pageWidth = orientation === "landscape" ? 297 : 210;
    const pageHeight = orientation === "landscape" ? 210 : 297;

    for (let i = 0; i < pageNodes.length; i++) {
      await waitWhilePaused(controller, (status) => {
        if (typeof onProgress === "function") {
          onProgress({ current: i, total: pageNodes.length, status });
        }
      });

      const pageEl = pageNodes[i];
      if (typeof onProgress === "function") {
        onProgress({ current: i + 1, total: pageNodes.length, status: "exporting" });
      }

      const imgData = await toJpeg(pageEl, {
        quality: 0.92,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });

      if (controller?.isCancelled) {
        throw createCancelledError();
      }

      if (i > 0) {
        pdf.addPage("a4", orientation);
      }
      pdf.addImage(imgData, "JPEG", 0, 0, pageWidth, pageHeight, undefined, "FAST");

      // Yield briefly so Pause/Cancel clicks and progress bars stay responsive
      await new Promise((resolve) => setTimeout(resolve, 0));
    }

    await waitWhilePaused(controller);

    if (typeof onProgress === "function") {
      onProgress({
        current: pageNodes.length,
        total: pageNodes.length,
        status: "saving",
      });
    }

    const safeFileName = fileName.endsWith(".pdf") ? fileName : `${fileName}.pdf`;
    pdf.save(safeFileName);
  } finally {
    if (zoomWrapper?.style) {
      zoomWrapper.style.zoom = previousZoom;
    }
  }
}
