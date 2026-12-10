export const STAGE_PATTERN = [
  "start",
  "question",
  "question",
  "bonus",
  "question",
  "question",
  "bonus",
  "question",
  "question",
  "boss",
];

/**
 * Returns theme-adaptive league tier metadata from total wins.
 */
export function getLeague(wins = 0) {
  if (wins < 5) {
    return {
      name: "Bronze League",
      shortName: "Bronze",
      prev: 0,
      next: 5,
      ring: "border-amber-200/80 dark:border-amber-500/30 bg-amber-50/75 dark:bg-amber-500/10",
      text: "text-amber-700 dark:text-amber-300",
      icon: "text-amber-600 dark:text-amber-400",
      bar: "from-amber-400 to-orange-500",
    };
  }
  if (wins < 15) {
    return {
      name: "Silver League",
      shortName: "Silver",
      prev: 5,
      next: 15,
      ring: "border-slate-300/80 dark:border-slate-500/40 bg-slate-100/80 dark:bg-slate-400/10",
      text: "text-slate-700 dark:text-slate-200",
      icon: "text-slate-600 dark:text-slate-300",
      bar: "from-slate-400 to-slate-600",
    };
  }
  if (wins < 30) {
    return {
      name: "Gold League",
      shortName: "Gold",
      prev: 15,
      next: 30,
      ring: "border-yellow-300/80 dark:border-yellow-400/35 bg-yellow-50/85 dark:bg-yellow-400/10",
      text: "text-yellow-700 dark:text-yellow-300",
      icon: "text-yellow-600 dark:text-yellow-300",
      bar: "from-yellow-400 to-amber-500",
    };
  }
  return {
    name: "Diamond League",
    shortName: "Diamond",
    prev: 30,
    next: null,
    ring: "border-cyan-300/80 dark:border-cyan-400/35 bg-cyan-50/80 dark:bg-cyan-400/10",
    text: "text-cyan-700 dark:text-cyan-300",
    icon: "text-cyan-600 dark:text-cyan-300",
    bar: "from-cyan-400 to-blue-500",
  };
}

/**
 * Display metadata for a stage node type inside the chapter trail.
 */
export function getStageTypeInfo(type = "question") {
  switch (type) {
    case "start":
      return {
        label: "Chapter Start",
        shortLabel: "Start",
        tone: "sky",
        description: "Kick off this chapter with a warm-up trade challenge.",
      };
    case "bonus":
      return {
        label: "Bonus Node",
        shortLabel: "Bonus",
        tone: "amber",
        description: "Checkpoint stage marking 1/3 and 2/3 chapter progress.",
      };
    case "boss":
      return {
        label: "Chapter Boss",
        shortLabel: "Boss",
        tone: "purple",
        description: "Final 10th-stage milestone to complete this chapter level.",
      };
    default:
      return {
        label: "Stage Challenge",
        shortLabel: "Stage",
        tone: "indigo",
        description: "Solve a verified trade question to advance down the trail.",
      };
  }
}

/**
 * Human-readable topic scope configured by the teacher in BatchGameSettings.
 */
export function getQuestionScopeLabel(activeSettings) {
  const filter = activeSettings?.questionFilter || "all";
  if (filter === "first_year") return "1st Year Syllabus";
  if (filter === "second_year") return "2nd Year Syllabus";
  if (filter === "module") {
    return activeSettings?.selectedModuleName
      ? `Module: ${activeSettings.selectedModuleName}`
      : "Selected Module";
  }
  return "All Trade Modules";
}

/**
 * Builds the 10-stage board data for a given zero-based chapter index.
 */
export function buildChapterStages({
  chapterIndex = 0,
  currentStep = 0,
  baseXpReward = 10,
  baseCoinReward = 5,
  leaderboard = [],
  currentStudentId = null,
}) {
  const stages = [];
  for (let s = 0; s < 10; s++) {
    const globalIndex = chapterIndex * 10 + s;
    const rawType = STAGE_PATTERN[s] || "question";
    const type = chapterIndex > 0 && s === 0 ? "question" : rawType;
    const status =
      globalIndex < currentStep
        ? "completed"
        : globalIndex === currentStep
          ? "active"
          : "locked";

    const classmates = leaderboard.filter(
      (student) => (student.wins || 0) === globalIndex && student.studentId !== currentStudentId
    );

    stages.push({
      globalIndex,
      stageNumber: globalIndex + 1,
      stepInChapter: s + 1,
      type,
      status,
      xpReward: baseXpReward,
      coinReward: baseCoinReward,
      classmates,
      info: getStageTypeInfo(type),
    });
  }
  return stages;
}
