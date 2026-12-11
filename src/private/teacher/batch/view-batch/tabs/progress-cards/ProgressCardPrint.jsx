/* eslint-disable react/prop-types */
import { forwardRef, memo } from "react";
import PrintLayout from "../../components/PrintLayout";
import { fixProfileImage } from "@/services/core/appwriteClient";
import { PINK_BG } from "./components/print/progressCardPrintStyles";
import ProgressCardFrontPage from "./components/print/ProgressCardFrontPage";
import ProgressCardExtensionPage from "./components/print/ProgressCardExtensionPage";
import ProgressCardBackPage from "./components/print/ProgressCardBackPage";

const EMPTY_WEEKLY_ROW = {
  monthYear: "",
  weekNo: "",
  jobExercise: "",
  grade: "",
  remark: "",
};

const EXTENSION_ROWS_PER_PAGE = 32;

function buildWeeklyPageSlices(weeklyRows = []) {
  const frontWeeklyRows = weeklyRows.slice(0, 20);
  while (frontWeeklyRows.length < 20) {
    frontWeeklyRows.push({ ...EMPTY_WEEKLY_ROW });
  }

  const extensionRows = weeklyRows.slice(20);
  const extensionChunks = [];
  for (
    let i = 0;
    i < Math.max(extensionRows.length, EXTENSION_ROWS_PER_PAGE);
    i += EXTENSION_ROWS_PER_PAGE
  ) {
    const chunk = extensionRows.slice(i, i + EXTENSION_ROWS_PER_PAGE);
    while (chunk.length < EXTENSION_ROWS_PER_PAGE) {
      chunk.push({ ...EMPTY_WEEKLY_ROW });
    }
    extensionChunks.push(chunk);
  }

  return { frontWeeklyRows, extensionChunks };
}

/**
 * DVET Maharashtra Craftsmen Training Scheme — Progress Card (Appendix A / Annexure - II)
 * Renders Front Page (1-20), Middle Extension Sheet(s) (21-52+), and Back Page per session.
 */
const ProgressCardPrint = memo(
  forwardRef(function ProgressCardPrint({ data, pinkForm = true }, ref) {
    if (!data) return null;

    const pageBg = pinkForm ? PINK_BG : "#ffffff";
    const photoUrl = data?.profileImage ? fixProfileImage(data.profileImage) : "";
    const pages = data.pages || [];

    return (
      <PrintLayout ref={ref} pageSize="a4" orientation="portrait">
        {pages.flatMap((page, pageIndex) => {
          const pageKey = page.sessionId || pageIndex;
          const meta = page.meta || data.meta || {};
          const { frontWeeklyRows, extensionChunks } = buildWeeklyPageSlices(
            page.weeklyRows || []
          );

          return [
            <ProgressCardFrontPage
              key={`${pageKey}-front`}
              data={data}
              page={page}
              meta={meta}
              photoUrl={photoUrl}
              weeklyRows={frontWeeklyRows}
              pageBg={pageBg}
            />,
            ...extensionChunks.map((chunk, chunkIdx) => (
              <ProgressCardExtensionPage
                key={`${pageKey}-front-cont-${chunkIdx}`}
                data={data}
                page={page}
                meta={meta}
                rows={chunk}
                chunkIndex={chunkIdx}
                pageBg={pageBg}
              />
            )),
            <ProgressCardBackPage
              key={`${pageKey}-back`}
              monthlyRows={page.monthlyTestRows || []}
              quarterlyRows={page.quarterlyRows || []}
              pageBg={pageBg}
            />,
          ];
        })}
      </PrintLayout>
    );
  })
);

export default ProgressCardPrint;
