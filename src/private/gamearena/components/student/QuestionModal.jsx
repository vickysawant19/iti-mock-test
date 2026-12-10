/* eslint-disable react/prop-types */
import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Loader2,
  Award,
  XCircle,
  CheckCircle2,
  ArrowRight,
  Sparkles,
  X,
  Flame,
  Clock,
  ZoomIn,
  Coins,
  Zap,
  HelpCircle,
  AlertTriangle,
  SkipForward,
  Check,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { gameService } from "@/services/gamification/game.service";
import { resolveQuestion } from "@/utils/questionV2Helper";
import {
  questionSlideVariants,
  optionsListVariants,
  optionCardVariants,
  springSnappy,
} from "@/private/mocktest/StartMockTest/motionVariants";

function useIsMobile(breakpoint = 768) {
  const [isMobile, setIsMobile] = useState(
    typeof window !== "undefined" ? window.innerWidth < breakpoint : true
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
    const handler = (e) => setIsMobile(e.matches);
    handler(mq);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [breakpoint]);
  return isMobile;
}

const OPTION_LETTERS = ["A", "B", "C", "D"];

const CONFIDENCE_OPTIONS = [
  { level: "low", label: "Unsure" },
  { level: "medium", label: "Pretty Sure" },
  { level: "high", label: "100% Sure" },
];

