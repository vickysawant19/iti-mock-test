/* eslint-disable react/prop-types */
import {
  Calendar,
  Zap,
  Coins,
  Trophy,
  ChevronRight,
  Wrench,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { COSMETIC_ITEMS } from "@/services/gamification/cosmetics.service";
import { fixProfileImage } from "@/services/core/appwriteClient";

const LevelShield = ({ level }) => (
  <div className="relative flex items-center justify-center w-12 h-12 sm:w-16 sm:h-16 lg:w-20 lg:h-20 select-none">
    <svg viewBox="0 0 100 100" className="w-full h-full drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]">
      <defs>
        {/* Gold Wings Gradient */}
        <linearGradient id="goldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFE58F" />
          <stop offset="50%" stopColor="#F6C453" />
          <stop offset="100%" stopColor="#D48806" />
        </linearGradient>
        {/* Purple Crystal Gradient */}
        <radialGradient id="purpleShieldGrad" cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#E0A7FF" />
          <stop offset="70%" stopColor="#A020F0" />
          <stop offset="100%" stopColor="#5B0E91" />
        </radialGradient>
        {/* Gloss Highlight Gradient */}
        <linearGradient id="glossGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Star on top */}
      <path
        d="M 50 2 L 53 10 L 61 10 L 55 15 L 57 23 L 50 18 L 43 23 L 45 15 L 39 10 L 47 10 Z"
        fill="#F6C453"
        stroke="#D48806"
        strokeWidth="0.7"
      />

      {/* Gold Wings (Left) */}
      <path
        d="M 28 35 C 10 25, 4 48, 18 58 C 8 52, 6 62, 20 64 C 10 62, 12 72, 26 68"
        fill="none"
        stroke="url(#goldGrad)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {/* Gold Wings (Right) */}
      <path
        d="M 72 35 C 90 25, 96 48, 82 58 C 92 52, 94 62, 80 64 C 90 62, 88 72, 74 68"
        fill="none"
        stroke="url(#goldGrad)"
        strokeWidth="4"
        strokeLinecap="round"
      />

      {/* Purple Shield Base */}
      <path
        d="M 32 24 L 68 24 Q 74 24 72 38 L 64 74 Q 50 88 50 88 Q 50 88 36 74 L 28 38 Q 26 24 32 24 Z"
        fill="url(#purpleShieldGrad)"
        stroke="url(#goldGrad)"
        strokeWidth="3.5"
      />

      {/* Glossy Highlight Overlay */}
      <path
        d="M 32 24 L 68 24 Q 74 24 72 38 L 50 50 L 28 38 Q 26 24 32 24 Z"
        fill="url(#glossGrad)"
        pointerEvents="none"
      />
      
      {/* Tiny sparkling star particles */}
      <circle cx="34" cy="30" r="1.5" fill="#FFFFFF" opacity="0.8" className="animate-pulse" />
      <circle cx="66" cy="30" r="1.5" fill="#FFFFFF" opacity="0.8" className="animate-pulse" />
      <circle cx="50" cy="78" r="1" fill="#FFFFFF" opacity="0.6" />

      {/* Level Text */}
      <text x="50" y="44" textAnchor="middle" fill="#F6C453" fontSize="9" fontWeight="800" fontFamily="Poppins, sans-serif" letterSpacing="0.8">LEVEL</text>
      <text x="50" y="70" textAnchor="middle" fill="#FFFFFF" fontSize="22" fontWeight="900" fontFamily="Poppins, sans-serif" filter="drop-shadow(0px 2px 3px rgba(0,0,0,0.5))">{level}</text>
    </svg>
  </div>
);

export default function StudentProfileCard({
  profile,
  batchContext = {},
  stats,
  equippedFrame,
  equippedTitle,
  equippedBorder,
  rankText,
  onEarnCoins,
  onLuckySpin,
}) {
  const borderItem = COSMETIC_ITEMS.find((item) => item.id === equippedBorder);
  const profileCardClass = borderItem 
    ? `relative overflow-hidden rounded-[24px] shadow-[0_15px_30px_rgba(0,0,0,0.15)] dark:shadow-[0_15px_30px_rgba(0,0,0,0.3)] p-4 sm:p-5 md:p-6 flex flex-col gap-4 sm:gap-6 w-full ${borderItem.value}`
    : "relative overflow-hidden rounded-[24px] bg-gradient-to-br from-[#f8fafc] via-[#f1f5f9] to-[#e2e8f0] dark:from-[#1b0d3a] dark:via-[#110926] dark:to-[#0c051e] border border-slate-200/90 dark:border-[#2d1b54] shadow-[0_10px_25px_rgba(0,0,0,0.05)] dark:shadow-[0_15px_30px_rgba(0,0,0,0.3)] p-4 sm:p-5 md:p-6 flex flex-col gap-4 sm:gap-6 w-full";

  return (
    <div className={profileCardClass}>
      {/* Custom Gamer Keyframe Animations */}
      <style>{`
        @keyframes breath {
          0%, 100% { transform: scale(1); }
          50% { transform: scale(1.03); }
        }
        @keyframes float {
          0%, 100% { transform: translateY(0); }
          50% { transform: translateY(-3px); }
        }
        @keyframes gamerBounce {
          0%, 100% { transform: scale(1) translateY(0); }
          15% { transform: scale(0.9) translateY(0); }
          50% { transform: scale(1.1) translateY(-3px); }
          75% { transform: scale(1) translateY(0); }
        }
        @keyframes gamerShine {
          0% { transform: translateX(-150%) rotate(35deg); }
          100% { transform: translateX(150%) rotate(35deg); }
        }
        .animate-breath {
          animation: breath 4s infinite ease-in-out;
        }
        .animate-float {
          animation: float 3s infinite ease-in-out;
        }
        .animate-gamer-bounce {
          animation: gamerBounce 4s infinite ease-in-out;
        }
        .animate-gamer-shine {
          animation: gamerShine 4s infinite ease-in-out;
        }
      `}</style>

      {/* Decorative Glows */}
      <div className="absolute top-[-20%] right-[-10%] w-40 h-40 rounded-full bg-[#FF2EA6]/10 blur-[60px] pointer-events-none" />
      <div className="absolute bottom-[-20%] left-[5%] w-32 h-32 rounded-full bg-[#A020F0]/10 blur-[50px] pointer-events-none" />

      {/* Top Section: Avatar, Name, Badges, Level Badge (Strictly Horizontal) */}
      <div className="flex flex-row items-center justify-between w-full gap-2 sm:gap-4 relative z-10">
        <div className="flex items-center gap-2 sm:gap-4.5 min-w-0">
          {/* Left: Player Avatar (Circular) */}
          <div className="relative shrink-0 animate-breath">
            <div className="absolute inset-0 bg-[#4D8CFF]/25 rounded-full blur-sm pointer-events-none" />
            <Avatar className="h-14 w-14 sm:h-16 sm:w-16 lg:h-20 lg:w-20 border-2 border-white rounded-full shadow-[0_0_12px_rgba(255,46,166,0.35)] relative z-10">
              <AvatarImage src={fixProfileImage(profile?.profileImage)} className="object-cover" />
              <AvatarFallback className="text-xl sm:text-2xl font-black bg-gradient-to-br from-[#FF2EA6] to-[#A020F0] text-white rounded-full">
                {profile?.userName?.charAt(0) || "U"}
              </AvatarFallback>
            </Avatar>
            {/* Equipped Frame Overlay */}
            {equippedFrame && (
              <div className={`absolute inset-[-4px] rounded-full pointer-events-none z-20 ${
                COSMETIC_ITEMS.find((i) => i.id === equippedFrame)?.value
              }`} />
            )}
          </div>

          {/* Middle: Info Text Stack */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h2 className="text-sm sm:text-lg lg:text-2xl font-black text-slate-800 dark:text-white tracking-wide uppercase leading-tight font-poppins truncate">
                {profile?.userName || "RAKESH RAMA TARI"}
              </h2>
              {equippedTitle && (
                <span className="text-[10px] font-bold bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/35 px-2 py-0.5 rounded-md uppercase tracking-wider">
                  {COSMETIC_ITEMS.find((i) => i.id === equippedTitle)?.value}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5 sm:gap-2 items-center mt-1.5">
              {batchContext.batchName && (
                <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 bg-slate-200/70 dark:bg-white/10 border border-slate-300/60 dark:border-white/10 rounded-full text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-pink-500 shrink-0" />
                  <span className="truncate max-w-[110px] sm:max-w-[160px]">{batchContext.batchName}</span>
                </div>
              )}
              {batchContext.tradeName && (
                <div className="flex items-center gap-1 sm:gap-1.5 px-2.5 sm:px-3 py-1 bg-slate-200/70 dark:bg-white/10 border border-slate-300/60 dark:border-white/10 rounded-full text-[10px] sm:text-xs font-semibold text-slate-700 dark:text-slate-200">
                  <Wrench className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-purple-500 dark:text-purple-400 shrink-0" />
                  <span className="truncate max-w-[110px] sm:max-w-[160px]">{batchContext.tradeName}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right: Level Shield */}
        {stats && (
          <div className="shrink-0 animate-float">
            <LevelShield level={stats.level} />
          </div>
        )}
      </div>

      {/* Bottom Section: responsive metric grid */}
      {stats && (
        <div className="w-full bg-slate-100/75 dark:bg-[#18113c]/60 border border-slate-200 dark:border-white/10 rounded-2xl p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-4 gap-3 relative z-10 mt-2">
          {/* Column 1: XP Progress */}
          <div className="flex flex-col justify-between sm:pr-3 sm:border-r sm:border-slate-200/80 dark:sm:border-white/10 min-w-0">
            <div className="flex justify-between items-center text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 gap-1">
              <span className="flex items-center gap-1 truncate">
                <Zap className="w-3.5 h-3.5 text-pink-500 fill-pink-500/20 shrink-0" />
                <span className="truncate">XP Progress</span>
              </span>
              <span className="text-pink-600 dark:text-pink-400 font-extrabold text-xs shrink-0">
                {stats.xp % 100} / 100
              </span>
            </div>

            <div className="w-full bg-slate-200 dark:bg-slate-950/70 rounded-full h-1.5 mt-1.5 relative overflow-hidden">
              <div
                className="bg-gradient-to-r from-pink-500 to-purple-500 h-full rounded-full transition-all duration-1000 ease-out"
                style={{ width: `${stats.xp % 100}%` }}
              />
            </div>

            <span className="text-[10px] text-slate-500 dark:text-slate-400 font-semibold mt-1 block">
              {100 - (stats.xp % 100)} XP to next level
            </span>
          </div>

          {/* Column 2: Coins */}
          <div className="flex flex-col justify-between sm:px-3 sm:border-r sm:border-slate-200/80 dark:sm:border-white/10 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              Coins
            </div>
            <div className="flex items-center gap-2 mt-1">
              <span className="text-base sm:text-xl font-black text-slate-900 dark:text-white leading-none">
                {stats?.coins || 0}
              </span>
              <button
                type="button"
                onClick={onEarnCoins}
                className="w-5 h-5 rounded-full bg-amber-300 hover:bg-amber-400 text-slate-900 flex items-center justify-center font-black text-xs shadow-xs transition-all active:scale-90 cursor-pointer shrink-0"
                title="Earn Coins"
              >
                +
              </button>
            </div>
          </div>

          {/* Column 3: Rank */}
          <div className="flex flex-col justify-between sm:px-3 sm:border-r sm:border-slate-200/80 dark:sm:border-white/10 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <Trophy className="w-3.5 h-3.5 text-yellow-500 shrink-0" />
              Rank
            </div>
            <span className="text-base sm:text-xl font-black text-slate-900 dark:text-white mt-1 leading-none">
              {rankText}
            </span>
          </div>

          {/* Column 4: Lucky Spin */}
          <div className="flex flex-col justify-between sm:pl-3 min-w-0">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <div className="w-3.5 h-3.5 rounded-full border border-white/20 bg-[conic-gradient(from_0deg,#ff3b30,#ffcc00,#4cd964,#5ac8fa,#5856d6,#ff3b30)] animate-spin shrink-0" style={{ animationDuration: '10s' }} />
              Lucky Spin
            </div>
            <button
              type="button"
              onClick={onLuckySpin}
              className="flex items-center gap-1 text-sm sm:text-base font-extrabold text-slate-900 dark:text-white hover:text-pink-600 dark:hover:text-pink-400 transition-colors cursor-pointer group text-left w-fit mt-1"
            >
              <span>Spin</span>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-pink-500 group-hover:translate-x-0.5 transition-all shrink-0" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
