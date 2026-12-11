/* eslint-disable react/prop-types */
import { memo } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ChevronDown,
  GraduationCap,
  LogOut,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Sun,
  User,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import InteractiveAvatar from "@/components/components/InteractiveAvatar";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Skeleton } from "@/components/ui/skeleton";
import logo from "@/assets/itimitra-logo.webp";
import { matchesRoutePattern } from "./useNavMenuState";

const NavMenuContent = memo(function NavMenuContent({
  navState,
  variant = "mobile", // "mobile" | "desktop"
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}) {
  const navigate = useNavigate();
  const {
    user,
    isLoading,
    profile,
    isTeacher,
    isStudent,
    activeBatchId,
    userBatches,
    currentHeading,
    expandedGroup,
    setExpandedGroup,
    visibleMenuGroups,
    theme,
    toggleTheme,
    isLogoutLoading,
    handleLogout,
    handleBatchSwitch,
    handleAvatarUpdate,
    pathname,
  } = navState;

  const isActiveChild = (child, linkIsActive) =>
    child.activePaths
      ? child.activePaths.some((p) => matchesRoutePattern(p, pathname))
      : linkIsActive;

  const activeBatchesList = (userBatches || []).filter(
    (b) =>
      b &&
      (b.isActive === true ||
        b.isActive === undefined ||
        b.$id === activeBatchId)
  );

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-slate-900">
      {/* Header */}
      {variant === "mobile" ? (
        <div className="border-b border-slate-200/80 px-4 pb-4 pt-5 dark:border-slate-800">
          <div className="flex items-center gap-3 pr-8">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-indigo-50 ring-1 ring-indigo-100 dark:bg-indigo-950/50 dark:ring-indigo-900/60">
              <img src={logo} alt="" className="h-9 w-9 object-contain" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-slate-900 dark:text-white">
                {currentHeading || "Main menu"}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <GraduationCap className="h-3.5 w-3.5" /> ITI Mitra
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`flex h-12 shrink-0 items-center border-b border-slate-200/70 dark:border-slate-800/80 px-3 ${
            collapsed ? "justify-center" : "justify-between"
          }`}
        >
          {!collapsed && (
            <NavLink
              to="/"
              className="flex items-center gap-2 min-w-0 group"
            >
              <img
                src={logo}
                alt="ITI Mitra"
                className="h-7 w-7 object-contain shrink-0 transition-transform duration-200 group-hover:scale-105"
              />
              <span className="truncate text-sm font-extrabold tracking-tight text-slate-900 dark:text-white">
                ITI Mitra
              </span>
            </NavLink>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 dark:hover:text-slate-200 dark:hover:bg-slate-800 transition-colors shrink-0"
            title={collapsed ? "Expand navigation" : "Collapse navigation"}
            aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        </div>
      )}

      {/* User & Active Batch Switcher (shown in expanded/mobile mode) */}
      {!collapsed && (
        <div className="border-b border-slate-100 px-3 py-3 dark:border-slate-800">
          {isLoading ? (
            <div className="flex items-center gap-3">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-16" />
              </div>
            </div>
          ) : user ? (
            <div className="flex flex-col gap-2.5">
              {variant === "mobile" && (
                <div className="flex items-center gap-3 p-2.5 bg-gradient-to-r from-indigo-50/70 to-blue-50/60 dark:from-indigo-950/40 dark:to-slate-900 rounded-xl border border-indigo-100/70 dark:border-indigo-900/40">
                  <InteractiveAvatar
                    src={profile?.profileImage}
                    fallbackText={profile?.userName?.charAt(0) || "U"}
                    userId={profile?.userId || user?.$id}
                    editable={true}
                    onImageUpdate={handleAvatarUpdate}
                    className="h-10 w-10 shrink-0 ring-2 ring-indigo-200/60 dark:ring-indigo-800/40 rounded-xl"
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {profile?.userName || "User"}
                    </p>
                    <NavLink
                      to="/profile"
                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
                      onClick={() => onNavigate?.()}
                    >
                      View Profile
                    </NavLink>
                  </div>
                </div>
              )}

              {(isTeacher || isStudent) && activeBatchesList.length > 0 && (
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-widest px-1">
                    Active Batch
                  </span>
                  <Select value={activeBatchId || ""} onValueChange={handleBatchSwitch}>
                    <SelectTrigger className="w-full h-9 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/70 border-slate-200/80 dark:border-slate-700 font-medium">
                      <SelectValue placeholder="Select a batch" />
                    </SelectTrigger>
                    <SelectContent>
                      {activeBatchesList.map((b) => (
                        <SelectItem key={b.$id} value={b.$id}>
                          {b.BatchName || b.$id}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          ) : (
            <div className="text-xs text-slate-500 dark:text-slate-400 px-1">
              Sign in to access your batch tools
            </div>
          )}
        </div>
      )}

      {/* Navigation Links */}
      <ScrollArea className="min-h-0 flex-1 px-2 py-3">
        {collapsed ? (
          <div className="flex flex-col items-center gap-1.5">
            {visibleMenuGroups.map((configItem, gIdx) => (
              <div key={configItem.group || gIdx} className="w-full flex flex-col items-center gap-1">
                {gIdx > 0 && (
                  <div className="my-1 h-px w-8 bg-slate-200 dark:bg-slate-800" />
                )}
                {configItem.children.map((child, idx) => {
                  const Icon = child.icon;
                  return (
                    <NavLink
                      key={child.path || idx}
                      to={child.path}
                      title={child.resolvedLabel}
                      aria-label={child.resolvedLabel}
                      onClick={(e) => {
                        if (isLoading) {
                          e.preventDefault();
                          return;
                        }
                        onNavigate?.();
                      }}
                      className={({ isActive }) => {
                        const active = isActiveChild(child, isActive);
                        return `relative group flex h-10 w-10 items-center justify-center rounded-xl transition-all duration-150 ${
                          active
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300 shadow-2xs"
                            : "text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                        }`;
                      }}
                    >
                      {({ isActive }) => {
                        const active = isActiveChild(child, isActive);
                        return (
                          <>
                            {active && (
                              <span
                                aria-hidden="true"
                                className="absolute -left-2 top-2 bottom-2 w-1 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                              />
                            )}
                            <Icon className="h-4 w-4 shrink-0" />
                          </>
                        );
                      }}
                    </NavLink>
                  );
                })}
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-1.5">
            {visibleMenuGroups.map((configItem, index) => {
              if (!configItem.group) {
                return configItem.children.map((child, idx) => {
                  const Icon = child.icon;
                  return (
                    <NavLink
                      key={child.path || idx}
                      to={child.path}
                      onClick={(e) => {
                        if (isLoading) {
                          e.preventDefault();
                          return;
                        }
                        onNavigate?.();
                      }}
                      className={({ isActive }) => {
                        const active = isActiveChild(child, isActive);
                        return `relative group flex items-center gap-3 rounded-xl px-2.5 py-2 text-sm transition-all ${
                          active
                            ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold"
                            : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70"
                        }`;
                      }}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{child.resolvedLabel}</span>
                    </NavLink>
                  );
                });
              }

              const GroupIcon = configItem.icon;
              const isOpen = expandedGroup === configItem.group;
              const groupHasActive = configItem.children.some((c) =>
                isActiveChild(c, pathname === c.path)
              );

              return (
                <section key={configItem.group || index} className="w-full">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() =>
                      setExpandedGroup((curr) =>
                        curr === configItem.group ? "" : configItem.group
                      )
                    }
                    className={`group flex h-10 w-full items-center justify-between rounded-xl px-2.5 text-sm font-semibold transition-colors ${
                      isOpen || groupHasActive
                        ? "bg-slate-100/90 text-slate-950 dark:bg-slate-800/80 dark:text-white"
                        : "text-slate-700 hover:bg-slate-100/70 dark:text-slate-300 dark:hover:bg-slate-800/60"
                    }`}
                  >
                    <span className="flex min-w-0 items-center gap-2.5">
                      <span
                        className={`p-1.5 rounded-lg shrink-0 ${
                          isOpen || groupHasActive
                            ? "bg-white text-indigo-600 shadow-2xs dark:bg-indigo-950/80 dark:text-indigo-300"
                            : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                        }`}
                      >
                        <GroupIcon className="h-3.5 w-3.5" />
                      </span>
                      <span className="truncate">{configItem.group}</span>
                    </span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    />
                  </button>

                  <div
                    aria-hidden={!isOpen}
                    inert={!isOpen ? "" : undefined}
                    className={`grid transition-[grid-template-rows] duration-200 ease-out ${
                      isOpen ? "grid-rows-[1fr]" : "grid-rows-[0fr]"
                    }`}
                  >
                    <div className="min-h-0 overflow-hidden">
                      <div className="ml-4 mt-1 space-y-0.5 border-l border-slate-200 pl-2.5 dark:border-slate-800">
                        {configItem.children.map((child, idx) => {
                          const ChildIcon = child.icon;
                          return (
                            <NavLink
                              key={child.path || idx}
                              to={child.path}
                              onClick={(e) => {
                                if (isLoading) {
                                  e.preventDefault();
                                  return;
                                }
                                onNavigate?.();
                              }}
                              className={({ isActive }) => {
                                const active = isActiveChild(child, isActive);
                                return `relative group flex min-h-9 w-full items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-[13px] transition-all duration-150 ${
                                  active
                                    ? "bg-indigo-50 text-indigo-700 font-semibold dark:bg-indigo-950/60 dark:text-indigo-300 shadow-2xs"
                                    : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-950 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-white font-medium"
                                } ${isLoading ? "pointer-events-none opacity-50" : "cursor-pointer"}`;
                              }}
                            >
                              {({ isActive }) => {
                                const active = isActiveChild(child, isActive);
                                return (
                                  <>
                                    {active && (
                                      <span
                                        aria-hidden="true"
                                        className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-indigo-600 dark:bg-indigo-400"
                                      />
                                    )}
                                    <ChildIcon className="h-3.5 w-3.5 shrink-0 opacity-80 group-hover:opacity-100" />
                                    <span className="truncate">{child.resolvedLabel}</span>
                                  </>
                                );
                              }}
                            </NavLink>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </ScrollArea>

      {/* Footer Actions */}
      <div
        className={`space-y-1.5 border-t border-slate-100 bg-white/95 dark:border-slate-800 dark:bg-slate-900/95 ${
          collapsed
            ? "p-2 flex flex-col items-center"
            : "p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        }`}
      >
        {variant === "mobile" && (
          <Button
            variant="outline"
            size="sm"
            className="h-9 w-full justify-start gap-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800"
            onClick={toggleTheme}
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
            {theme === "dark" ? "Light Mode" : "Dark Mode"}
          </Button>
        )}

        {isLoading ? (
          <Skeleton className="h-9 w-full" />
        ) : user ? (
          <Button
            variant="ghost"
            size={collapsed ? "icon" : "sm"}
            className={`h-9 rounded-xl text-red-600 transition-colors hover:bg-red-500/10 hover:text-red-600 dark:text-red-400 dark:hover:text-red-400 ${
              collapsed ? "w-10 justify-center" : "w-full justify-start gap-2.5"
            }`}
            title={collapsed ? "Logout" : undefined}
            onClick={() => {
              if (!isLoading) {
                handleLogout();
                onNavigate?.();
              }
            }}
            disabled={isLogoutLoading || isLoading}
          >
            {isLogoutLoading ? (
              <div className="h-4 w-4 border-2 border-current border-r-transparent rounded-full animate-spin" />
            ) : (
              <LogOut className="h-4 w-4" />
            )}
            {!collapsed && (isLogoutLoading ? "Logging out..." : "Logout")}
          </Button>
        ) : (
          !collapsed && (
            <div className="space-y-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="h-9 w-full justify-start gap-2.5 rounded-xl text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                onClick={() => {
                  onNavigate?.();
                  navigate("/login");
                }}
                disabled={isLoading}
              >
                <User className="h-4 w-4" />
                Login
              </Button>
              <Button
                variant="default"
                size="sm"
                className="h-9 w-full justify-start gap-2.5 rounded-xl bg-indigo-600 font-semibold text-white hover:bg-indigo-700"
                onClick={() => {
                  onNavigate?.();
                  navigate("/signup");
                }}
                disabled={isLoading}
              >
                <User className="h-4 w-4" />
                SignUp
              </Button>
            </div>
          )
        )}
      </div>
    </div>
  );
});

export default NavMenuContent;
