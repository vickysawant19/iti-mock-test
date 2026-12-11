/* eslint-disable react/prop-types */
import { memo, useState } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

const TabNavigation = memo(function TabNavigation({
  tabs = [],
  activeTab,
  setActiveTab,
  studentCount,
}) {
  const [isCollapsed, setIsCollapsed] = useState(false);

  return (
    <>
      {/* Mobile & Tablet (< lg): Touch-friendly horizontal pill bar */}
      <nav
        aria-label="Batch sections"
        className="w-full lg:hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-1.5 shadow-xs"
      >
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth">
          {tabs.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? "page" : undefined}
                className={`shrink-0 inline-flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{label}</span>
                {id === "profiles" && typeof studentCount === "number" && (
                  <span
                    className={`px-1.5 py-0.5 text-[10px] rounded-full font-bold tabular-nums ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {studentCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </nav>

      {/* Desktop (lg+): Modern Vertical Left Sidebar */}
      <aside
        aria-label="Batch sections"
        className={`hidden lg:flex flex-col shrink-0 sticky top-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-xs transition-all duration-200 ${
          isCollapsed ? "w-[68px]" : "w-60 xl:w-64"
        }`}
      >
        <div
          className={`flex items-center border-b border-slate-100 dark:border-slate-800 px-3 py-2.5 ${
            isCollapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!isCollapsed && (
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 pl-1">
              Batch Menu
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsCollapsed((prev) => !prev)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors"
            title={isCollapsed ? "Expand menu" : "Collapse menu"}
            aria-label={isCollapsed ? "Expand menu" : "Collapse menu"}
          >
            {isCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>

        <div className="p-2 flex flex-col gap-1">
          {tabs.map(({ id, label, icon: Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={isActive ? "page" : undefined}
                title={isCollapsed ? label : undefined}
                className={`group relative w-full flex items-center gap-3 rounded-xl px-2.5 py-2.5 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                  isCollapsed ? "justify-center" : ""
                } ${
                  isActive
                    ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold shadow-2xs"
                    : "text-slate-600 dark:text-slate-400 hover:bg-slate-100/80 hover:text-slate-900 dark:hover:bg-slate-800/70 dark:hover:text-slate-100 font-medium"
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                  />
                )}
                <span
                  className={`p-1.5 rounded-lg shrink-0 transition-colors ${
                    isActive
                      ? "bg-white text-indigo-600 shadow-2xs dark:bg-indigo-900/70 dark:text-indigo-300"
                      : "bg-slate-100/70 text-slate-500 group-hover:bg-white dark:bg-slate-800 dark:text-slate-400 dark:group-hover:bg-slate-700"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>

                {!isCollapsed && (
                  <span className="flex-1 text-sm truncate">{label}</span>
                )}

                {!isCollapsed &&
                  id === "profiles" &&
                  typeof studentCount === "number" && (
                    <span
                      className={`px-2 py-0.5 text-[11px] rounded-full font-bold tabular-nums shrink-0 ${
                        isActive
                          ? "bg-indigo-600 text-white dark:bg-indigo-500"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                      }`}
                    >
                      {studentCount}
                    </span>
                  )}
              </button>
            );
          })}
        </div>
      </aside>
    </>
  );
});

export default TabNavigation;
