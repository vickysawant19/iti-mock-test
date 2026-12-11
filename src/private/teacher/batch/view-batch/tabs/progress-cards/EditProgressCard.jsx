/* eslint-disable react/prop-types */
import { useCallback, useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import { toast } from "react-toastify";
import LoadingState from "../../components/LoadingState";
import {
  buildWeeklyJobRows,
  computeRowTotal,
  loadStoredProgressCard,
  saveStoredProgressCard,
} from "./progressCardHelpers";
import EditMetaTab from "./components/edit/EditMetaTab";
import EditWeeklyJobsTab from "./components/edit/EditWeeklyJobsTab";
import EditMonthlyTestsTab from "./components/edit/EditMonthlyTestsTab";
import EditQuarterlyTab from "./components/edit/EditQuarterlyTab";

const TABS = [
  { id: "meta", label: "Trainee Details" },
  { id: "weekly", label: "Weekly Jobs (Front)" },
  { id: "monthly", label: "Monthly Tests (Back)" },
  { id: "quarterly", label: "Quarterly Sessional (Back)" },
];

const EditProgressCard = ({
  progressData,
  setProgressdata,
  setEditMode,
  batchData,
}) => {
  const [selectedPage, setSelectedPage] = useState(0);
  const [activeSubTab, setActiveSubTab] = useState("monthly");
  const [metaForm, setMetaForm] = useState({});
  const [weeklyForm, setWeeklyForm] = useState([]);
  const [weeklyCustomized, setWeeklyCustomized] = useState(false);
  const [monthlyForm, setMonthlyForm] = useState([]);
  const [quarterlyForm, setQuarterlyForm] = useState([]);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const page = progressData?.pages?.[selectedPage];
    if (!page) return;
    setMetaForm({ ...(page.meta || progressData.meta || {}) });
    setWeeklyCustomized(Boolean(page.weeklyCustomized));
    setWeeklyForm(
      (page.weeklyRows || []).map((r) => ({
        monthYear: r.monthYear || "",
        weekNo: r.weekNo || "",
        jobExercise: r.jobExercise || "",
        grade: r.grade || "",
        remark: r.remark || "",
      }))
    );
    setMonthlyForm(
      (page.monthlyTestRows || []).map((r) => ({
        ...r,
        pr: r.pr ?? "",
        tt: r.tt ?? "",
        es: r.es ?? "",
        wcal: r.wcal ?? "",
        engDrg: r.engDrg ?? "",
        remark: r.remark ?? "",
      }))
    );
    setQuarterlyForm(
      (page.quarterlyRows || []).map((q) => ({
        ...q,
        lossOfTrainee: q.lossOfTrainee ?? "",
        extraHours: q.extraHours ?? "",
        progressLoss: q.progressLoss ?? "",
        prt: q.prt ?? "",
        tt: q.tt ?? "",
        wcal: q.wcal ?? "",
        engDrg: q.engDrg ?? "",
        remark: q.remark ?? "",
      }))
    );
  }, [progressData, selectedPage]);

  const handleMetaFieldChange = useCallback((key, val) => {
    setMetaForm((prev) => ({ ...prev, [key]: val }));
  }, []);

  const handleMonthlyChange = useCallback((idx, field, val) => {
    setMonthlyForm((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: val };
        next.total = computeRowTotal([
          next.pr,
          next.tt,
          next.es,
          next.wcal,
          next.engDrg,
        ]);
        return next;
      })
    );
  }, []);

  const handleQuarterlyChange = useCallback((idx, field, val) => {
    setQuarterlyForm((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const next = { ...row, [field]: val };
        next.total = computeRowTotal([next.prt, next.tt, next.wcal, next.engDrg]);
        return next;
      })
    );
  }, []);

  const handleWeeklyChange = useCallback((idx, field, val) => {
    if (field === "monthYear" || field === "weekNo" || field === "jobExercise") {
      setWeeklyCustomized(true);
    }
    setWeeklyForm((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: val } : row))
    );
  }, []);

  const addWeeklyRow = useCallback(() => {
    setWeeklyCustomized(true);
    setWeeklyForm((prev) => [
      ...prev,
      { monthYear: "", weekNo: "", jobExercise: "", grade: "", remark: "" },
    ]);
  }, []);

  const removeWeeklyRow = useCallback((idx) => {
    setWeeklyCustomized(true);
    setWeeklyForm((prev) => prev.filter((_, i) => i !== idx));
  }, []);

  const syncWeeklyFromDiary = useCallback(() => {
    const currentPage = progressData?.pages?.[selectedPage];
    if (!currentPage) return;
    const synced = buildWeeklyJobRows({
      diaryEntries: progressData.diaryEntries || [],
      savedWeeklyRows: weeklyForm,
      weeklyCustomized: false,
      sessionStartDate: currentPage.sessionStartDate || batchData?.start_date,
      sessionEndDate: currentPage.sessionEndDate || batchData?.end_date,
      minRows: 52,
    });
    setWeeklyCustomized(false);
    setWeeklyForm(synced);
    toast.info("Synced weekly practicals from Daily Diary.");
  }, [progressData, selectedPage, weeklyForm, batchData]);

  if (!progressData || !progressData.pages) {
    return <LoadingState />;
  }

  const handleSave = () => {
    setIsSaving(true);
    try {
      const currentPage = progressData.pages[selectedPage];
      const sessionKey = currentPage.sessionId || `page_${selectedPage}`;

      const updatedWeekly = weeklyForm.map((r) => ({
        monthYear: r.monthYear || "",
        weekNo: r.weekNo || "",
        jobExercise: r.jobExercise || "",
        grade: r.grade || "",
        remark: r.remark || "",
      }));

      const updatedMonthly = monthlyForm.map((r) => ({
        ...r,
        total: computeRowTotal([r.pr, r.tt, r.es, r.wcal, r.engDrg]),
      }));

      const updatedQuarterly = quarterlyForm.map((q) => ({
        ...q,
        total: computeRowTotal([q.prt, q.tt, q.wcal, q.engDrg]),
      }));

      const existingStored =
        loadStoredProgressCard(batchData?.$id, progressData.userId) || {};
      const nextStored = {
        ...existingStored,
        meta: { ...(existingStored.meta || {}), ...metaForm },
        sessions: {
          ...(existingStored.sessions || {}),
          [sessionKey]: {
            meta: metaForm,
            weeklyRows: updatedWeekly,
            weeklyCustomized,
            monthlyTests: updatedMonthly.map((r) => ({
              srNo: r.srNo,
              monthKey: r.monthKey,
              pr: r.pr,
              tt: r.tt,
              es: r.es,
              wcal: r.wcal,
              engDrg: r.engDrg,
              remark: r.remark,
            })),
            quarterlyAssessments: updatedQuarterly.map((q) => ({
              quarterIndex: q.quarterIndex,
              lossOfTrainee: q.lossOfTrainee,
              extraHours: q.extraHours,
              progressLoss: q.progressLoss,
              prt: q.prt,
              tt: q.tt,
              wcal: q.wcal,
              engDrg: q.engDrg,
              remark: q.remark,
            })),
          },
        },
      };

      saveStoredProgressCard(batchData?.$id, progressData.userId, nextStored);

      const nextPages = progressData.pages.map((p, i) =>
        i === selectedPage
          ? {
              ...p,
              meta: metaForm,
              weeklyRows: updatedWeekly,
              weeklyCustomized,
              monthlyTestRows: updatedMonthly,
              quarterlyRows: updatedQuarterly,
            }
          : p
      );

      setProgressdata({
        ...progressData,
        meta: metaForm,
        pages: nextPages,
      });

      toast.success("Progress card updated!");
      setEditMode(false);
    } catch (error) {
      console.error("Error saving progress card:", error);
      toast.error("Failed to save progress card");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="bg-white dark:bg-gray-900 rounded-lg border border-gray-200 dark:border-gray-700 shadow-sm p-4 sm:p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-gray-200 dark:border-gray-800">
        <div>
          <h2 className="text-lg font-bold text-gray-900 dark:text-white">
            Edit Progress Card — {progressData.userName}
          </h2>
          <p className="text-xs text-gray-500 dark:text-gray-400">
            Attendance &amp; Daily Diary practical entries sync automatically; customize marks, grades, or details below.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {progressData.pages.length > 1 && (
            <select
              value={selectedPage}
              onChange={(e) => setSelectedPage(Number(e.target.value))}
              className="border rounded-md px-2.5 py-1.5 text-xs bg-white dark:bg-gray-800 dark:border-gray-700 dark:text-gray-200"
            >
              {progressData.pages.map((p, idx) => (
                <option key={p.sessionId || idx} value={idx}>
                  {p.sessionName || `Session ${idx + 1}`}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => setEditMode(false)}
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-md border border-gray-300 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold rounded-md bg-blue-600 hover:bg-blue-700 text-white disabled:opacity-60"
          >
            <Save className="w-3.5 h-3.5" />
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveSubTab(t.id)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
              activeSubTab === t.id
                ? "bg-blue-600 text-white"
                : "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {activeSubTab === "meta" && (
        <EditMetaTab metaForm={metaForm} onChangeField={handleMetaFieldChange} />
      )}

      {activeSubTab === "weekly" && (
        <EditWeeklyJobsTab
          weeklyForm={weeklyForm}
          weeklyCustomized={weeklyCustomized}
          onSyncFromDiary={syncWeeklyFromDiary}
          onAddRow={addWeeklyRow}
          onChangeRow={handleWeeklyChange}
          onRemoveRow={removeWeeklyRow}
        />
      )}

      {activeSubTab === "monthly" && (
        <EditMonthlyTestsTab monthlyForm={monthlyForm} onChangeRow={handleMonthlyChange} />
      )}

      {activeSubTab === "quarterly" && (
        <EditQuarterlyTab quarterlyForm={quarterlyForm} onChangeRow={handleQuarterlyChange} />
      )}
    </div>
  );
};

export default EditProgressCard;
