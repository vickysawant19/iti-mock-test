/* eslint-disable react/prop-types */
import { motion, AnimatePresence } from "framer-motion";
import { Play } from "lucide-react";

export default function StudentBottomNav({
  activeTab,
  setActiveTab,
  studentTabsLeft = [],
  studentTabsRight = [],
  completedCount = 0,
  claimedCount = 0,
  setIsQuestionOpen,
}) {
  return (
    <nav
      aria-label="Student Game Arena Navigation"
      className="fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-slate-950/95 border-t border-slate-200/85 dark:border-slate-800/85 backdrop-blur-xl shadow-[0_-8px_30px_rgba(0,0,0,0.08)] dark:shadow-[0_-8px_30px_rgba(0,0,0,0.4)] px-3 pt-1.5 pb-[max(0.5rem,var(--safe-bottom))] md:bottom-4 md:left-1/2 md:-translate-x-1/2 md:max-w-xl md:rounded-2xl md:border md:border-slate-200/90 dark:md:border-slate-800/90"
    >
      <div className="flex items-end justify-between max-w-md mx-auto relative h-12">
        {/* Left Tabs */}
        <div className="flex flex-1 justify-around items-end">
          {studentTabsLeft.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center relative py-1 px-2.5 rounded-xl transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/50 ${
                  isActive
                    ? "text-pink-600 dark:text-pink-400 font-bold"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <AnimatePresence>
                  {isActive && (
                    <motion.div
                      layoutId="activeNavDot"
                      className="absolute -top-0.5 left-1/2 -translate-x-1/2 h-1 w-5 rounded-full bg-gradient-to-r from-pink-500 to-purple-500"
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={{ type: "spring", stiffness: 320, damping: 25 }}
                    />
                  )}
                </AnimatePresence>
                <Icon
                  className={`w-5 h-5 ${
                    isActive
                      ? "text-pink-600 dark:text-pink-400"
                      : "text-slate-500 dark:text-slate-400"
                  }`}
                />
                <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap tracking-tight">
                  {tab.shortLabel || tab.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Center Play Question CTA */}
        <div className="relative flex flex-col items-center justify-end px-2.5 -mb-0.5">
          <div className="absolute inset-0 -m-1.5 mt-auto h-14 w-14 rounded-full bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 opacity-35 blur-md mx-auto -translate-y-3 pointer-events-none" />
          <div className="relative p-[3px] rounded-full bg-gradient-to-r from-pink-500 via-purple-600 to-indigo-500 shadow-[0_4px_18px_rgba(236,72,153,0.45)] hover:shadow-[0_6px_24px_rgba(236,72,153,0.65)] transition-all duration-200 -translate-y-3">
            <button
              type="button"
              onClick={() => {
                setIsQuestionOpen(true);
              }}
              aria-label="Play question challenge"
              title="Play Challenge Question"
              className="w-13 h-13 bg-slate-950 hover:bg-slate-900 border border-white/15 text-white rounded-full flex items-center justify-center hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer group focus:outline-none focus-visible:ring-2 focus-visible:ring-pink-400"
            >
              <Play className="w-6 h-6 text-pink-400 fill-pink-400/25 group-hover:scale-110 group-hover:text-pink-300 transition-all duration-200 ml-0.5" />
            </button>
          </div>
        </div>

        {/* Right Tabs */}
        <div className="flex flex-1 justify-around items-end">
          {studentTabsRight.map((tab) => {
            const isActive = activeTab === tab.id;
            const Icon = tab.icon;
            const unclaimed = Math.max(0, completedCount - claimedCount);
            const showMissionBadge = tab.id === "missions" && unclaimed > 0;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center relative py-1 px-2.5 rounded-xl transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/50 ${
                  isActive
                    ? "text-pink-600 dark:text-pink-400 font-bold"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200"
                }`}
              >
                <AnimatePresence>
                  {isActive && (
                    <motion.div
                      layoutId="activeNavDot"
                      className="absolute -top-0.5 left-1/2 -translate-x-1/2 h-1 w-5 rounded-full bg-gradient-to-r from-pink-500 to-purple-500"
                      initial={{ opacity: 0, scale: 0.5 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.5 }}
                      transition={{ type: "spring", stiffness: 320, damping: 25 }}
                    />
                  )}
                </AnimatePresence>
                <div className="relative">
                  <Icon
                    className={`w-5 h-5 ${
                      isActive
                        ? "text-pink-600 dark:text-pink-400"
                        : "text-slate-500 dark:text-slate-400"
                    }`}
                  />
                  {showMissionBadge && (
                    <span className="absolute -top-1 -right-1.5 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-white dark:ring-slate-950">
                      {unclaimed}
                    </span>
                  )}
                </div>
                <span className="text-[11px] font-semibold mt-0.5 whitespace-nowrap tracking-tight">
                  {tab.shortLabel || tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
}
