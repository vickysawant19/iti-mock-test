/* eslint-disable react/prop-types */

export default function StatTile({
  icon,
  label,
  value,
  subValue,
  onClick,
  toneClass = "border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/75 hover:border-slate-300 dark:hover:border-slate-700",
  accent = "text-slate-900 dark:text-white",
  progressPct = null,
  barClass = "from-pink-500 to-purple-500",
}) {
  const content = (
    <>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 truncate">
          {label}
        </span>
        <div className="shrink-0">{icon}</div>
      </div>

      <p className={`mt-2 text-lg sm:text-xl font-black tracking-tight leading-none ${accent}`}>
        {value}
      </p>

      {subValue && (
        <p className="mt-1 text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
          {subValue}
        </p>
      )}

      {progressPct !== null && (
        <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-800">
          <div
            className={`h-full rounded-full bg-gradient-to-r ${barClass} transition-all duration-700`}
            style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
          />
        </div>
      )}
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className={`w-full rounded-2xl border p-3.5 text-left shadow-xs backdrop-blur-xl transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink-500/50 ${toneClass}`}
      >
        {content}
      </button>
    );
  }

  return (
    <div className={`w-full rounded-2xl border p-3.5 text-left shadow-xs backdrop-blur-xl ${toneClass}`}>
      {content}
    </div>
  );
}
