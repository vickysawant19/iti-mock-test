/* eslint-disable react/prop-types */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, animate, motion, useMotionValue } from "framer-motion";
import {
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Compass,
  Flame,
  GripHorizontal,
  Info,
  LayoutGrid,
  Lock,
  MoveHorizontal,
  Play,
  Sparkles,
  Trophy,
  Users,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import InteractiveAvatar from "@/components/components/InteractiveAvatar";
import { COSMETIC_ITEMS, cosmeticsService } from "@/services/gamification/cosmetics.service";
import { buildChapterStages, getQuestionScopeLabel } from "./helpers";

function StageExpandedDetails({
  stage,
  viewingChapter,
  currentStep,
  activeSettings,
  xpBoosterActive,
  onClose,
  onAttemptQuestion,
  onStepStage,
}) {
  if (!stage) return null;

  const isCompleted = stage.status === "completed";
  const isActive = stage.status === "active";
  const isLocked = stage.status === "locked";
  const stagesAhead = Math.max(1, stage.globalIndex - currentStep);
  const streakBonus =
    activeSettings?.streakXpBonus !== undefined
      ? Number(activeSettings.streakXpBonus)
      : 0;
  const scopeLabel = getQuestionScopeLabel(activeSettings);

  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.24, ease: "easeOut" }}
      className="overflow-hidden"
    >
      <div
        className={`rounded-2xl border p-4 space-y-3.5 ${
          isActive
            ? "border-pink-300 dark:border-pink-500/40 bg-pink-50/70 dark:bg-pink-950/25"
            : isCompleted
              ? "border-emerald-300/90 dark:border-emerald-700/60 bg-emerald-50/75 dark:bg-emerald-950/25"
              : "border-slate-200 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-950/70"
        }`}
      >
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-black ${
                  isActive
                    ? "bg-pink-500 text-white"
                    : isCompleted
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-700 text-white dark:bg-slate-800"
                }`}
              >
                Stage #{stage.stageNumber}
              </span>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                {stage.info.label}
              </h4>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  isActive
                    ? "bg-pink-100 text-pink-700 dark:bg-pink-500/20 dark:text-pink-300"
                    : isCompleted
                      ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                      : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                }`}
              >
                {isActive
                  ? "Current Active Stage"
                  : isCompleted
                    ? "Cleared"
                    : `Locked · ${stagesAhead} ${stagesAhead === 1 ? "stage" : "stages"} ahead`}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {stage.info.description}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStepStage(stage.stepInChapter - 2);
              }}
              disabled={stage.stepInChapter <= 1}
              aria-label="Previous stage in chapter"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onStepStage(stage.stepInChapter);
              }}
              disabled={stage.stepInChapter >= 10}
              aria-label="Next stage in chapter"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              aria-label="Collapse stage details"
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900/80 p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Rich Detail Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {/* Rewards */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 p-3 space-y-1.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Stage Rewards
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs font-black">
              <span className="inline-flex items-center gap-1 text-pink-600 dark:text-pink-400">
                <Zap className="w-3.5 h-3.5" />+{xpBoosterActive ? stage.xpReward * 2 : stage.xpReward} XP
              </span>
              <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400">
                <Coins className="w-3.5 h-3.5" />+{stage.coinReward} Coins
              </span>
            </div>
            {streakBonus > 0 && (
              <p className="text-[11px] font-medium text-orange-600 dark:text-orange-400 flex items-center gap-1">
                <Flame className="w-3 h-3 fill-orange-500" />
                +{streakBonus} streak bonus XP eligible
              </p>
            )}
          </div>

          {/* Scope & Chapter Position */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 p-3 space-y-1.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Syllabus &amp; Milestone
            </p>
            <p className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5 truncate">
              <BookOpen className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
              <span className="truncate">{scopeLabel}</span>
            </p>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Chapter {viewingChapter + 1} · Step {stage.stepInChapter} of 10
            </p>
          </div>

          {/* Classmates on this stage */}
          <div className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 p-3 space-y-1.5">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1">
              <Users className="w-3 h-3" />
              Batchmates Here ({stage.classmates.length})
            </p>
            {stage.classmates.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {stage.classmates.slice(0, 4).map((mate) => {
                  const mateCosmetics = cosmeticsService.parseCosmetics(mate);
                  const mateFrame = mateCosmetics.equipped?.frame;
                  return (
                    <span
                      key={mate.studentId}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-bold text-slate-800 dark:text-slate-200 max-w-full"
                    >
                      <span className="relative shrink-0">
                        <InteractiveAvatar
                          src={mate.profileImage}
                          fallbackText={mate.userName?.charAt(0) || "U"}
                          userId={mate.studentId}
                          lastseen={mate.lastseen}
                          showStatus={false}
                          userName={mate.userName}
                          className="h-4 w-4 rounded-full"
                        />
                        {mateFrame && (
                          <span
                            className={`absolute inset-[-1px] rounded-full pointer-events-none ${
                              COSMETIC_ITEMS.find((i) => i.id === mateFrame)?.value || ""
                            }`}
                          />
                        )}
                      </span>
                      <span className="truncate max-w-[80px]">{mate.userName}</span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400">
                        Lv.{mate.level || 1}
                      </span>
                    </span>
                  );
                })}
                {stage.classmates.length > 4 && (
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 self-center">
                    +{stage.classmates.length - 4} more
                  </span>
                )}
              </div>
            ) : (
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                No classmates currently positioned on this stage.
              </p>
            )}
          </div>
        </div>

        {/* Action Row */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-200/70 dark:border-slate-800/80">
          <p className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
            {isCompleted
              ? `Already cleared! Answer at Stage #${currentStep + 1} to keep advancing.`
              : isLocked
                ? `Clear ${stagesAhead} more question stage${stagesAhead === 1 ? "" : "s"} to unlock Stage #${stage.stageNumber}.`
                : "This stage is live — answer now to earn rewards and advance."}
          </p>

          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClose();
              }}
              className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white/80 dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              Collapse
            </button>
            <Button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAttemptQuestion?.();
              }}
              size="sm"
              className="h-9 cursor-pointer rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 px-4 text-xs font-black text-white shadow-sm"
            >
              <Play className="w-3.5 h-3.5 mr-1.5 fill-white" />
              {isActive ? `Play Stage #${stage.stageNumber}` : `Play Active Stage #${currentStep + 1}`}
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export default function ChapterTrailCard({
  currentStep = 0,
  profile,
  stats,
  leaderboard = [],
  currentStudentId,
  baseXpReward = 10,
  baseCoinReward = 5,
  activeSettings,
  xpBoosterActive = false,
  onAttemptQuestion,
}) {
  const activeChapter = Math.floor(currentStep / 10);
  const maxBrowseChapter = Math.max(2, activeChapter + 1);

  const [viewingChapter, setViewingChapter] = useState(activeChapter);
  const [expandedGlobalIndex, setExpandedGlobalIndex] = useState(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 640 : false
  );

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const mq = window.matchMedia("(max-width: 639px)");
    const update = () => setIsMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Tile layout preference: mobile defaults to "drag", larger viewports default to "grid"
  const [tileLayout, setTileLayout] = useState(() => {
    try {
      const saved = localStorage.getItem("gameworld_tile_view");
      if (saved === "drag" || saved === "grid") return saved;
    } catch {
      // ignore storage errors
    }
    if (typeof window !== "undefined") {
      return window.innerWidth < 640 ? "drag" : "grid";
    }
    return "grid";
  });

  const handleLayoutChange = (mode) => {
    setTileLayout(mode);
    try {
      localStorage.setItem("gameworld_tile_view", mode);
    } catch {
      // ignore storage errors
    }
  };

  // Horizontal drag carousel refs & motion value
  const viewportRef = useRef(null);
  const trackRef = useRef(null);
  const isDraggingRef = useRef(false);
  const dragX = useMotionValue(0);
  const [maxDragLeft, setMaxDragLeft] = useState(0);

  const measureDragBounds = useCallback(() => {
    if (!viewportRef.current || !trackRef.current) return;
    const vw = viewportRef.current.clientWidth;
    const tw = trackRef.current.scrollWidth;
    setMaxDragLeft(Math.max(0, tw - vw));
  }, []);

  useEffect(() => {
    if (tileLayout !== "drag") return;
    measureDragBounds();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(measureDragBounds)
        : null;
    if (ro) {
      if (viewportRef.current) ro.observe(viewportRef.current);
      if (trackRef.current) ro.observe(trackRef.current);
    }
    window.addEventListener("resize", measureDragBounds);
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measureDragBounds);
    };
  }, [tileLayout, viewingChapter, measureDragBounds]);

  // Sync automatically when the student advances into a new stage or chapter
  useEffect(() => {
    setViewingChapter(Math.floor(currentStep / 10));
    setExpandedGlobalIndex(null);
  }, [currentStep]);

  const cosmeticsState = cosmeticsService.parseCosmetics(stats);
  const equippedFrame = cosmeticsState.equipped?.frame;
  const frameClass = equippedFrame
    ? COSMETIC_ITEMS.find((item) => item.id === equippedFrame)?.value
    : "";

  const stages = useMemo(
    () =>
      buildChapterStages({
        chapterIndex: viewingChapter,
        currentStep,
        baseXpReward,
        baseCoinReward,
        leaderboard,
        currentStudentId,
      }),
    [viewingChapter, currentStep, baseXpReward, baseCoinReward, leaderboard, currentStudentId]
  );

  // Center active or specific step smoothly inside the drag deck
  const snapDeckToStep = useCallback(
    (stepIndex = 0) => {
      if (!viewportRef.current || !trackRef.current) return;
      const vw = viewportRef.current.clientWidth;
      const tw = trackRef.current.scrollWidth;
      const maxLeft = Math.max(0, tw - vw);
      if (maxLeft === 0) {
        animate(dragX, 0, { type: "spring", stiffness: 260, damping: 28 });
        return;
      }
      const cards = trackRef.current.children;
      const targetCard = cards[stepIndex];
      if (!targetCard) return;
      const idealCenterOffset =
        targetCard.offsetLeft - vw / 2 + targetCard.offsetWidth / 2;
      const clamped = -Math.max(0, Math.min(maxLeft, idealCenterOffset));
      animate(dragX, clamped, { type: "spring", stiffness: 260, damping: 28 });
    },
    [dragX]
  );

  useEffect(() => {
    if (tileLayout !== "drag") return;
    const stepInView =
      viewingChapter === activeChapter ? currentStep % 10 : 0;
    const timer = setTimeout(() => snapDeckToStep(stepInView), 60);
    return () => clearTimeout(timer);
  }, [tileLayout, viewingChapter, activeChapter, currentStep, maxDragLeft, snapDeckToStep]);

  const clearedInChapter = stages.filter((s) => s.status === "completed").length;
  const chapterProgressPct = Math.round((clearedInChapter / 10) * 100);
  const startStageNum = viewingChapter * 10 + 1;
  const endStageNum = startStageNum + 9;
  const stagesToBoss = Math.max(0, endStageNum - currentStep);

  const expandedStage =
    expandedGlobalIndex !== null
      ? stages.find((s) => s.globalIndex === expandedGlobalIndex) || null
      : null;

  const handleTileClick = (stage) => {
    if (isDraggingRef.current) return;

    if (stage.status === "active") {
      onAttemptQuestion?.();
      return;
    }

    setExpandedGlobalIndex((prev) =>
      prev === stage.globalIndex ? null : stage.globalIndex
    );

    if (tileLayout === "drag") {
      snapDeckToStep(stage.stepInChapter - 1);
    }
  };

  const handleStepExpandedStage = (nextStepIdx) => {
    if (nextStepIdx < 0 || nextStepIdx >= stages.length) return;
    const nextStage = stages[nextStepIdx];
    setExpandedGlobalIndex(nextStage.globalIndex);
    if (tileLayout === "drag") {
      snapDeckToStep(nextStepIdx);
    }
  };

  const renderTileCard = (stage, inDragDeck = false) => {
    const isCompleted = stage.status === "completed";
    const isActive = stage.status === "active";
    const isLocked = stage.status === "locked";
    const isExpanded = expandedGlobalIndex === stage.globalIndex;
    const isBoss = stage.type === "boss";
    const isBonus = stage.type === "bonus";

    return (
      <div
        role="button"
        tabIndex={0}
        onClick={() => handleTileClick(stage)}
        onKeyDown={(e) => {
          if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            handleTileClick(stage);
          }
        }}
        aria-expanded={isExpanded}
        aria-label={`Stage ${stage.stageNumber} - ${stage.info.label} - ${stage.status}`}
        className={`group relative flex flex-col justify-between rounded-2xl border p-3 text-left transition-all duration-200 cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/60 active:scale-[0.98] ${
          inDragDeck
            ? "w-[146px] sm:w-[154px] shrink-0 min-h-[134px]"
            : "min-h-[116px] sm:min-h-[124px]"
        } ${
          isActive
            ? "border-2 border-pink-500 bg-gradient-to-br from-pink-50 via-white to-purple-50 dark:from-pink-950/45 dark:via-slate-900 dark:to-purple-950/40 shadow-md shadow-pink-500/15 ring-2 ring-pink-500/20"
            : isCompleted
              ? "border-emerald-200/90 dark:border-emerald-800/60 bg-emerald-50/55 dark:bg-emerald-950/20 hover:border-emerald-300 dark:hover:border-emerald-700"
              : "border-slate-200/80 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-950/45 hover:border-slate-300 dark:hover:border-slate-700"
        } ${
          isExpanded
            ? "ring-2 ring-indigo-500/70 border-indigo-500 dark:border-indigo-400 shadow-md"
            : ""
        }`}
      >
        {/* Top Row: Stage Number + Kind Tag / Active Info Button */}
        <div className="flex items-center justify-between gap-1 w-full">
          <span
            className={`inline-flex items-center rounded-lg px-1.5 py-0.5 text-[11px] font-black tabular-nums ${
              isActive
                ? "bg-pink-500 text-white"
                : isCompleted
                  ? "bg-emerald-600/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                  : "bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-400"
            }`}
          >
            #{stage.stageNumber}
          </span>

          <div className="flex items-center gap-1">
            {(isBoss || isBonus || stage.type === "start") && (
              <span
                className={`rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider ${
                  isBoss
                    ? "bg-purple-100 text-purple-700 dark:bg-purple-500/20 dark:text-purple-300"
                    : isBonus
                      ? "bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300"
                      : "bg-sky-100 text-sky-700 dark:bg-sky-500/20 dark:text-sky-300"
                }`}
              >
                {stage.info.shortLabel}
              </span>
            )}

            {isActive ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setExpandedGlobalIndex((prev) =>
                    prev === stage.globalIndex ? null : stage.globalIndex
                  );
                }}
                aria-label="Inspect active stage details"
                title="Inspect Stage Details"
                className="rounded-md p-1 text-pink-600 dark:text-pink-300 hover:bg-pink-100 dark:hover:bg-pink-500/20 cursor-pointer"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            ) : (
              <span className="text-slate-400 dark:text-slate-500">
                {isExpanded ? (
                  <ChevronUp className="w-3.5 h-3.5 text-indigo-500" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </span>
            )}
          </div>
        </div>

        {/* Center Visual Node */}
        <div className="my-2 flex items-center justify-center">
          {isActive ? (
            <div className="relative">
              <div className="relative rounded-full p-0.5 bg-gradient-to-br from-pink-500 to-purple-600 shadow-sm">
                <InteractiveAvatar
                  src={profile?.profileImage}
                  fallbackText={profile?.userName?.charAt(0) || "U"}
                  userId={profile?.userId}
                  lastseen={profile?.lastseen}
                  showStatus={false}
                  userName={profile?.userName}
                  className="h-10 w-10 rounded-full border-2 border-white dark:border-slate-900"
                />
                {frameClass && (
                  <div
                    className={`absolute inset-[-2px] rounded-full pointer-events-none z-10 ${frameClass}`}
                  />
                )}
              </div>
              <span className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow ring-2 ring-white dark:ring-slate-900 group-hover:scale-110 transition-transform">
                <Play className="h-2.5 w-2.5 fill-white ml-0.5" />
              </span>
            </div>
          ) : isCompleted ? (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500/15 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="h-6 w-6" />
            </div>
          ) : (
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-full border ${
                isBoss
                  ? "border-purple-200 dark:border-purple-800/60 bg-purple-50 dark:bg-purple-950/30 text-purple-500 dark:text-purple-400"
                  : isBonus
                    ? "border-amber-200 dark:border-amber-800/60 bg-amber-50 dark:bg-amber-950/30 text-amber-500 dark:text-amber-400"
                    : "border-slate-200 dark:border-slate-800 bg-white/70 dark:bg-slate-900 text-slate-400 dark:text-slate-500"
              }`}
            >
              {isBoss ? (
                <Trophy className="h-5 w-5" />
              ) : isBonus ? (
                <Sparkles className="h-5 w-5" />
              ) : (
                <Lock className="h-4 w-4" />
              )}
            </div>
          )}
        </div>

        {/* Bottom Status & Classmates */}
        <div className="flex items-center justify-between gap-1 w-full">
          <span
            className={`text-[11px] font-bold truncate ${
              isActive
                ? "text-pink-600 dark:text-pink-400"
                : isCompleted
                  ? "text-emerald-700 dark:text-emerald-300"
                  : "text-slate-500 dark:text-slate-400"
            }`}
          >
            {isActive
              ? "Tap to Play"
              : isCompleted
                ? isExpanded
                  ? "Hide Info"
                  : "Cleared"
                : isLocked
                  ? `+${stage.xpReward} XP`
                  : "Ready"}
          </span>

          {stage.classmates.length > 0 && (
            <div
              className="flex -space-x-1.5 shrink-0"
              title={stage.classmates.map((c) => c.userName).join(", ")}
            >
              {stage.classmates.slice(0, 2).map((mate) => {
                const mateCosmetics = cosmeticsService.parseCosmetics(mate);
                const mateFrame = mateCosmetics.equipped?.frame;
                return (
                  <div key={mate.studentId} className="relative">
                    <InteractiveAvatar
                      src={mate.profileImage}
                      fallbackText={mate.userName?.charAt(0) || "U"}
                      userId={mate.studentId}
                      lastseen={mate.lastseen}
                      showStatus={false}
                      userName={mate.userName}
                      className="h-5 w-5 rounded-full border border-white dark:border-slate-900"
                    />
                    {mateFrame && (
                      <div
                        className={`absolute inset-[-1px] rounded-full pointer-events-none ${
                          COSMETIC_ITEMS.find((i) => i.id === mateFrame)?.value || ""
                        }`}
                      />
                    )}
                  </div>
                );
              })}
              {stage.classmates.length > 2 && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 dark:bg-slate-800 border border-white dark:border-slate-900 text-[9px] font-black text-slate-700 dark:text-slate-300">
                  +{stage.classmates.length - 2}
                </span>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800/85 bg-white/85 dark:bg-slate-900/75 backdrop-blur-xl p-4 sm:p-5 shadow-sm space-y-4">
      {/* Chapter Header & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-500/15 border border-indigo-200/70 dark:border-indigo-500/25 px-2.5 py-1 text-xs font-extrabold text-indigo-700 dark:text-indigo-300">
              <Compass className="w-3.5 h-3.5" />
              Chapter {viewingChapter + 1}
            </span>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
              Stages {startStageNum}–{endStageNum}
            </h3>
            <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
              · {clearedInChapter}/10 Cleared
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Tap any previous stage tile to expand its full details.
          </p>
        </div>

        {/* Layout Mode Toggle (Drag Deck vs Grid) + Chapter Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          {/* View Toggle */}
          <div
            role="group"
            aria-label="Tile layout mode"
            className="inline-flex items-center rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/70 p-0.5"
          >
            <button
              type="button"
              onClick={() => handleLayoutChange("drag")}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                tileLayout === "drag"
                  ? "bg-white dark:bg-slate-900 text-pink-600 dark:text-pink-400 shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <MoveHorizontal className="w-3.5 h-3.5" />
              Drag
            </button>
            <button
              type="button"
              onClick={() => handleLayoutChange("grid")}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors ${
                tileLayout === "grid"
                  ? "bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-2xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Grid
            </button>
          </div>

          {viewingChapter !== activeChapter && (
            <button
              type="button"
              onClick={() => {
                setViewingChapter(activeChapter);
                setExpandedGlobalIndex(null);
              }}
              className="rounded-xl bg-pink-50 dark:bg-pink-500/15 border border-pink-200 dark:border-pink-500/30 px-2.5 py-1.5 text-[11px] font-bold text-pink-600 dark:text-pink-300 hover:bg-pink-100 dark:hover:bg-pink-500/25 transition-colors cursor-pointer"
            >
              Active Stage
            </button>
          )}

          {/* Chapter Switcher */}
          <div className="inline-flex items-center rounded-xl border border-slate-200/90 dark:border-slate-700/80 bg-slate-50/90 dark:bg-slate-800/70 p-0.5">
            <button
              type="button"
              onClick={() => {
                setViewingChapter((c) => Math.max(0, c - 1));
                setExpandedGlobalIndex(null);
              }}
              disabled={viewingChapter <= 0}
              aria-label="Previous chapter"
              className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 text-[11px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
              {viewingChapter + 1} / {maxBrowseChapter + 1}
            </span>
            <button
              type="button"
              onClick={() => {
                setViewingChapter((c) => Math.min(maxBrowseChapter, c + 1));
                setExpandedGlobalIndex(null);
              }}
              disabled={viewingChapter >= maxBrowseChapter}
              aria-label="Next chapter"
              className="rounded-lg p-1.5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-700 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Chapter Progress Bar + Boss Distance */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          <span>
            {viewingChapter === activeChapter
              ? stagesToBoss <= 1
                ? "Boss Stage active!"
                : `${stagesToBoss} stages to Chapter Boss (#${endStageNum})`
              : viewingChapter < activeChapter
                ? "All 10 stages in this chapter cleared"
                : `Unlocks after clearing Stage #${startStageNum - 1}`}
          </span>
          <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
            {chapterProgressPct}%
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${chapterProgressPct}%` }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-indigo-500"
          />
        </div>
      </div>

      {/* ── TILE VIEWPORT: DRAG DECK OR GRID ── */}
      {tileLayout === "drag" ? (
        <div className="space-y-2.5">
          {/* Drag hint & quick snap */}
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <GripHorizontal className="w-3.5 h-3.5 text-pink-500" />
              Drag tiles horizontally to browse
            </span>
            {viewingChapter === activeChapter && (
              <button
                type="button"
                onClick={() => snapDeckToStep(currentStep % 10)}
                className="text-pink-600 dark:text-pink-400 font-bold hover:underline cursor-pointer"
              >
                Center Active (#{currentStep + 1})
              </button>
            )}
          </div>

          {/* Horizontal Draggable Deck */}
          <div
            ref={viewportRef}
            className="relative overflow-hidden rounded-2xl border border-slate-200/70 dark:border-slate-800/80 bg-slate-50/60 dark:bg-slate-950/35 p-2.5 touch-pan-y"
          >
            <motion.div
              ref={trackRef}
              drag="x"
              dragDirectionLock
              dragConstraints={{ left: -maxDragLeft, right: 0 }}
              dragElastic={0.14}
              dragMomentum={true}
              style={{ x: dragX }}
              onDragStart={() => {
                isDraggingRef.current = true;
              }}
              onDragEnd={() => {
                setTimeout(() => {
                  isDraggingRef.current = false;
                }, 140);
              }}
              className="flex gap-2.5 cursor-grab active:cursor-grabbing w-max"
            >
              {stages.map((stage) => (
                <div key={stage.globalIndex}>{renderTileCard(stage, true)}</div>
              ))}
            </motion.div>
          </div>

          {/* Stage Quick-Jump Mini Dots */}
          <div className="flex items-center justify-center gap-1 flex-wrap pt-0.5">
            {stages.map((stage) => {
              const isSelectedOrExpanded = expandedGlobalIndex === stage.globalIndex;
              const isStageActive = stage.status === "active";
              const isStageDone = stage.status === "completed";
              return (
                <button
                  key={stage.globalIndex}
                  type="button"
                  onClick={() => {
                    snapDeckToStep(stage.stepInChapter - 1);
                    if (!isStageActive) {
                      setExpandedGlobalIndex((prev) =>
                        prev === stage.globalIndex ? null : stage.globalIndex
                      );
                    }
                  }}
                  aria-label={`Jump to stage ${stage.stageNumber}`}
                  className={`h-6 min-w-[24px] px-1.5 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                    isSelectedOrExpanded
                      ? "bg-indigo-600 text-white shadow-xs"
                      : isStageActive
                        ? "bg-pink-500 text-white shadow-xs"
                        : isStageDone
                          ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300"
                          : "bg-slate-200/70 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                  }`}
                >
                  {stage.stageNumber}
                </button>
              );
            })}
          </div>
        </div>
      ) : (
        /* Grid Layout with horizontal chapter swipe support on mobile */
        <motion.div
          drag={isMobile ? "x" : false}
          dragDirectionLock
          dragConstraints={{ left: 0, right: 0 }}
          dragElastic={0.12}
          dragSnapToOrigin
          onDragStart={() => {
            isDraggingRef.current = true;
          }}
          onDragEnd={(_, info) => {
            if (info.offset.x < -75 && viewingChapter < maxBrowseChapter) {
              setViewingChapter((c) => Math.min(maxBrowseChapter, c + 1));
              setExpandedGlobalIndex(null);
            } else if (info.offset.x > 75 && viewingChapter > 0) {
              setViewingChapter((c) => Math.max(0, c - 1));
              setExpandedGlobalIndex(null);
            }
            setTimeout(() => {
              isDraggingRef.current = false;
            }, 140);
          }}
          className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 sm:gap-3 touch-pan-y"
        >
          {stages.map((stage) => {
            const isExpanded = expandedGlobalIndex === stage.globalIndex;
            return (
              <div
                key={stage.globalIndex}
                className={isExpanded ? "col-span-2 sm:col-span-5 space-y-2.5" : ""}
              >
                {renderTileCard(stage, false)}

                {/* Inline Full Details Expansion inside Grid */}
                <AnimatePresence>
                  {isExpanded && (
                    <StageExpandedDetails
                      stage={stage}
                      viewingChapter={viewingChapter}
                      currentStep={currentStep}
                      activeSettings={activeSettings}
                      xpBoosterActive={xpBoosterActive}
                      onClose={() => setExpandedGlobalIndex(null)}
                      onAttemptQuestion={onAttemptQuestion}
                      onStepStage={handleStepExpandedStage}
                    />
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </motion.div>
      )}

      {/* Full Details Expansion underneath Drag Deck */}
      <AnimatePresence>
        {tileLayout === "drag" && expandedStage && (
          <StageExpandedDetails
            stage={expandedStage}
            viewingChapter={viewingChapter}
            currentStep={currentStep}
            activeSettings={activeSettings}
            xpBoosterActive={xpBoosterActive}
            onClose={() => setExpandedGlobalIndex(null)}
            onAttemptQuestion={onAttemptQuestion}
            onStepStage={handleStepExpandedStage}
          />
        )}
      </AnimatePresence>
    </section>
  );
}
