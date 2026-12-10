import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Plus,
  BookOpen,
  FileText,
  PlusCircle,
  Layers,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  Archive,
  Save,
  X,
} from "lucide-react";
import { toast } from "react-toastify";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import moduleServices from "@/services/academic/moduleServices";
import { sortModulesBySyllabusOrder } from "@/utils/moduleHelpers";

const ModuleList = ({
  syllabus = [],
  setNewModules,
  setModuleId,
  setTopicId,
  topicId,
  moduleId,
  setShow,
  itemRefs,
  loading,
}) => {
  const [expandedModule, setExpandedModule] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [isReordering, setIsReordering] = useState(false);
  const [draftOrder, setDraftOrder] = useState([]);
  const [isSavingOrder, setIsSavingOrder] = useState(false);

  // Utility function for className merging
  const cn = (...classes) => classes.filter(Boolean).join(" ");

  const toggleModule = (id) => {
    setExpandedModule(expandedModule === id ? null : id);
  };

  const sortedAll = useMemo(() => sortModulesBySyllabusOrder(syllabus), [syllabus]);
  const activeCount = useMemo(
    () => sortedAll.filter((m) => m.isActive !== false).length,
    [sortedAll]
  );
  const archivedCount = useMemo(
    () => sortedAll.filter((m) => m.isActive === false).length,
    [sortedAll]
  );

  const visibleModules = useMemo(() => {
    if (isReordering) return draftOrder;
    if (showArchived) return sortedAll;
    const active = sortedAll.filter((m) => m.isActive !== false);
    return active.length > 0 || archivedCount === 0 ? active : sortedAll;
  }, [isReordering, draftOrder, showArchived, sortedAll, archivedCount]);

  const startReorder = () => {
    setDraftOrder(sortedAll.filter((m) => m.isActive !== false));
    setIsReordering(true);
  };

  const moveDraftModule = (index, delta) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= draftOrder.length) return;
    setDraftOrder((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(index, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const handleSaveOrder = async () => {
    if (!draftOrder.length) {
      setIsReordering(false);
      return;
    }
    setIsSavingOrder(true);
    try {
      const payload = draftOrder.map((m, idx) => ({
        ...m,
        targetSortOrder: idx + 1,
      }));
      await moduleServices.reorderModules(payload);
      if (typeof setNewModules === "function") {
        const orderByDocId = new Map(payload.map((m) => [m.$id, m.targetSortOrder]));
        setNewModules((prev) =>
          sortModulesBySyllabusOrder(
            prev.map((m) =>
              orderByDocId.has(m.$id)
                ? { ...m, sortOrder: orderByDocId.get(m.$id) }
                : m
            )
          )
        );
      }
      toast.success("Module syllabus order updated!");
      setIsReordering(false);
    } catch (error) {
      console.error("Failed to save module order:", error);
      toast.error(error?.message || "Failed to save module order");
    } finally {
      setIsSavingOrder(false);
    }
  };

  const handleModuleClick = (module) => {
    toggleModule(module.moduleId);
    setModuleId(module.moduleId);
    setShow(new Set().add("showModules"));
    setTopicId("");
  };

  const handleTopicClick = (module, topic) => {
    setModuleId(module.moduleId);
    setTopicId(topic.topicId);
    setShow(new Set().add("showTopics"));
  };

  const handleAddModule = () => {
    setShow(new Set().add("AddModules"));
    setModuleId("");
    setTopicId("");
  };

  const handleAddTopic = (e) => {
    e.stopPropagation();
    setShow(new Set().add("AddTopics"));
    setTopicId("");
  };

  return (
    <div className="flex flex-col  ">
      {/* Header */}
      <div className="shrink-0 border-b bg-card px-5 py-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-primary/10 rounded-lg">
              <Layers className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h2 className="text-lg font-bold tracking-tight">
                Course Modules
              </h2>
              <p className="text-xs text-muted-foreground mt-0.5">
                {activeCount} active
                {archivedCount > 0 ? ` · ${archivedCount} archived` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {archivedCount > 0 && !isReordering && (
              <Button
                type="button"
                variant={showArchived ? "secondary" : "outline"}
                size="sm"
                onClick={() => setShowArchived((prev) => !prev)}
                className="h-8 text-xs gap-1"
              >
                <Archive className="h-3.5 w-3.5" />
                {showArchived ? "Hide Archived" : `Archived (${archivedCount})`}
              </Button>
            )}
            {activeCount > 1 && !isReordering && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={startReorder}
                className="h-8 text-xs gap-1"
              >
                <ArrowUpDown className="h-3.5 w-3.5" />
                Reorder
              </Button>
            )}
          </div>
        </div>

        {isReordering && (
          <div className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800">
            <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
              Reorder active modules (preserves IDs & question links)
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isSavingOrder}
                onClick={() => setIsReordering(false)}
                className="h-7 px-2 text-xs"
              >
                <X className="h-3.5 w-3.5 mr-1" />
                Cancel
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={isSavingOrder}
                onClick={handleSaveOrder}
                className="h-7 px-2.5 text-xs gap-1"
              >
                <Save className="h-3.5 w-3.5" />
                {isSavingOrder ? "Saving..." : "Save Order"}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Module List */}
      <div className="flex-1 overflow-y-auto max-h-[calc(80vh)]">
        <div className="px-6 py-4 space-y-3">
          {visibleModules.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <div className="p-4 bg-muted rounded-full mb-4">
                <BookOpen className="h-10 w-10 text-muted-foreground" />
              </div>
              <h3 className="text-lg font-semibold mb-2">
                No modules yet
              </h3>
              <p className="text-sm text-muted-foreground mb-4 max-w-xs">
                Get started by adding your first module to begin organizing your course content
              </p>
              <Button onClick={handleAddModule} className="gap-2">
                <PlusCircle className="h-4 w-4" />
                Add Module
              </Button>
            </div>
          ) : (
            visibleModules.map((module, index) => {
              const isExpanded = !isReordering && expandedModule === module.moduleId;
              const isSelected = moduleId === module.moduleId;
              const topicCount = module.topics?.length || 0;
              const isArchived = module.isActive === false;

              return (
                <Collapsible
                  key={module.$id || module.moduleId || index}
                  open={isExpanded}
                  onOpenChange={() => !isReordering && toggleModule(module.moduleId)}
                >
                  <div
                    className={cn(
                      "group rounded-xl border-2 transition-all duration-200",
                      isArchived && "opacity-75 bg-muted/40",
                      isSelected
                        ? "border-primary bg-primary/5 shadow-lg"
                        : "border-border bg-card hover:border-primary/50 hover:shadow-md"
                    )}
                  >
                    {/* Module Header */}
                    <div
                      className="flex items-center justify-between p-4 cursor-pointer gap-2"
                      onClick={() => !isReordering && handleModuleClick(module)}
                    >
                      <div className="flex items-center gap-3 flex-1 min-w-0">
                        <div
                          className={cn(
                            "p-2 rounded-lg transition-colors shrink-0",
                            isSelected
                              ? "bg-primary/20"
                              : "bg-muted group-hover:bg-primary/10"
                          )}
                        >
                          <BookOpen
                            className={cn(
                              "h-5 w-5",
                              isSelected
                                ? "text-primary"
                                : "text-muted-foreground"
                            )}
                          />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3
                            ref={(el) => {
                              if (itemRefs?.current) {
                                itemRefs.current[module.moduleId] = el;
                              }
                            }}
                            className={cn(
                              "font-semibold text-base leading-tight",
                              isSelected
                                ? "text-primary"
                                : "text-foreground"
                            )}
                          >
                            {module.moduleId?.toUpperCase()} {module.moduleName}
                          </h3>
                          <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                            <Badge variant="secondary" className="text-[11px] font-normal">
                              {topicCount} {topicCount === 1 ? "topic" : "topics"}
                            </Badge>
                            {(module.sortOrder !== undefined && module.sortOrder !== null) && (
                              <Badge variant="outline" className="text-[10px]">
                                #{isReordering ? index + 1 : module.sortOrder}
                              </Badge>
                            )}
                            {module.loNumber && (
                              <Badge variant="outline" className="text-[10px] border-indigo-200 text-indigo-700 dark:border-indigo-800 dark:text-indigo-300">
                                {module.loNumber}
                              </Badge>
                            )}
                            {module.nosCode && (
                              <Badge variant="outline" className="text-[10px]">
                                {module.nosCode}
                              </Badge>
                            )}
                            {module.syllabusVersion && (
                              <Badge variant="outline" className="text-[10px] border-emerald-200 text-emerald-700 dark:border-emerald-800 dark:text-emerald-300">
                                {module.syllabusVersion}
                              </Badge>
                            )}
                            {isArchived && (
                              <Badge variant="destructive" className="text-[10px]">
                                Archived
                              </Badge>
                            )}
                          </div>
                        </div>
                      </div>
                      {isReordering ? (
                        <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={index === 0}
                            onClick={() => moveDraftModule(index, -1)}
                            className="h-7 w-7 p-0"
                            title="Move Up"
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            disabled={index === visibleModules.length - 1}
                            onClick={() => moveDraftModule(index, 1)}
                            className="h-7 w-7 p-0"
                            title="Move Down"
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      ) : (
                        <CollapsibleTrigger asChild>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 w-8 p-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isExpanded ? (
                              <ChevronUp className="h-4 w-4" />
                            ) : (
                              <ChevronDown className="h-4 w-4" />
                            )}
                          </Button>
                        </CollapsibleTrigger>
                      )}
                    </div>

                    {/* Topics Dropdown */}
                    <CollapsibleContent>
                      <div className="border-t bg-muted/30 rounded-b-xl">
                        <div className="p-4 space-y-2">
                          {topicCount === 0 ? (
                            <div className="text-center py-6">
                              <FileText className="h-8 w-8 text-muted-foreground/50 mx-auto mb-2" />
                              <p className="text-sm text-muted-foreground mb-3">
                                No topics added yet
                              </p>
                            </div>
                          ) : (
                            module.topics.map((topic, topicIndex) => {
                              const isTopicSelected = topicId === topic.topicId;
                              return (
                                <div
                                  key={`${topic.topicId}-${topicIndex}`}
                                  onClick={() => handleTopicClick(module, topic)}
                                  className={cn(
                                    "flex items-center gap-3 p-3 rounded-lg cursor-pointer transition-all duration-200 border-2",
                                    isTopicSelected
                                      ? "bg-primary/10 border-primary shadow-sm"
                                      : "bg-background border-transparent hover:border-primary/30 hover:bg-accent"
                                  )}
                                >
                                  <div
                                    className={cn(
                                      "p-1.5 rounded",
                                      isTopicSelected
                                        ? "bg-primary/20"
                                        : "bg-muted"
                                    )}
                                  >
                                    <FileText
                                      className={cn(
                                        "h-4 w-4",
                                        isTopicSelected
                                          ? "text-primary"
                                          : "text-muted-foreground"
                                      )}
                                    />
                                  </div>
                                  <span
                                    className={cn(
                                      "font-medium text-sm flex-1",
                                      isTopicSelected
                                        ? "text-primary"
                                        : "text-foreground"
                                    )}
                                  >
                                    {topic.topicId} - {topic.topicName}
                                  </span>
                                </div>
                              );
                            })
                          )}

                          <Button
                            onClick={handleAddTopic}
                            variant="outline"
                            className="w-full mt-3 border-dashed border-2 gap-2 hover:border-solid"
                          >
                            <Plus className="h-4 w-4" />
                            <span>Add Topic</span>
                          </Button>
                        </div>
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

export default ModuleList;