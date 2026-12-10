/* eslint-disable react/prop-types */
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  CheckCircle2,
  ChevronRight,
  Coins,
  Crown,
  Flame,
  Lock,
  Target,
  Trophy,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { fixProfileImage } from "@/services/core/appwriteClient";
import { BADGES } from "@/services/gamification/reward.service";
import { COSMETIC_ITEMS, cosmeticsService } from "@/services/gamification/cosmetics.service";
import StatTile from "./StatTile";
import { BadgeIcon } from "../badgeIcons";

function getBadgeProgressHint(badgeId, stats) {
  const bestStreak = Math.max(stats?.highestStreak || 0, stats?.currentStreak || 0);
  const attempted = stats?.questionsAttempted || 0;
  const accuracy =
    stats?.accuracy !== undefined
      ? Math.round(stats.accuracy)
      : attempted > 0
        ? Math.round(((stats?.wins || 0) / attempted) * 100)
        : 0;
  const level = stats?.level || 1;

  switch (badgeId) {
    case "streak_7":
      return `Best streak: ${Math.min(7, bestStreak)} / 7`;
    case "accuracy_100":
      return `Attempted: ${attempted}/10 · Accuracy: ${accuracy}%`;
    case "theory_master":
      return `Questions attempted: ${Math.min(50, attempted)} / 50`;
    case "fast_learner":
      return `Current Level: ${Math.min(5, level)} / 5`;
    case "batch_champ":
      return `Current Level: ${Math.min(10, level)} / 10`;
    default:
      return null;
  }
}

