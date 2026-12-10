import React, { useEffect, useState } from "react";
import {
  Clock,
  Edit2,
  Target,
  FileText,
  Calendar,
  Archive,
  RotateCcw,
  X,
} from "lucide-react";
import { IKImage } from "imagekitio-react";
import { toast } from "react-toastify";
import moduleServices from "@/services/academic/moduleServices";

const ShowModules = ({ newModules, setNewModules, moduleId, setShow }) => {
  const [module, setModule] = useState(
    newModules.find((m) => m.moduleId === moduleId) || {},
  );

  useEffect(() => {
    setModule(newModules.find((m) => m.moduleId === moduleId) || {});
  }, [newModules, moduleId]);

  const [previewImage, setPreviewImage] = useState();

  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);

  const handleToggleArchive = async () => {
    if (!module || !module.$id) return;
    const isCurrentlyArchived = module.isActive === false;
    const actionLabel = isCurrentlyArchived ? "restore" : "archive";
    const confirmMsg = isCurrentlyArchived
      ? `Restore Module ${module.moduleId} to active syllabus?`
      : `Archive Module ${module.moduleId}? It will be hidden from active student views while keeping all linked questions in Question Bank intact.`;
    if (!confirm(confirmMsg)) return;

    setIsUpdatingStatus(true);
    try {
      const updated = isCurrentlyArchived
        ? await moduleServices.restoreNewModulesData(module.$id)
        : await moduleServices.archiveNewModulesData(module.$id);
      setNewModules((prev) =>
        prev.map((m) => (m.$id === module.$id ? updated : m))
      );
      toast.success(
        isCurrentlyArchived
          ? "Module restored to active syllabus!"
          : "Module archived safely (linked questions preserved)."
      );
    } catch (error) {
      console.log(`Module ${actionLabel} error`, error);
      toast.error(`Failed to ${actionLabel} module.`);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  if (!module) return null;

  return (
    <div className="bg-blue-50 dark:bg-gray-800 max-h-[calc(100vh)]   relative w-full">
      {/* Header */}
      <div className="border-b border-gray-100 dark:border-gray-800 bg-blue-100 dark:bg-gray-700 p-6 w-full">
        <div className="flex flex-wrap justify-between items-start gap-3">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-blue-200/80 dark:bg-gray-600 text-blue-900 dark:text-white text-xs font-bold">
                {module.moduleId}
              </span>
              <h2 className="text-2xl font-semibold text-gray-800 dark:text-white">
                {module.moduleName}
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {module.sortOrder !== undefined && module.sortOrder !== null && (
                <span className="px-2 py-0.5 rounded bg-white/80 dark:bg-gray-800 text-gray-700 dark:text-gray-300 font-semibold">
                  Order #{module.sortOrder}
                </span>
              )}
              {module.loNumber && (
                <span className="px-2 py-0.5 rounded bg-indigo-100 dark:bg-indigo-900/50 text-indigo-800 dark:text-indigo-200 font-semibold">
                  {module.loNumber}
                </span>
              )}
              {module.nosCode && (
                <span className="px-2 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-semibold">
                  {module.nosCode}
                </span>
              )}
              {module.syllabusVersion && (
                <span className="px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/50 text-emerald-800 dark:text-emerald-200 font-semibold">
                  {module.syllabusVersion}
                </span>
              )}
              {module.isActive === false && (
                <span className="px-2 py-0.5 rounded bg-amber-200 dark:bg-amber-900/60 text-amber-900 dark:text-amber-200 font-bold uppercase">
                  Archived / Legacy
                </span>
              )}
            </div>
          </div>
          <div className="flex">
            <button
              onClick={() => setShow(new Set().add("AddModules"))}
              className="flex items-center gap-2 px-4 py-2 text-blue-600 dark:text-blue-400 hover:text-blue-800 dark:hover:text-blue-500 hover:bg-blue-50 dark:hover:bg-gray-800 rounded-md transition-colors duration-200"
            >
              <Edit2 className="w-4 h-4" />
              <span>Edit</span>
            </button>
            <button
              onClick={handleToggleArchive}
              disabled={isUpdatingStatus}
              className={`flex items-center gap-2 px-4 py-2 rounded-md transition-colors duration-200 disabled:opacity-50 ${
                module.isActive === false
                  ? "text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-gray-800"
                  : "text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-gray-800"
              }`}
            >
              {module.isActive === false ? (
                <>
                  <RotateCcw className="w-4 h-4" />
                  <span>Restore</span>
                </>
              ) : (
                <>
                  <Archive className="w-4 h-4" />
                  <span>Archive</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <div className="p-6 space-y-6 overflow-y-auto max-h-[calc(80vh)]">
        {/* Module Info */}
        <div className="grid md:grid-cols-2 gap-4">
          <div className="flex items-center gap-3">
            <Clock className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            <div>
              <p className="text-gray-900 dark:text-white font-medium">
                Module Duration
              </p>
              <p className="text-gray-600 dark:text-gray-400">
                {module.moduleDuration} hours
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <Calendar className="w-5 h-5 text-gray-500 dark:text-gray-400" />
            <div>
              <p className="text-gray-900 dark:text-white font-medium">
                Total Hours
              </p>
              <p className="text-gray-600 dark:text-gray-400">
                {module.hours} hours
              </p>
            </div>
          </div>
        </div>

        {/* Learning Outcome */}
        <div className="flex items-start gap-3">
          <Target className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-1" />
          <div>
            <h3 className="text-gray-900 dark:text-white font-medium mb-2">
              Learning Outcome
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              {module.learningOutcome}
            </p>
          </div>
        </div>

        {/* Description */}
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-1" />
          <div>
            <h3 className="text-gray-900 dark:text-white font-medium mb-2">
              Description
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              {module.moduleDescription}
            </p>
          </div>
        </div>

        {/* Job Evaluation Points */}
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-1" />
          <div>
            <h3 className="text-gray-900 dark:text-white font-medium mb-2">
              Job Evaluation Points:
            </h3>
            {module?.evalutionsPoints && module.evalutionsPoints.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
                  <thead className="bg-gray-50 dark:bg-gray-700">
                    <tr>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                      >
                        #
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                      >
                        Evaluation
                      </th>
                      <th
                        scope="col"
                        className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider dark:text-gray-300"
                      >
                        Points
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200 dark:bg-gray-800 dark:divide-gray-700">
                    {module.evalutionsPoints.map((item) => (
                      <tr key={item.id}>
                        <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900 dark:text-gray-200">
                          {item.id}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {item.evaluation}
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600 dark:text-gray-400">
                          {item.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-gray-600 dark:text-gray-400">
                No evaluation points available.
              </p>
            )}
          </div>
        </div>

        {/* Assessment Paper Id */}
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-1" />
          <div>
            <h3 className="text-gray-900 dark:text-white font-medium mb-2">
              Assessment Paper Id:
            </h3>
            <p className="text-gray-600 dark:text-gray-400">
              {module.assessmentPaperId}
            </p>
          </div>
        </div>

        {/* Images with absolute (overlay) preview */}
        <div className="flex items-start gap-3">
          <FileText className="w-5 h-5 text-gray-500 dark:text-gray-400 mt-1" />
          <div>
            <h3 className="text-gray-900 dark:text-white font-medium mb-2">
              Images:
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {module?.images &&
                module.images.length > 0 &&
                module.images.map((image, index) => (
                  <div
                    key={index}
                    className="relative"
                    onClick={() => setPreviewImage(image)}
                    title="Click to open"
                  >
                    <div className="aspect-square rounded-lg overflow-hidden bg-gray-100 dark:bg-gray-700 border dark:border-gray-600 flex items-center justify-center">
                      <IKImage
                        urlEndpoint="https://ik.imagekit.io/71amgqe4f"
                        path={image.url.split("/").slice(-2).join("/")}
                        transformation={[
                          { height: 300, width: 300, cropMode: "pad_resize" },
                        ]}
                        lqip={{ active: true }}
                        className="object-cover w-full h-full"
                      />
                    </div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>

      {/* Absolute (fixed) overlay for image preview */}
      {previewImage && (
        <div className="fixed inset-0 flex items-center justify-center z-50 bg-black bg-opacity-50 dark:bg-opacity-80">
          <div className="relative rounded-lg overflow-hidden shadow-lg bg-gray-100 dark:bg-gray-800 border dark:border-gray-700">
            <div className="max-h-96 flex items-center justify-center bg-gray-200 dark:bg-gray-700">
              <IKImage
                urlEndpoint="https://ik.imagekit.io/71amgqe4f"
                path={previewImage.url.split("/").slice(-2).join("/")}
                className="max-h-96"
                onError={(e) => {
                  e.target.onerror = null; // Prevent infinite loops
                  e.target.style.display = "none";
                  e.target.parentElement.innerHTML =
                    '<div class="w-auto flex items-center justify-center text-gray-500 dark:text-gray-400 m-10">Failed to load image</div>';
                }}
              />
              <button
                className="absolute top-2 right-2 p-2 bg-red-50 dark:bg-red-900 rounded-full hover:bg-red-100 dark:hover:bg-red-800 focus:outline-none"
                type="button"
                onClick={() => setPreviewImage(null)}
              >
                <X className="w-4 h-4 text-red-600 dark:text-red-400" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ShowModules;