export default function QuestionModal({
  isOpen,
  onClose,
  tradeId,
  batchId,
  activeSettings,
  onAnswerSubmit,
  stats,
}) {
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [selectedOption, setSelectedOption] = useState(null);
  const [submitted, setSubmitted] = useState(false);
  const [gradingResult, setGradingResult] = useState(null);
  const [shake, setShake] = useState(false);
  const [isFiftyFiftyUsed, setIsFiftyFiftyUsed] = useState(false);
  const [eliminatedOptions, setEliminatedOptions] = useState([]);
  const [questionCounter, setQuestionCounter] = useState(0);

  // V2 card & UX controls
  const [langMode, setLangMode] = useState("bilingual");
  const [zoomedImage, setZoomedImage] = useState(null);
  const [timeLeft, setTimeLeft] = useState(30);
  const [confidence, setConfidence] = useState(null);
  const [sessionCombo, setSessionCombo] = useState(() => {
    try {
      return parseInt(localStorage.getItem("session_combo") || "0", 10) || 0;
    } catch {
      return 0;
    }
  });

  const timerRef = useRef(null);
  const isMobile = useIsMobile();

  // Compute expected rewards from activeSettings (fallback to standard 10 XP / 5 Coins)
  const baseXp =
    activeSettings?.correctAnswerXp !== undefined
      ? Number(activeSettings.correctAnswerXp)
      : 10;
  const baseCoins =
    activeSettings?.correctAnswerCoins !== undefined
      ? Number(activeSettings.correctAnswerCoins)
      : 5;
  const previewXp = isFiftyFiftyUsed ? Math.max(1, Math.round(baseXp / 2)) : baseXp;

  // Resolve Schema V1/V2 question content (bilingual, images, options, explanations)
  const resolved = useMemo(
    () => resolveQuestion(question, langMode),
    [question, langMode]
  );

  // Fetch next question
  const fetchNextQuestion = useCallback(async () => {
    if (!tradeId) return;
    setLoading(true);
    setQuestion(null);
    setSelectedOption(null);
    setSubmitted(false);
    setGradingResult(null);
    setShake(false);
    setIsFiftyFiftyUsed(false);
    setEliminatedOptions([]);
    setZoomedImage(null);
    setTimeLeft(30);
    setConfidence(null);

    try {
      const settings =
        activeSettings ||
        (batchId ? await gameService.getBatchGameSettings(batchId) : undefined);
      const q = await gameService.getRandomQuestion(tradeId, settings);
      setQuestion(q);
      setQuestionCounter((c) => c + 1);
    } catch (err) {
      console.error("[QuestionModal] Failed to load question:", err);
    } finally {
      setLoading(false);
    }
  }, [tradeId, batchId, activeSettings]);

  // Load initial question on open
  useEffect(() => {
    if (isOpen && tradeId) {
      fetchNextQuestion();
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, tradeId, batchId, fetchNextQuestion]);

  // 30-second pace countdown bar (non-punitive when it hits 0)
  useEffect(() => {
    if (isOpen && !loading && question && !resolved.isMissing && !submitted) {
      setTimeLeft(30);
      if (timerRef.current) clearInterval(timerRef.current);

      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isOpen, loading, question, resolved.isMissing, submitted]);

  const isDifficult = useMemo(() => {
    if (!question) return false;
    const text = (resolved.questionEnglish || resolved.questionRaw || "").toLowerCase();
    return (
      text.length > 110 ||
      text.includes("calculate") ||
      text.includes("formula") ||
      text.includes("convert") ||
      text.includes("what is the value") ||
      text.includes("resistance") ||
      text.includes("voltage") ||
      text.includes("current")
    );
  }, [question, resolved]);

  const handleSelect = useCallback(
    (idx) => {
      if (submitted || eliminatedOptions.includes(idx)) return;
      setSelectedOption(idx);
    },
    [submitted, eliminatedOptions]
  );

  const handleFiftyFifty = useCallback(() => {
    if (isFiftyFiftyUsed || submitted || !question || resolved.options.length < 3) return;

    const correctLetter = resolved.correctAnswer || question.correctAnswer;
    const correctIdx = OPTION_LETTERS.indexOf(correctLetter);
    const incorrectIndexes = resolved.options
      .map((_, i) => i)
      .filter((idx) => idx !== correctIdx);
    const shuffled = [...incorrectIndexes].sort(() => 0.5 - Math.random());
    const toEliminate = shuffled.slice(0, Math.min(2, incorrectIndexes.length));

    setIsFiftyFiftyUsed(true);
    setEliminatedOptions(toEliminate);

    if (selectedOption !== null && toEliminate.includes(selectedOption)) {
      setSelectedOption(null);
    }
  }, [isFiftyFiftyUsed, submitted, question, resolved, selectedOption]);

  const handleSubmit = useCallback(async () => {
    if (selectedOption === null || submitted || !question) return;
    if (timerRef.current) clearInterval(timerRef.current);

    const selectedLetter = OPTION_LETTERS[selectedOption];
    const correctLetter = resolved.correctAnswer || question.correctAnswer;
    const isCorrect = selectedLetter === correctLetter;

    setSubmitted(true);

    if (isCorrect) {
      const newCombo = sessionCombo + 1;
      setSessionCombo(newCombo);
      try {
        localStorage.setItem("session_combo", newCombo.toString());
      } catch {
        // Ignore storage errors
      }
    } else {
      setSessionCombo(0);
      try {
        localStorage.setItem("session_combo", "0");
      } catch {
        // Ignore storage errors
      }
      setShake(true);
      setTimeout(() => setShake(false), 500);
    }

    try {
      const res = await onAnswerSubmit(isCorrect, isFiftyFiftyUsed);
      setGradingResult({
        isCorrect,
        xpGained:
          res?.xpGained !== undefined
            ? res.xpGained
            : isCorrect
            ? previewXp
            : -3,
        coinsGained:
          res?.coinsGained !== undefined
            ? res.coinsGained
            : isCorrect
            ? baseCoins
            : 0,
        streakBonus: res?.streakBonus || 0,
        levelUp: res?.levelUp || false,
      });
    } catch (err) {
      console.error("[QuestionModal] submit failed:", err);
      setGradingResult({
        isCorrect,
        xpGained: isCorrect ? previewXp : -3,
        coinsGained: isCorrect ? baseCoins : 0,
        streakBonus: 0,
        levelUp: false,
      });
    }
  }, [
    selectedOption,
    submitted,
    question,
    resolved.correctAnswer,
    sessionCombo,
    onAnswerSubmit,
    isFiftyFiftyUsed,
    previewXp,
    baseCoins,
  ]);

  const handleClose = useCallback(() => {
    if (zoomedImage) {
      setZoomedImage(null);
      return;
    }
    if (submitted) return;
    onClose();
  }, [zoomedImage, submitted, onClose]);

  // Keyboard shortcuts (1-4 / A-D select, Enter submits or advances, Escape closes)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
        return;
      }
      if (loading || !question || resolved.isMissing || zoomedImage) return;

      const key = e.key.toUpperCase();
      if (!submitted) {
        const numIdx = ["1", "2", "3", "4"].indexOf(key);
        const letterIdx = OPTION_LETTERS.indexOf(key);
        const pickIdx = numIdx !== -1 ? numIdx : letterIdx;
        if (pickIdx !== -1 && pickIdx < resolved.options.length) {
          e.preventDefault();
          handleSelect(pickIdx);
        } else if (e.key === "Enter" && selectedOption !== null) {
          e.preventDefault();
          handleSubmit();
        }
      } else if (e.key === "Enter") {
        e.preventDefault();
        fetchNextQuestion();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    isOpen,
    loading,
    question,
    resolved.isMissing,
    resolved.options.length,
    zoomedImage,
    submitted,
    selectedOption,
    handleClose,
    handleSelect,
    handleSubmit,
    fetchNextQuestion,
  ]);

  if (!isOpen) return null;

  const renderConfetti = () => {
    const colors = ["#ec4899", "#a855f7", "#3b82f6", "#eab308", "#10b981"];
    return Array.from({ length: 32 }).map((_, i) => {
      const color = colors[i % colors.length];
      const randomX = (Math.random() - 0.5) * 280;
      const randomY = -80 - Math.random() * 220;
      return (
        <motion.div
          key={i}
          initial={{ x: 0, y: 0, scale: 0, opacity: 1 }}
          animate={{
            x: randomX,
            y: randomY,
            scale: [0, 1, 0.8, 0],
            rotate: Math.random() * 360,
          }}
          transition={{ duration: 1.3, ease: "easeOut" }}
          style={{
            position: "absolute",
            width: "8px",
            height: "8px",
            borderRadius: i % 2 === 0 ? "50%" : "2px",
            backgroundColor: color,
            zIndex: 100,
          }}
        />
      );
    });
  };

  const sheetVariants = isMobile
    ? { initial: { y: "100%" }, animate: { y: 0 }, exit: { y: "100%" } }
    : {
        initial: { y: 20, opacity: 0, scale: 0.96 },
        animate: { y: 0, opacity: 1, scale: 1 },
        exit: { y: 20, opacity: 0, scale: 0.96 },
      };

  const stageStep = ((stats?.wins || 0) % 10) + 1;
  const correctLetter = resolved.correctAnswer || question?.correctAnswer;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center md:items-center md:p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleClose}
        className="absolute inset-0 bg-slate-950/75 backdrop-blur-md"
      />

      {/* Responsive Bottom Sheet (Mobile) / Centered Challenge Card (Desktop) */}
      <AnimatePresence>
        <motion.div
          key="question-modal"
          initial={sheetVariants.initial}
          animate={{
            ...sheetVariants.animate,
            x: shake ? [0, -10, 10, -10, 10, 0] : 0,
          }}
          exit={sheetVariants.exit}
          transition={{
            default: { type: "spring", damping: 30, stiffness: 320 },
            x: { duration: 0.45, ease: "easeInOut" },
          }}
          className={[
            "relative z-10 flex w-full flex-col overflow-hidden shadow-2xl",
            "bg-white text-slate-900 border border-slate-200 dark:bg-slate-900 dark:text-slate-100 dark:border-slate-800",
            "max-h-[94dvh] rounded-t-3xl md:max-h-[88vh] md:max-w-2xl md:rounded-3xl",
          ].join(" ")}
        >
          {/* Mobile Pull Bar */}
          <div className="flex justify-center pt-2.5 pb-1 md:hidden shrink-0">
            <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-slate-700" />
          </div>

          {/* Confetti on hard correct answer */}
          {submitted && gradingResult?.isCorrect && isDifficult && (
            <div className="pointer-events-none absolute left-1/2 top-1/3 z-50">
              {renderConfetti()}
            </div>
          )}

          {/* ── Top Challenge Header ── */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200/80 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-950/40 px-4 sm:px-6 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-pink-500 to-purple-600 text-white shadow-sm">
                <Award className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm font-black tracking-tight text-slate-900 dark:text-white">
                    Stage Challenge
                  </span>
                  <span className="inline-flex items-center rounded-full bg-slate-200/80 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-700 dark:text-slate-300">
                    {stageStep} / 10
                  </span>
                  {resolved.schemaVersion === 2 && !loading && question && (
                    <span className="hidden sm:inline-flex items-center rounded-full bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800 px-2 py-0.5 text-[10px] font-bold text-indigo-700 dark:text-indigo-300">
                      V2 {resolved.isBilingual ? "Bilingual" : resolved.languageType}
                    </span>
                  )}
                </div>
                {question && !loading && (
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-2 mt-0.5">
                    <span className="inline-flex items-center gap-0.5 text-pink-600 dark:text-pink-400">
                      <Zap className="w-3 h-3" /> +{previewXp} XP
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400">
                      <Coins className="w-3 h-3" /> +{baseCoins}
                    </span>
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Session Combo Streak */}
              {sessionCombo > 0 && (
                <motion.span
                  animate={{ scale: [1, 1.12, 1] }}
                  transition={{ duration: 0.4 }}
                  className="inline-flex items-center gap-1 rounded-full bg-orange-500/15 border border-orange-500/30 px-2.5 py-1 text-[11px] font-black text-orange-600 dark:text-orange-400"
                  title="Session Combo Streak"
                >
                  <Flame className="h-3.5 w-3.5 fill-orange-500 text-orange-500" />
                  x{sessionCombo}
                </motion.span>
              )}

              {/* Bilingual Switcher (V2 Questions) */}
              {resolved.isBilingual && !loading && (
                <div className="flex items-center bg-slate-200/80 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-300/70 dark:border-slate-700 relative">
                  {[
                    { id: "bilingual", label: "Both" },
                    { id: "english", label: "EN" },
                    { id: "marathi", label: "मराठी" },
                  ].map((mode) => {
                    const active = langMode === mode.id;
                    return (
                      <button
                        key={mode.id}
                        type="button"
                        onClick={() => setLangMode(mode.id)}
                        className={`relative px-2 py-1 rounded-lg text-[10px] sm:text-[11px] font-bold transition-colors z-10 cursor-pointer ${
                          active
                            ? "text-white"
                            : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="gameQuestionLangPill"
                            transition={springSnappy}
                            className="absolute inset-0 bg-indigo-600 rounded-lg -z-10 shadow-sm"
                          />
                        )}
                        {mode.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Close button (hidden once submitted so student picks Continue or Next) */}
              {!submitted && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close challenge"
                  className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
                >
                  <X className="h-5 w-5" />
                </button>
              )}
            </div>
          </div>

          {/* ── Smooth Countdown Pace Strip ── */}
          {!loading && question && !resolved.isMissing && !submitted && (
            <div className="shrink-0 px-4 sm:px-6 pt-3 pb-1 flex items-center gap-3">
              <div className="relative flex-1 h-2 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <motion.div
                  initial={{ width: "100%" }}
                  animate={{ width: `${(timeLeft / 30) * 100}%` }}
                  transition={{ duration: 0.9, ease: "linear" }}
                  className={`h-full rounded-full transition-colors ${
                    timeLeft <= 8
                      ? "bg-rose-500 animate-pulse"
                      : timeLeft <= 16
                      ? "bg-amber-500"
                      : "bg-emerald-500"
                  }`}
                />
              </div>
              <span
                className={`inline-flex items-center gap-1 text-xs font-black tabular-nums shrink-0 ${
                  timeLeft === 0
                    ? "text-slate-400 dark:text-slate-500"
                    : timeLeft <= 8
                    ? "text-rose-500"
                    : timeLeft <= 16
                    ? "text-amber-500"
                    : "text-emerald-600 dark:text-emerald-400"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                {timeLeft > 0 ? `${timeLeft}s` : "Free pace"}
              </span>
            </div>
          )}

          {/* ── Scrollable Body ── */}
          <div className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6 py-4 modal-scrollbar">
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16">
                <Loader2 className="h-10 w-10 animate-spin text-pink-500" />
                <p className="text-sm font-bold text-slate-600 dark:text-slate-300">
                  Loading next challenge question...
                </p>
              </div>
            ) : !question ? (
              <div className="flex flex-col items-center justify-center py-12 text-center space-y-3">
                <div className="w-14 h-14 rounded-2xl bg-rose-50 dark:bg-rose-950/40 flex items-center justify-center">
                  <XCircle className="h-8 w-8 text-rose-500" />
                </div>
                <div>
                  <p className="text-base font-bold text-slate-900 dark:text-white">
                    No questions found
                  </p>
                  <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                    Your trade doesn&apos;t have matching theory questions loaded yet. Ask your instructor to check the Question Bank settings.
                  </p>
                </div>
                <Button
                  onClick={onClose}
                  className="mt-2 rounded-xl bg-slate-900 dark:bg-slate-800 text-white px-6 cursor-pointer"
                >
                  Back to Arena
                </Button>
              </div>
            ) : resolved.isMissing ? (
              <div className="p-6 my-4 rounded-2xl border-2 border-dashed border-rose-200 dark:border-rose-900/60 bg-rose-50/50 dark:bg-rose-950/20 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-rose-100 dark:bg-rose-900/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                  <AlertTriangle className="w-6 h-6" />
                </div>
                <h4 className="text-base font-bold text-slate-900 dark:text-white">
                  Question Unavailable
                </h4>
                <p className="text-xs text-slate-600 dark:text-slate-400 max-w-sm mx-auto">
                  {resolved.missingReason || "This question record has missing text or options."}
                </p>
                <div className="pt-2 flex justify-center gap-2">
                  <Button variant="outline" onClick={onClose} className="rounded-xl cursor-pointer">
                    Close
                  </Button>
                  <Button
                    onClick={fetchNextQuestion}
                    className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white cursor-pointer"
                  >
                    <SkipForward className="w-4 h-4 mr-1.5" /> Skip &amp; Load Another
                  </Button>
                </div>
              </div>
            ) : (
              <AnimatePresence mode="wait">
                <motion.div
                  key={`${resolved.questionId || questionCounter}`}
                  variants={questionSlideVariants}
                  initial="enter"
                  animate="center"
                  exit="exit"
                  className="space-y-4"
                >
                  {/* Meta Chips + 50:50 Lifeline */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      {isDifficult && (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 px-2 py-1 text-[11px] font-bold text-rose-600 dark:text-rose-400">
                          <Flame className="w-3.5 h-3.5" /> Hard Question
                        </span>
                      )}
                      {question.year && (
                        <span className="inline-flex items-center rounded-lg bg-slate-100 dark:bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
                          Year: {question.year}
                        </span>
                      )}
                    </div>

                    {!submitted && (
                      <button
                        type="button"
                        onClick={handleFiftyFifty}
                        disabled={isFiftyFiftyUsed || resolved.options.length < 3}
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition-all active:scale-95 ${
                          isFiftyFiftyUsed
                            ? "border-purple-300/60 dark:border-purple-800/50 bg-purple-50 dark:bg-purple-950/30 text-purple-500/70 cursor-default"
                            : "border-purple-300 dark:border-purple-500/40 bg-purple-50 hover:bg-purple-100 dark:bg-purple-600/20 dark:hover:bg-purple-600/30 text-purple-700 dark:text-purple-300 cursor-pointer shadow-xs"
                        }`}
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {isFiftyFiftyUsed ? "50:50 Active (−50% XP)" : "Use 50:50 (−50% XP)"}
                      </button>
                    )}
                  </div>

                  {/* V2 Prompt Card (English + Marathi) */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 p-4 sm:p-5 space-y-3 shadow-xs">
                    {(langMode === "english" ||
                      langMode === "bilingual" ||
                      !resolved.questionMarathi) && (
                      <p className="text-sm sm:text-base font-bold leading-relaxed text-slate-900 dark:text-slate-100 select-text">
                        {resolved.questionEnglish || resolved.questionRaw}
                      </p>
                    )}

                    {(langMode === "marathi" ||
                      (langMode === "bilingual" && resolved.questionMarathi)) && (
                      <div
                        className={
                          resolved.isBilingual && langMode === "bilingual"
                            ? "pt-2.5 border-t border-slate-200/80 dark:border-slate-800"
                            : ""
                        }
                      >
                        {resolved.isBilingual && langMode === "bilingual" && (
                          <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 px-1.5 py-0.5 rounded mb-1">
                            मराठी
                          </span>
                        )}
                        <p className="text-sm sm:text-base font-semibold leading-relaxed text-slate-700 dark:text-slate-200 select-text font-serif">
                          {resolved.questionMarathi}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* V1/V2 Question Images */}
                  {resolved.images.length > 0 && (
                    <div className="flex flex-wrap gap-3">
                      {resolved.images.map((img, idx) => (
                        <motion.button
                          type="button"
                          key={img.id || idx}
                          whileHover={{ scale: 1.015 }}
                          onClick={() => setZoomedImage(img.url)}
                          className="relative group cursor-zoom-in rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-2 shadow-xs"
                        >
                          <img
                            src={img.url}
                            alt={img.name || `Diagram ${idx + 1}`}
                            className="rounded-lg max-h-56 object-contain bg-slate-50 dark:bg-slate-900"
                            loading="lazy"
                          />
                          <div className="absolute inset-0 bg-slate-900/25 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                            <ZoomIn className="w-6 h-6 text-white drop-shadow" />
                          </div>
                        </motion.button>
                      ))}
                    </div>
                  )}

                  {/* Staggered MCQ Options */}
                  <motion.div
                    variants={optionsListVariants}
                    initial="hidden"
                    animate="visible"
                    className="space-y-2.5"
                  >
                    {resolved.options.map((option, idx) => {
                      const letter = option.letter;
                      const isSelected = selectedOption === idx;
                      const isCorrectAnswer = letter === correctLetter;
                      const isEliminated = eliminatedOptions.includes(idx);

                      let cardClass =
                        "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950/40 hover:border-indigo-400 dark:hover:border-indigo-600 hover:bg-indigo-50/40 dark:hover:bg-indigo-950/20";
                      let badgeClass =
                        "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700";
                      let statusIcon = null;

                      if (isEliminated) {
                        cardClass =
                          "border-slate-100 dark:border-slate-800/40 bg-slate-50/40 dark:bg-slate-950/10 opacity-35 cursor-not-allowed";
                        badgeClass =
                          "bg-slate-100 dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-800";
                      } else if (submitted) {
                        if (isCorrectAnswer) {
                          cardClass =
                            "border-emerald-500 bg-emerald-50/90 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200 shadow-xs";
                          badgeClass =
                            "bg-emerald-500 border-emerald-500 text-white";
                          statusIcon = (
                            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-500" />
                          );
                        } else if (isSelected) {
                          cardClass =
                            "border-rose-500 bg-rose-50/90 dark:bg-rose-500/10 text-rose-900 dark:text-rose-200";
                          badgeClass =
                            "bg-rose-500 border-rose-500 text-white";
                          statusIcon = (
                            <XCircle className="h-5 w-5 shrink-0 text-rose-500" />
                          );
                        } else {
                          cardClass =
                            "border-slate-200/70 dark:border-slate-800/60 opacity-55";
                        }
                      } else if (isSelected) {
                        cardClass =
                          "border-pink-500 bg-pink-50/80 dark:bg-pink-500/10 ring-1 ring-pink-500/30 shadow-xs";
                        badgeClass =
                          "bg-gradient-to-br from-pink-500 to-purple-600 border-transparent text-white";
                        statusIcon = (
                          <Check className="h-4 w-4 shrink-0 text-pink-500" />
                        );
                      }

                      return (
                        <motion.button
                          type="button"
                          key={option.index}
                          variants={optionCardVariants}
                          disabled={submitted || isEliminated}
                          onClick={() => handleSelect(idx)}
                          className={`flex w-full min-h-[54px] cursor-pointer items-start gap-3 rounded-2xl border-2 p-3.5 text-left transition-all active:scale-[0.99] ${cardClass}`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-xs font-black transition-all ${badgeClass}`}
                          >
                            {letter}
                          </span>

                          <div className="min-w-0 flex-1 space-y-1">
                            {isEliminated ? (
                              <span className="text-xs italic text-slate-400">
                                Eliminated by 50:50 lifeline
                              </span>
                            ) : (
                              <>
                                {(langMode === "english" ||
                                  langMode === "bilingual" ||
                                  !option.marathi) && (
                                  <p className="text-sm font-semibold leading-snug text-slate-800 dark:text-slate-100 break-words">
                                    {option.english || option.raw}
                                  </p>
                                )}
                                {(langMode === "marathi" ||
                                  (langMode === "bilingual" && option.marathi)) && (
                                  <p className="text-xs sm:text-sm font-medium leading-snug text-slate-600 dark:text-slate-300 font-serif break-words">
                                    {option.marathi}
                                  </p>
                                )}
                                {option.imageUrl && (
                                  <div className="pt-1.5">
                                    <img
                                      src={option.imageUrl}
                                      alt={`Option ${letter}`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setZoomedImage(option.imageUrl);
                                      }}
                                      className="max-h-32 rounded-lg border border-slate-200 dark:border-slate-700 object-contain bg-white dark:bg-slate-900 cursor-zoom-in"
                                      loading="lazy"
                                    />
                                  </div>
                                )}
                              </>
                            )}
                          </div>

                          <div className="self-center">{statusIcon}</div>
                        </motion.button>
                      );
                    })}
                  </motion.div>

                  {/* Optional Quick Confidence Check */}
                  {selectedOption !== null && !submitted && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/40 p-3 flex flex-col sm:flex-row items-center justify-between gap-2.5"
                    >
                      <span className="text-xs font-bold text-slate-600 dark:text-slate-400 flex items-center gap-1.5">
                        <HelpCircle className="w-3.5 h-3.5 text-pink-500" />
                        Confidence level (optional):
                      </span>
                      <div className="flex items-center gap-2">
                        {CONFIDENCE_OPTIONS.map((item) => (
                          <button
                            key={item.level}
                            type="button"
                            onClick={() =>
                              setConfidence((prev) =>
                                prev === item.level ? null : item.level
                              )
                            }
                            className={`px-3 py-1.5 rounded-xl border text-xs font-bold transition-all cursor-pointer active:scale-95 ${
                              confidence === item.level
                                ? "bg-pink-500 border-pink-500 text-white shadow-xs"
                                : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-pink-400"
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}

                  {/* Result & Reward Feedback */}
                  <AnimatePresence>
                    {submitted && gradingResult && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={`rounded-2xl border p-4 text-center space-y-1.5 ${
                          gradingResult.isCorrect
                            ? "border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-900 dark:text-emerald-200"
                            : "border-rose-500/40 bg-rose-50 dark:bg-rose-500/10 text-rose-900 dark:text-rose-200"
                        }`}
                      >
                        {gradingResult.isCorrect ? (
                          <>
                            <p className="text-base font-black flex items-center justify-center gap-1.5">
                              <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                              Correct Answer!
                            </p>
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              Earned{" "}
                              <span className="text-emerald-600 dark:text-emerald-400 font-black">
                                +{gradingResult.xpGained} XP
                                {gradingResult.streakBonus > 0
                                  ? ` (+${gradingResult.streakBonus} streak)`
                                  : ""}
                              </span>{" "}
                              and{" "}
                              <span className="text-amber-600 dark:text-amber-400 font-black">
                                +{gradingResult.coinsGained} Coins
                              </span>
                            </p>
                            {gradingResult.levelUp && (
                              <p className="text-xs font-black text-amber-600 dark:text-amber-300 pt-0.5">
                                Level Up! You reached Level {stats?.level}!
                              </p>
                            )}
                          </>
                        ) : (
                          <>
                            <p className="text-base font-black flex items-center justify-center gap-1.5">
                              <XCircle className="w-5 h-5 text-rose-500" />
                              Not quite right — Correct option is {correctLetter}
                            </p>
                            <p className="text-xs font-bold text-slate-700 dark:text-slate-300">
                              XP adjustment:{" "}
                              <span className="text-rose-600 dark:text-rose-400 font-black">
                                {gradingResult.xpGained} XP
                              </span>
                            </p>
                          </>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Bilingual Answer Explanation */}
                  {submitted && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 p-4 space-y-2"
                    >
                      <p className="text-[11px] font-black uppercase tracking-wider text-pink-600 dark:text-pink-400">
                        Answer Explanation
                      </p>
                      {(resolved.explanationEnglish || question.explanation) && (
                        <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                          {resolved.explanationEnglish || question.explanation}
                        </p>
                      )}
                      {resolved.explanationMarathi && (
                        <p className="text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-400 font-serif pt-1 border-t border-slate-200/70 dark:border-slate-800">
                          {resolved.explanationMarathi}
                        </p>
                      )}
                      {!resolved.explanationEnglish &&
                        !resolved.explanationMarathi &&
                        !question.explanation && (
                          <p className="text-xs sm:text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                            {(() => {
                              const correctOpt = resolved.options.find(
                                (o) => o.letter === correctLetter
                              );
                              const correctText =
                                correctOpt?.english ||
                                correctOpt?.marathi ||
                                correctOpt?.raw ||
                                "";
                              return `Option ${correctLetter} ("${correctText}") is the verified answer in the theory bank.`;
                            })()}
                          </p>
                        )}
                    </motion.div>
                  )}
                </motion.div>
              </AnimatePresence>
            )}
          </div>

          {/* ── Sticky Action Footer ── */}
          {!loading && question && !resolved.isMissing && (
            <div
              className="shrink-0 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-4 sm:px-6 pt-3"
              style={{ paddingBottom: "max(0.875rem, env(safe-area-inset-bottom))" }}
            >
              {!submitted ? (
                <Button
                  type="button"
                  onClick={handleSubmit}
                  disabled={selectedOption === null}
                  className="w-full h-12 cursor-pointer rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 text-sm font-black text-white shadow-lg shadow-pink-500/20 hover:from-pink-600 hover:to-purple-700 disabled:opacity-40"
                >
                  {selectedOption === null
                    ? "Select an Option to Answer"
                    : `Submit Option ${OPTION_LETTERS[selectedOption]}`}
                </Button>
              ) : (
                <div className="flex gap-3 w-full">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onClose}
                    className="flex-1 h-12 cursor-pointer rounded-2xl border-slate-300 dark:border-slate-700 text-sm font-bold text-slate-700 dark:text-slate-200"
                  >
                    Back to Map
                  </Button>
                  <Button
                    type="button"
                    onClick={fetchNextQuestion}
                    className="flex-1 h-12 cursor-pointer rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 text-sm font-black text-white shadow-lg shadow-pink-500/20 hover:from-pink-600 hover:to-purple-700"
                  >
                    Next Question <ArrowRight className="ml-1.5 h-4 w-4" />
                  </Button>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Lightbox Image Zoom Modal */}
      <AnimatePresence>
        {zoomedImage && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setZoomedImage(null)}
            className="fixed inset-0 z-[70] flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm cursor-zoom-out"
          >
            <button
              type="button"
              onClick={() => setZoomedImage(null)}
              className="absolute top-4 right-4 rounded-full bg-white/10 p-2 text-white hover:bg-white/20 cursor-pointer"
              aria-label="Close image preview"
            >
              <X className="h-5 w-5" />
            </button>
            <img
              src={zoomedImage}
              alt="Enlarged question diagram"
              className="max-h-[90vh] max-w-full rounded-xl object-contain shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