export default function RivalAndMilestonesRail({
  stats,
  league,
  rankText,
  currentRank = 0,
  totalRankedPlayers = 0,
  nextPlayer = null,
  xpNeeded = 0,
  achievements = [],
  onOpenDetail,
  onNavigateTab,
  unclaimedMissions = 0,
  claimedCount = 0,
  missionTotal = 0,
}) {
  const [selectedBadgeId, setSelectedBadgeId] = useState(null);

  const wins = stats?.wins || 0;
  const leaguePct = league?.next
    ? Math.min(100, Math.round(((wins - league.prev) / Math.max(1, league.next - league.prev)) * 100))
    : 100;

  const myXp = stats?.xp || 0;
  const duelPct =
    nextPlayer && nextPlayer.xp > 0
      ? Math.min(98, Math.max(8, Math.round((myXp / nextPlayer.xp) * 100)))
      : 100;

  const badgeList = Object.values(BADGES);
  const unlockedBadgeCount = badgeList.filter(
    (badge) =>
      achievements.some((a) => a.achievementId === badge.id) ||
      stats?.badges?.includes(badge.id)
  ).length;

  const selectedBadge = selectedBadgeId
    ? badgeList.find((b) => b.id === selectedBadgeId) || null
    : null;
  const isSelectedBadgeUnlocked = selectedBadge
    ? achievements.some((a) => a.achievementId === selectedBadge.id) ||
      stats?.badges?.includes(selectedBadge.id)
    : false;

  return (
    <aside className="space-y-4">
      {/* 2x2 Bento Stat Grid */}
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
        <StatTile
          icon={<Coins className="h-4 w-4 text-amber-500" />}
          label="Coins"
          value={stats?.coins ?? 0}
          subValue="Tap for details"
          toneClass="border-amber-200/80 dark:border-amber-500/25 bg-amber-50/60 dark:bg-amber-500/10 hover:border-amber-300 dark:hover:border-amber-500/45"
          accent="text-amber-700 dark:text-amber-300"
          onClick={() => onOpenDetail("coins")}
        />

        <StatTile
          icon={<Award className={`h-4 w-4 ${league.icon}`} />}
          label="League"
          value={league.shortName}
          subValue={league.next ? `${wins}/${league.next} wins` : "Max league"}
          toneClass={league.ring}
          accent={league.text}
          progressPct={leaguePct}
          barClass={league.bar}
          onClick={() => onOpenDetail("league")}
        />

        <StatTile
          icon={<Trophy className="h-4 w-4 text-yellow-500" />}
          label="Batch Rank"
          value={rankText}
          subValue={totalRankedPlayers > 0 ? `of ${totalRankedPlayers} players` : "Compare standings"}
          onClick={() => onOpenDetail("rank")}
        />

        <StatTile
          icon={<Flame className="h-4 w-4 fill-orange-500 text-orange-500" />}
          label="Streak"
          value={`${stats?.currentStreak ?? 0}d`}
          subValue={`Best: ${stats?.highestStreak ?? 0}d`}
          accent="text-orange-600 dark:text-orange-400"
          onClick={() => onOpenDetail("level")}
        />
      </div>

      {/* Next Rival Overtake Duel Card */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/85 bg-white/85 dark:bg-slate-900/75 backdrop-blur-xl p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
            <Flame className="h-4 w-4 fill-orange-500 text-orange-500" />
            Next Rival
          </span>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab("leaderboard")}
              className="inline-flex items-center gap-0.5 text-xs font-bold text-pink-600 dark:text-pink-400 hover:underline cursor-pointer"
            >
              Leaderboard
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {nextPlayer ? (
          <div className="mt-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative shrink-0">
                  <Avatar className="h-9 w-9 border border-slate-200 dark:border-slate-700">
                    <AvatarImage src={fixProfileImage(nextPlayer.profileImage)} />
                    <AvatarFallback className="bg-slate-200 dark:bg-slate-800 text-xs font-black text-slate-700 dark:text-white">
                      {nextPlayer.userName?.charAt(0) || "U"}
                    </AvatarFallback>
                  </Avatar>
                  {(() => {
                    const targetCosmetics = cosmeticsService.parseCosmetics(nextPlayer);
                    const targetFrame = targetCosmetics.equipped?.frame;
                    return (
                      targetFrame && (
                        <div
                          className={`absolute inset-[-2px] rounded-full pointer-events-none z-10 ${
                            COSMETIC_ITEMS.find((i) => i.id === targetFrame)?.value || ""
                          }`}
                        />
                      )
                    );
                  })()}
                </div>

                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-xs font-black text-slate-900 dark:text-white truncate max-w-[140px]">
                      {nextPlayer.userName}
                    </p>
                    {(() => {
                      const targetCosmetics = cosmeticsService.parseCosmetics(nextPlayer);
                      const targetTitle = targetCosmetics.equipped?.title;
                      const titleVal = targetTitle
                        ? COSMETIC_ITEMS.find((i) => i.id === targetTitle)?.value
                        : null;
                      return (
                        titleVal && (
                          <span className="rounded bg-amber-100 dark:bg-amber-500/20 px-1.5 py-0.5 text-[9px] font-bold uppercase text-amber-700 dark:text-amber-300">
                            {titleVal}
                          </span>
                        )
                      );
                    })()}
                  </div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Rank #{currentRank - 1} · {nextPlayer.xp || 0} XP
                  </p>
                </div>
              </div>

              <span className="shrink-0 rounded-xl bg-pink-50 dark:bg-pink-500/15 border border-pink-200 dark:border-pink-500/30 px-2.5 py-1 text-xs font-black text-pink-600 dark:text-pink-300 tabular-nums">
                +{xpNeeded} XP
              </span>
            </div>

            <div>
              <div className="flex justify-between text-[11px] font-semibold text-slate-500 dark:text-slate-400 mb-1">
                <span>You: {myXp} XP</span>
                <span>Need {xpNeeded} XP to pass</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-pink-500 to-purple-500 transition-all duration-700"
                  style={{ width: `${duelPct}%` }}
                />
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center gap-3 rounded-2xl bg-amber-50/80 dark:bg-amber-500/10 border border-amber-200/80 dark:border-amber-500/25 p-3">
            <Crown className="h-6 w-6 shrink-0 text-amber-500" />
            <div className="min-w-0">
              <p className="text-xs font-black text-amber-800 dark:text-amber-300">
                Leading the Batch!
              </p>
              <p className="text-[11px] text-amber-700/80 dark:text-amber-400/90">
                Keep answering to hold Rank #1.
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Daily Quests Shortcut Strip */}
      {onNavigateTab && missionTotal > 0 && (
        <button
          type="button"
          onClick={() => onNavigateTab("missions")}
          className="w-full flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 dark:border-slate-800/85 bg-white/85 dark:bg-slate-900/75 hover:border-pink-300 dark:hover:border-pink-500/40 backdrop-blur-xl px-4 py-3 text-left shadow-xs transition-all cursor-pointer"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-pink-50 dark:bg-pink-500/15 text-pink-600 dark:text-pink-400">
              <Target className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-black text-slate-900 dark:text-white">Daily Quests</p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {claimedCount} of {missionTotal} rewards claimed today
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {unclaimedMissions > 0 && (
              <span className="rounded-full bg-rose-500 px-2 py-0.5 text-[10px] font-black text-white">
                {unclaimedMissions} Ready
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-slate-400" />
          </div>
        </button>
      )}

      {/* Milestone Badges Grid */}
      <div className="rounded-3xl border border-slate-200/80 dark:border-slate-800/85 bg-white/85 dark:bg-slate-900/75 backdrop-blur-xl p-4 shadow-xs">
        <div className="flex items-center justify-between gap-2 mb-3">
          <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
            Badges ({unlockedBadgeCount}/{badgeList.length})
          </span>
          {onNavigateTab && (
            <button
              type="button"
              onClick={() => onNavigateTab("profile")}
              className="inline-flex items-center gap-0.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
            >
              Profile
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {badgeList.map((badge) => {
            const isUnlocked =
              achievements.some((a) => a.achievementId === badge.id) ||
              stats?.badges?.includes(badge.id);
            const isSelected = selectedBadgeId === badge.id;

            return (
              <button
                key={badge.id}
                type="button"
                onClick={() =>
                  setSelectedBadgeId((prev) => (prev === badge.id ? null : badge.id))
                }
                aria-expanded={isSelected}
                className={`flex flex-col items-center rounded-2xl border p-2.5 text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/50 ${
                  isSelected
                    ? "ring-2 ring-indigo-500/50 border-indigo-400 dark:border-indigo-400"
                    : ""
                } ${
                  isUnlocked
                    ? "border-pink-200 dark:border-pink-500/35 bg-pink-50/50 dark:bg-pink-950/20 text-slate-900 dark:text-white shadow-2xs"
                    : "border-slate-200/70 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/40 text-slate-500 dark:text-slate-400 opacity-75 hover:opacity-100"
                }`}
              >
                <div
                  className={`p-1.5 rounded-xl mb-1.5 ${
                    isUnlocked
                      ? `bg-gradient-to-br ${badge.color} text-white shadow-xs`
                      : "bg-slate-200/70 dark:bg-slate-800 text-slate-400"
                  }`}
                >
                  <BadgeIcon name={badge.icon} className="w-4 h-4" />
                </div>
                <span className="w-full truncate text-[11px] font-bold leading-tight">
                  {badge.title}
                </span>
              </button>
            );
          })}
        </div>

        {/* Interactive Badge Detail Expansion */}
        <AnimatePresence>
          {selectedBadge && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="overflow-hidden"
            >
              <div className="mt-3 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/85 dark:bg-slate-950/60 p-3 text-left">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`p-1.5 rounded-xl shrink-0 ${
                        isSelectedBadgeUnlocked
                          ? `bg-gradient-to-br ${selectedBadge.color} text-white`
                          : "bg-slate-200 dark:bg-slate-800 text-slate-500"
                      }`}
                    >
                      <BadgeIcon name={selectedBadge.icon} className="w-3.5 h-3.5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-black text-slate-900 dark:text-white flex items-center gap-1.5">
                        <span className="truncate">{selectedBadge.title}</span>
                        {isSelectedBadgeUnlocked ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                        ) : (
                          <Lock className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        {selectedBadge.description}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedBadgeId(null)}
                    aria-label="Close badge details"
                    className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer shrink-0"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                <p className="mt-2 text-[11px] font-bold text-indigo-600 dark:text-indigo-400">
                  {isSelectedBadgeUnlocked
                    ? "Unlocked on your profile!"
                    : getBadgeProgressHint(selectedBadge.id, stats)}
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </aside>
  );
}
