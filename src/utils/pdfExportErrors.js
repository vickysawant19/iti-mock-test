export const PDF_EXPORT_CANCELLED_CODE = "PDF_EXPORT_CANCELLED";

export function isPdfExportCancelledError(error) {
  return error?.code === PDF_EXPORT_CANCELLED_CODE;
}
