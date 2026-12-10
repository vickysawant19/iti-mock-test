/* eslint-disable react/prop-types */
import { useMemo, useState } from "react";
import {
  Award,
  BookOpen,
  Coins,
  Flame,
  Info,
  Play,
  Shield,
  Sparkles,
  Trophy,
  Zap,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import OnlineBatchMembers from "@/components/components/OnlineBatchMembers";
import { fixProfileImage } from "@/services/core/appwriteClient";
import {
  COSMETIC_ITEMS,
  cosmeticsService,
} from "@/services/gamification/cosmetics.service";
import { getLeague, getQuestionScopeLabel } from "./helpers";
import LevelShield from "./LevelShield";
import ChapterTrailCard from "./ChapterTrailCard";
import RivalAndMilestonesRail from "./RivalAndMilestonesRail";

export default function GameWorld({
  user,
  stats,
  profile,
  leaderboard = [],
  achievements = [],
  batchContext = {},
  activeSettings,
  onAttemptQuestion,
  canSpin,
  setIsWheelOpen,
  onNavigateTab,
  unclaimedMissions = 0,
  claimedCount = 0,
  missionTotal = 0,
}) {
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [activeDetail, setActiveDetail] = useState(null);

  const currentLevel = stats?.level || 1;
  const xpIntoLevel = stats?.xp ? stats.xp % 100 : 0;
  const currentStep = stats?.wins || 0;
  const baseXpReward =
    activeSettings?.correctAnswerXp !== undefined
      ? Number(activeSettings.correctAnswerXp)
      : 10;
  const baseCoinReward =
    activeSettings?.correctAnswerCoins !== undefined
      ? Number(activeSettings.correctAnswerCoins)
      : 5;
  const spinAvailable = typeof canSpin === "function" ? canSpin() : false;

  const cosmeticsState = cosmeticsService.parseCosmetics(stats);
  const equippedFrame = cosmeticsState.equipped?.frame;
  const equippedTitle = cosmeticsState.equipped?.title;
  const equippedBorder = cosmeticsState.equipped?.border;
  const borderItem = COSMETIC_ITEMS.find((item) => item.id === equippedBorder);
  const frameItem = COSMETIC_ITEMS.find((item) => item.id === equippedFrame);
  const titleItem = COSMETIC_ITEMS.find((item) => item.id === equippedTitle);
  const xpBoosterActive = Boolean(
    cosmeticsState.powerups?.xpBoosterUntil &&
      new Date(cosmeticsState.powerups.xpBoosterUntil) > new Date()
  );
  const streakShieldsCount = cosmeticsState.powerups?.streakShieldsCount || 0;
  const dailyAttempted = stats?.dailyQuestionsAttempted || 0;
  const dailyWins = stats?.dailyWins || 0;
  const scopeLabel = getQuestionScopeLabel(activeSettings);

  const league = useMemo(() => getLeague(stats?.wins || 0), [stats?.wins]);

  const currentStudentId = user?.$id || stats?.studentId || profile?.userId;
  const currentRank =
    leaderboard.findIndex((s) => s.studentId === currentStudentId) + 1;
  const rankText = currentRank > 0 ? `#${currentRank}` : "Unranked";
  const nextPlayer = currentRank > 1 ? leaderboard[currentRank - 2] : null;
  const xpNeeded = nextPlayer
    ? Math.max(0, (nextPlayer.xp || 0) - (stats?.xp || 0))
    : 0;

  const detailMeta = {
    level: {
      icon: <Zap className="h-4 w-4 text-pink-500" />,
      title: `Level ${currentLevel} Summary`,
    },
    coins: {
      icon: <Coins className="h-4 w-4 text-amber-500" />,
      title: "Gold Coin Balance",
    },
    league: {
      icon: <Award className="h-4 w-4 text-purple-500" />,
      title: "League Tier",
    },
    rank: {
      icon: <Trophy className="h-4 w-4 text-yellow-500" />,
      title: "Batch Standing",
    },
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* ── HERO COMMAND BANNER ─────────────────────────────────────── */}
      <section
        className={`relative overflow-hidden rounded-3xl border p-4 sm:p-6 text-white shadow-lg ${
          equippedBorder && borderItem?.value
            ? `bg-slate-950 ${borderItem.value}`
            : "border-indigo-900/40 bg-gradient-to-br from-slate-900 via-indigo-950 to-purple-950"
        }`}
      >
        {/* Subtle ambient accent */}
        <div className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-pink-500/15 blur-3xl" />
        <div className="pointer-events-none absolute -left-10 -bottom-14 h-44 w-44 rounded-full bg-indigo-500/20 blur-3xl" />

        {/* Top Utility Strip: Context tags & Live controls */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-white/10">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            {batchContext.batchName && (
              <span className="max-w-[160px] truncate rounded-lg border border-pink-400/30 bg-pink-500/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-pink-200">
                {batchContext.batchName}
              </span>
            )}
            {batchContext.tradeName && (
              <span className="max-w-[160px] truncate rounded-lg border border-purple-400/30 bg-purple-500/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-purple-200">
                {batchContext.tradeName}
              </span>
            )}
            <span className="inline-flex items-center gap-1 max-w-[200px] truncate rounded-lg border border-indigo-400/30 bg-indigo-500/20 px-2.5 py-1 text-[11px] font-bold text-indigo-100">
              <BookOpen className="w-3 h-3 shrink-0 text-indigo-300" />
              <span className="truncate">{scopeLabel}</span>
            </span>
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <OnlineBatchMembers
              batchId={batchContext?.batchId || stats?.batchId}
              currentUserId={currentStudentId}
              compact={true}
              align="right"
            />

            {canSpin && setIsWheelOpen && (
              <button
                type="button"
                onClick={() => setIsWheelOpen(true)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition-all active:scale-95 cursor-pointer ${
                  spinAvailable
                    ? "border-amber-400/60 bg-amber-500/25 text-amber-200 hover:bg-amber-500/35"
                    : "border-white/15 bg-white/10 text-slate-300 hover:bg-white/15"
                }`}
              >
                <Sparkles
                  className={`h-3.5 w-3.5 ${
                    spinAvailable ? "text-amber-300 animate-pulse" : "text-slate-400"
                  }`}
                />
                <span>{spinAvailable ? "Lucky Spin" : "Spun"}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsInfoOpen(true)}
              aria-label="How to play"
              title="How to Play"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-slate-200 hover:bg-white/20 transition-colors cursor-pointer"
            >
              <Info className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Main Identity + Primary Play CTA */}
        <div className="relative z-10 mt-4 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          {/* Player Identity & XP Progress */}
          <button
            type="button"
            onClick={() => setActiveDetail("level")}
            className="flex flex-1 min-w-0 items-center gap-3.5 sm:gap-4 text-left group cursor-pointer rounded-2xl p-1 -m-1 hover:bg-white/5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-400/70"
          >
            <div className="relative shrink-0">
              <Avatar className="h-14 w-14 sm:h-16 sm:w-16 rounded-full border-2 border-white/90 shadow-lg">
                <AvatarImage src={fixProfileImage(profile?.profileImage)} />
                <AvatarFallback className="bg-gradient-to-br from-pink-500 to-purple-600 text-xl font-black text-white">
                  {profile?.userName?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
              {frameItem && (
                <div
                  className={`absolute inset-[-3px] rounded-full pointer-events-none z-10 ${frameItem.value}`}
                />
              )}
              <div className="pointer-events-none absolute -bottom-2 -right-2 z-20 h-8 w-8 select-none">
                <LevelShield level={currentLevel} />
              </div>
            </div>

            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="truncate text-base sm:text-lg font-black tracking-tight text-white">
                  {profile?.userName || "Player"}
                </h2>
                {titleItem && (
                  <span className="rounded-md border border-amber-400/40 bg-amber-500/25 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-amber-200">
                    {titleItem.value}
                  </span>
                )}
              </div>

              <div className="max-w-md space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs font-bold text-slate-300">
                  <span>Level {currentLevel} Progress</span>
                  <span className="text-pink-300 tabular-nums">
                    {xpIntoLevel} / 100 XP
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-black/35 border border-white/10">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-pink-500 via-purple-500 to-sky-400 transition-all duration-700"
                    style={{ width: `${xpIntoLevel}%` }}
                  />
                </div>
                <p className="text-[11px] font-medium text-slate-300/90">
                  {100 - xpIntoLevel} XP to Level {currentLevel + 1} · Tap card for stats
                </p>
              </div>
            </div>
          </button>

          {/* Hero Primary Action */}
          <div className="flex flex-col sm:flex-row md:flex-col items-stretch sm:items-center md:items-end justify-between gap-2.5 shrink-0 border-t border-white/10 pt-3 md:border-t-0 md:pt-0">
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs font-bold text-slate-200">
              <span className="rounded-lg bg-white/10 px-2.5 py-1">
                Stage #{currentStep + 1}
              </span>
              <span className="text-pink-300">
                +{xpBoosterActive ? baseXpReward * 2 : baseXpReward} XP
              </span>
              <span className="text-amber-300">+{baseCoinReward} Coins</span>
              {xpBoosterActive && (
                <span className="rounded-lg bg-purple-500/30 border border-purple-400/40 px-2 py-0.5 text-[10px] font-black text-purple-200">
                  2× XP Active
                </span>
              )}
              {streakShieldsCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-lg bg-sky-500/25 border border-sky-400/40 px-2 py-0.5 text-[10px] font-bold text-sky-200">
                  <Shield className="w-3 h-3" />
                  {streakShieldsCount}
                </span>
              )}
              {dailyAttempted > 0 && (
                <span className="rounded-lg bg-emerald-500/20 border border-emerald-400/35 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                  Today: {dailyWins}/{dailyAttempted}
                </span>
              )}
            </div>

            <Button
              type="button"
              onClick={onAttemptQuestion}
              className="h-11 w-full sm:w-auto cursor-pointer rounded-2xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-400 hover:to-purple-500 px-6 text-sm font-black text-white shadow-lg shadow-pink-500/25 transition-all active:scale-95"
            >
              <Play className="mr-2 h-4 w-4 fill-white" />
              Play Next Question
            </Button>
          </div>
        </div>
      </section>

      {/* ── MAIN WORKSPACE: STAGE TRAIL + RIVAL & BADGES ────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-start">
        <div className="lg:col-span-7 min-w-0">
          <ChapterTrailCard
            currentStep={currentStep}
            profile={profile}
            stats={stats}
            leaderboard={leaderboard}
            currentStudentId={currentStudentId}
            baseXpReward={baseXpReward}
            baseCoinReward={baseCoinReward}
            activeSettings={activeSettings}
            xpBoosterActive={xpBoosterActive}
            onAttemptQuestion={onAttemptQuestion}
          />
        </div>

        <div className="lg:col-span-5 min-w-0">
          <RivalAndMilestonesRail
            stats={stats}
            league={league}
            rankText={rankText}
            currentRank={currentRank}
            totalRankedPlayers={leaderboard.length}
            nextPlayer={nextPlayer}
            xpNeeded={xpNeeded}
            achievements={achievements}
            onOpenDetail={setActiveDetail}
            onNavigateTab={onNavigateTab}
            unclaimedMissions={unclaimedMissions}
            claimedCount={claimedCount}
            missionTotal={missionTotal}
          />
        </div>
      </div>

      {/* ── UNIFIED STAT DETAIL DIALOG ──────────────────────────────── */}
      <Dialog
        open={!!activeDetail}
        onOpenChange={(open) => !open && setActiveDetail(null)}
      >
        <DialogContent className="w-[92vw] max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-5 shadow-2xl">
          {activeDetail && (
            <>
              <DialogTitle className="flex items-center gap-2 text-sm font-black text-slate-900 dark:text-white">
                {detailMeta[activeDetail].icon}
                {detailMeta[activeDetail].title}
              </DialogTitle>
              <DialogDescription asChild>
                <div className="mt-2 text-xs sm:text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                  {activeDetail === "level" && (
                    <div className="space-y-3">
                      <p>
                        You are at <strong>Level {currentLevel}</strong> with{" "}
                        <strong>{stats?.xp || 0} total XP</strong>. Earn{" "}
                        <strong className="text-pink-600 dark:text-pink-400">
                          {100 - xpIntoLevel} XP
                        </strong>{" "}
                        to reach Level {currentLevel + 1}.
                      </p>
                      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/70 p-2.5">
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-100 dark:border-slate-800">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Accuracy
                          </p>
                          <p className="mt-0.5 text-sm font-black text-emerald-600 dark:text-emerald-400">
                            {stats?.accuracy
                              ? `${stats.accuracy.toFixed(0)}%`
                              : `${
                                  stats?.questionsAttempted
                                    ? ((stats.wins / stats.questionsAttempted) * 100).toFixed(0)
                                    : 0
                                }%`}
                          </p>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-100 dark:border-slate-800">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Attempted
                          </p>
                          <p className="mt-0.5 text-sm font-black text-slate-900 dark:text-white">
                            {stats?.questionsAttempted || 0} ({stats?.wins || 0} wins)
                          </p>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-100 dark:border-slate-800">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Best Streak
                          </p>
                          <p className="mt-0.5 text-sm font-black text-orange-600 dark:text-orange-400">
                            {stats?.highestStreak || 0} days
                          </p>
                        </div>
                        <div className="rounded-xl bg-white dark:bg-slate-900 p-2.5 border border-slate-100 dark:border-slate-800">
                          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                            Incorrect
                          </p>
                          <p className="mt-0.5 text-sm font-black text-rose-600 dark:text-rose-400">
                            {stats?.losses || 0}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {activeDetail === "coins" && (
                    <p>
                      You have <strong>{stats?.coins || 0} gold coins</strong>.
                      Earn coins by solving questions cleanly and spend them in
                      the Store on cosmetics and power-ups.
                    </p>
                  )}

                  {activeDetail === "league" && (
                    <p>
                      Current league:{" "}
                      <strong className={league.text}>{league.name}</strong>.
                      You&apos;ve earned{" "}
                      <strong>{stats?.wins || 0} wins</strong>.{" "}
                      {league.next ? (
                        <>
                          Reach <strong>{league.next} wins</strong> to advance
                          to the next tier.
                        </>
                      ) : (
                        "You're in the highest tier — Diamond League."
                      )}
                    </p>
                  )}

                  {activeDetail === "rank" && (
                    <p>
                      Standing: <strong>Rank {rankText}</strong> in your
                      batch.{" "}
                      {nextPlayer ? (
                        <>
                          Chasing{" "}
                          <strong className="text-slate-900 dark:text-white">
                            {nextPlayer.userName}
                          </strong>{" "}
                          — earn{" "}
                          <strong className="text-pink-600 dark:text-pink-400">
                            {xpNeeded} XP
                          </strong>{" "}
                          to overtake them.
                        </>
                      ) : (
                        "You're leading the batch leaderboard!"
                      )}
                    </p>
                  )}
                </div>
              </DialogDescription>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* ── HOW TO PLAY DIALOG ──────────────────────────────────────── */}
      <Dialog open={isInfoOpen} onOpenChange={setIsInfoOpen}>
        <DialogContent className="w-[92vw] max-w-sm rounded-3xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 p-6 shadow-2xl">
          <DialogTitle className="flex items-center gap-2 text-base font-black text-slate-900 dark:text-white">
            <Flame className="h-5 w-5 fill-orange-500 text-orange-500" />
            How Game Arena Works
          </DialogTitle>
          <DialogDescription asChild>
            <div className="mt-2 space-y-3 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  1. Play Your Active Stage
                </p>
                <p>
                  Tap <strong>Play Next Question</strong> or tap your highlighted stage card to answer a trade question.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  2. Earn XP, Coins & Streaks
                </p>
                <p>
                  Each correct answer unlocks the next stage node, grants{" "}
                  <strong>+{baseXpReward} XP</strong> &{" "}
                  <strong>+{baseCoinReward} Coins</strong>, and builds your daily streak.
                </p>
              </div>
              <div className="rounded-2xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800 p-3 space-y-1.5">
                <p className="font-bold text-slate-900 dark:text-white">
                  3. Unlock Quests & Climb Ranks
                </p>
                <p>
                  Spin the daily wheel, claim quest rewards, and overtake batchmates on the leaderboard.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => {
                  setIsInfoOpen(false);
                  onAttemptQuestion?.();
                }}
                className="w-full h-10 cursor-pointer rounded-xl bg-gradient-to-r from-pink-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-xs font-black text-white shadow-sm"
              >
                Play Challenge Stage →
              </Button>
            </div>
          </DialogDescription>
        </DialogContent>
      </Dialog>
    </div>
  );
}
