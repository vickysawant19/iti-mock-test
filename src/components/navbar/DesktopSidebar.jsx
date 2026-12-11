/* eslint-disable react/prop-types */
import { memo, useCallback, useState } from "react";
import NavMenuContent from "./NavMenuContent";
import {
  readInitialSidebarCollapsed,
  SIDEBAR_STORAGE_KEY,
  useNavMenuState,
} from "./useNavMenuState";

function DesktopSidebarInner({ collapsed: controlledCollapsed, onToggleCollapse }) {
  const navState = useNavMenuState();
  const [internalCollapsed, setInternalCollapsed] = useState(
    readInitialSidebarCollapsed
  );

  const isControlled = typeof controlledCollapsed === "boolean";
  const isCollapsed = isControlled ? controlledCollapsed : internalCollapsed;

  const handleToggleCollapse = useCallback(() => {
    if (onToggleCollapse) {
      onToggleCollapse();
      return;
    }
    setInternalCollapsed((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? "1" : "0");
      } catch {
        // Ignore storage write errors in restricted contexts
      }
      return next;
    });
  }, [onToggleCollapse]);

  return (
    <aside
      aria-label="Desktop navigation sidebar"
      className={`hidden lg:flex flex-col shrink-0 sticky top-0 h-screen z-30 border-r border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden transition-[width] duration-200 ease-out motion-reduce:transition-none ${
        isCollapsed ? "w-[68px]" : "w-60 xl:w-64"
      }`}
    >
      <NavMenuContent
        navState={navState}
        variant="desktop"
        collapsed={isCollapsed}
        onToggleCollapse={handleToggleCollapse}
      />
    </aside>
  );
}

export const DesktopSidebar = memo(DesktopSidebarInner);
export default DesktopSidebar;
