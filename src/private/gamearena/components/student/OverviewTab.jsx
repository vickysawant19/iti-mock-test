/* eslint-disable react/prop-types */
import {
  Zap,
  Gamepad2,
  Trophy,
  Flame,
  ClipboardList,
  Calendar,
  ChevronRight,
  Star,
  Coins,
} from "lucide-react";

// ─── Compact stat card ────────────────────────────────────────────────────────
const StatCard = ({ icon: Icon, label, value, color }) => (
  <div className="bg-white/75 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-2xl p-3.5 sm:p-4 flex items-center gap-3 transition-all duration-200 shadow-xs hover:shadow-sm">
    <div className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center shadow-xs ${color}`}>
      <Icon className="w-5 h-5 text-white" />
    </div>
    <div className="min-w-0 flex-1">
      <p className="text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider truncate leading-tight">{label}</p>
      <p className="text-base font-black text-slate-900 dark:text-white tracking-tight mt-0.5 leading-none truncate">{value}</p>
    </div>
  </div>
);

// ─── Main Component ───────────────────────────────────────────────────────────
export default function OverviewTab({ stats, navigate }) {
  const todayAcc = stats?.dailyQuestionsAttempted > 0
    ? Math.round(((stats.dailyWins || 0) / stats.dailyQuestionsAttempted) * 100)
    : 0;
  const allAcc = stats?.accuracy || 0;

  return (
    <div className="space-y-4">

      {/* ── 4 Game-Native Stat Cards ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          icon={Zap}
          label="XP Earned"
          value={`${stats?.xp ?? 0} XP`}
          color="bg-gradient-to-br from-amber-400 to-yellow-500"
        />
        <StatCard
          icon={Coins}
          label="Coins"
          value={stats?.coins ?? 0}
          color="bg-gradient-to-br from-yellow-400 to-amber-500"
        />
        <StatCard
          icon={Star}
          label="Level"
          value={`Lv. ${stats?.level ?? 1}`}
          color="bg-gradient-to-br from-violet-500 to-indigo-600"
        />
        <StatCard
          icon={Flame}
          label="Streak"
          value={`${stats?.currentStreak ?? 0} Days`}
          color="bg-gradient-to-br from-orange-500 to-red-500"
        />
      </div>

      {/* ── Game Activity Card ── */}
      {stats && (
        <div className="bg-white/75 dark:bg-slate-900/60 backdrop-blur-md border border-slate-200/90 dark:border-slate-800 rounded-2xl overflow-hidden shadow-xs">
          <div className="px-4 py-3 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-2.5">
            <div className="p-1.5 bg-violet-500/10 rounded-lg">
              <Gamepad2 className="w-4 h-4 text-violet-500" />
            </div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white tracking-tight">Game Activity</h3>
          </div>

          <div className="flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-200/80 dark:divide-slate-800">
            {/* Today */}
            <div className="flex-1 p-4 space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
                Today
              </p>
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 rounded-xl py-2.5 px-4 min-w-[78px]">
                  <span className="text-xl font-black text-slate-900 dark:text-white leading-none">
                    {stats.dailyQuestionsAttempted || 0}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-1">Questions</span>
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>Accuracy</span>
                    <span className="text-pink-600 dark:text-pink-400 font-extrabold">{todayAcc}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-pink-500 to-rose-500 transition-all duration-700"
                      style={{ width: `${todayAcc}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    {stats.dailyWins || 0} correct · {stats.dailyLosses || 0} wrong
                  </div>
                </div>
              </div>
            </div>

            {/* All-Time */}
            <div className="flex-1 p-4 space-y-3">
              <p className="text-[11px] font-black uppercase tracking-widest text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-500" />
                All-Time
              </p>
              <div className="flex items-center gap-4">
                <div className="flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60 rounded-xl py-2.5 px-4 min-w-[78px]">
                  <span className="text-xl font-black text-slate-900 dark:text-white leading-none">
                    {stats.questionsAttempted || 0}
                  </span>
                  <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider mt-1">Questions</span>
                </div>
                <div className="flex-1 space-y-1.5">
                  <div className="flex justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
                    <span>Accuracy</span>
                    <span className="text-violet-600 dark:text-violet-400 font-extrabold">{allAcc}%</span>
                  </div>
                  <div className="w-full bg-slate-200 dark:bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-violet-500 to-indigo-500 transition-all duration-700"
                      style={{ width: `${allAcc}%` }}
                    />
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                    Best streak: {stats.highestStreak || 0} days
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Quick Actions ── */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => navigate("/student-attendance")}
          className="w-full h-12 rounded-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all font-bold text-xs sm:text-sm flex items-center justify-between px-4 text-slate-800 dark:text-slate-200 cursor-pointer shadow-xs group"
        >
          <span className="flex items-center">
            <Calendar className="w-4 h-4 mr-2.5 text-pink-500" />
            <span>View Attendance</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-pink-500 group-hover:translate-x-0.5 transition-all" />
        </button>
        <button
          type="button"
          onClick={() => navigate("/all-mock-tests")}
          className="w-full h-12 rounded-2xl bg-white/75 dark:bg-slate-900/60 border border-slate-200/90 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 transition-all font-bold text-xs sm:text-sm flex items-center justify-between px-4 text-slate-800 dark:text-slate-200 cursor-pointer shadow-xs group"
        >
          <span className="flex items-center">
            <ClipboardList className="w-4 h-4 mr-2.5 text-purple-500" />
            <span>Mock Tests</span>
          </span>
          <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-purple-500 group-hover:translate-x-0.5 transition-all" />
        </button>
      </div>
    </div>
  );
}
