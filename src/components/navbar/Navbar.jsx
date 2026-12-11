/* eslint-disable react/prop-types */
import { useState } from "react";
import { NavLink } from "react-router-dom";
import { Menu, User, LogOut, Sun, Moon, Bell } from "lucide-react";

import {
  Sheet,
  SheetContent,
  SheetTrigger,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Skeleton } from "@/components/ui/skeleton";

import logo from "@/assets/itimitra-logo.webp";
import { useNotifications } from "@/hooks/useNotifications";
import NotificationPanel from "@/components/notifications/NotificationPanel";
import OnlineIndicator from "@/components/components/OnlineIndicator";
import { fixProfileImage } from "@/services/core/appwriteClient";
import { useNavMenuState } from "./useNavMenuState";
import NavMenuContent from "./NavMenuContent";

const Navbar = ({
  isNavOpen,
  setIsNavOpen,
  isSidebarCollapsed = false,
  hideDesktopSidebar = false,
}) => {
  const navState = useNavMenuState();
  const {
    user,
    isLoading,
    profile,
    isTeacher,
    isAdmin,
    currentHeading,
    theme,
    toggleTheme,
    isLogoutLoading,
    handleLogout,
  } = navState;

  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const { notifications, notifCount } = useNotifications();

  const renderUserMenu = () => {
    if (user) {
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8 rounded-full hover:bg-pink-50 dark:hover:bg-pink-950/30 transition-all ring-2 ring-transparent hover:ring-pink-200 dark:hover:ring-pink-900/50"
            >
              <div className="relative">
                <Avatar className="h-7 w-7 sm:h-8 sm:w-8">
                  <AvatarImage src={fixProfileImage(profile?.profileImage)} />
                  <AvatarFallback className="bg-gradient-to-tr from-pink-600 to-purple-600 text-white font-medium text-xs">
                    {profile?.userName?.charAt(0) || "U"}
                  </AvatarFallback>
                </Avatar>
                <OnlineIndicator
                  userId={user?.$id}
                  size="sm"
                  className="absolute -bottom-0.5 -right-0.5 ring-2 ring-white dark:ring-slate-950"
                />
              </div>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            className="w-64 rounded-2xl border border-slate-200/60 dark:border-slate-800 shadow-2xl p-2 bg-white/95 dark:bg-slate-950/95 backdrop-blur-xl mt-1"
          >
            <div className="flex items-center justify-start gap-3 p-3 bg-gradient-to-br from-pink-500/10 to-purple-500/10 dark:from-pink-500/20 dark:to-purple-500/20 rounded-xl mb-2 border border-pink-100/50 dark:border-pink-900/30">
              <Avatar className="h-12 w-12 ring-2 ring-pink-500/30 dark:ring-pink-500/50 shadow-sm">
                <AvatarImage src={fixProfileImage(profile?.profileImage)} />
                <AvatarFallback className="bg-gradient-to-r from-pink-600 to-purple-600 text-white font-semibold shadow-inner">
                  {profile?.userName?.charAt(0) || "U"}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col space-y-1 overflow-hidden">
                {profile?.userName ? (
                  <p
                    className="font-bold text-sm text-slate-900 dark:text-white truncate"
                    title={profile.userName}
                  >
                    {profile.userName}
                  </p>
                ) : (
                  <p className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    User
                  </p>
                )}
                <p className="text-xs text-slate-500 dark:text-slate-400 font-medium capitalize truncate">
                  {isTeacher ? "Teacher" : isAdmin ? "Admin" : "Student"}
                </p>
              </div>
            </div>

            <DropdownMenuItem asChild>
              <NavLink
                to="/profile"
                className="flex items-center gap-3 cursor-pointer p-2.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-900 transition-colors duration-200 group"
              >
                <div className="bg-blue-100 dark:bg-blue-900/40 p-2 rounded-lg text-blue-600 dark:text-blue-400 group-hover:scale-105 transition-transform duration-200 shadow-sm">
                  <User className="h-4 w-4" />
                </div>
                <span className="font-semibold text-sm text-slate-700 dark:text-slate-200">
                  My Profile
                </span>
              </NavLink>
            </DropdownMenuItem>

            <div className="px-2 my-1">
              <div className="h-px bg-slate-200/50 dark:bg-slate-800 w-full" />
            </div>

            <DropdownMenuItem
              className="flex items-center gap-3 cursor-pointer p-2.5 rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors duration-200 group text-red-600 dark:text-red-400"
              onClick={handleLogout}
              disabled={isLogoutLoading}
            >
              <div className="bg-red-100 dark:bg-red-900/40 p-2 rounded-lg text-red-600 dark:text-red-400 group-hover:scale-105 transition-transform duration-200 shadow-sm">
                {isLogoutLoading ? (
                  <div className="h-4 w-4 border-2 border-current border-r-transparent rounded-full animate-spin" />
                ) : (
                  <LogOut className="h-4 w-4" />
                )}
              </div>
              <span className="font-semibold text-sm">
                {isLogoutLoading ? "Signing Out..." : "Sign Out"}
              </span>
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }

    return (
      <div className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="sm"
          asChild
          disabled={isLoading}
          className="h-7 sm:h-8 px-2.5 text-xs text-slate-600 dark:text-slate-300 hover:text-blue-600 dark:hover:text-blue-400"
        >
          <NavLink to="/login">Login</NavLink>
        </Button>
        <Button
          size="sm"
          asChild
          disabled={isLoading}
          className="h-7 sm:h-8 px-3 text-xs bg-gradient-to-r from-pink-600 to-purple-600 hover:from-pink-500 hover:to-purple-500 text-white rounded-xl font-semibold shadow-sm transition-all"
        >
          <NavLink to="/signup">SignUp</NavLink>
        </Button>
      </div>
    );
  };

  return (
    <nav
      aria-label="Primary navigation"
      className="sticky top-0 z-40 w-full border-b border-slate-200/70 bg-white/90 shadow-sm backdrop-blur-xl transition-colors duration-300 motion-reduce:transition-none dark:border-slate-800/80 dark:bg-slate-950/85"
    >
      <div className="flex h-12 items-center justify-between px-3 md:px-5 relative">
        <div className="flex items-center gap-2.5 md:gap-4 min-w-0">
          {/* Mobile/Tablet Sheet Trigger */}
          <Sheet open={isNavOpen} onOpenChange={setIsNavOpen}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden mr-0.5 h-8 w-8 rounded-xl transition-colors hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                aria-label="Open navigation menu"
                title="Open menu"
              >
                <Menu className="h-[18px] w-[18px] text-slate-700 dark:text-slate-300" />
                <span className="sr-only">Toggle menu</span>
              </Button>
            </SheetTrigger>

            <SheetContent
              side="left"
              className="w-[min(22rem,calc(100vw-1.5rem))] border-r border-slate-200/80 p-0 shadow-2xl dark:border-slate-800 sm:max-w-sm"
              onInteractOutside={() => setIsNavOpen(false)}
            >
              <SheetTitle className="sr-only">
                {currentHeading || "Navigation Menu"}
              </SheetTitle>
              <SheetDescription className="sr-only">
                Application navigation menu
              </SheetDescription>
              <NavMenuContent
                navState={navState}
                variant="mobile"
                onNavigate={() => setIsNavOpen(false)}
              />
            </SheetContent>
          </Sheet>

          {/* Logo and Page Heading */}
          <NavLink
            to="/"
            className="flex items-center gap-2 sm:gap-3 ml-0.5 md:ml-0 group transition-all duration-200 hover:opacity-90 min-w-0"
          >
            <img
              src={logo}
              alt="ITI"
              className={`h-8 w-8 sm:h-9 sm:w-9 object-contain transform group-hover:scale-105 transition-transform duration-200 shrink-0 ${
                !hideDesktopSidebar && !isSidebarCollapsed ? "lg:hidden" : ""
              }`}
            />
            {isLoading ? (
              <Skeleton className="h-5 w-24 sm:w-32 rounded-md" />
            ) : (
              <span className="font-extrabold text-xs sm:text-[15px] max-w-[140px] xs:max-w-[200px] sm:max-w-none truncate bg-gradient-to-br from-slate-800 to-slate-600 dark:from-white dark:to-slate-300 bg-clip-text text-transparent tracking-tight">
                {currentHeading || "ITI Dashboard"}
              </span>
            )}
          </NavLink>
        </div>

        <div className="flex items-center gap-2 md:gap-3 shrink-0">
          {/* Theme Toggle Button */}
          <Button
            variant="ghost"
            size="icon"
            onClick={toggleTheme}
            className="rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors h-8 w-8 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            {theme === "dark" ? (
              <Sun className="h-4 w-4" />
            ) : (
              <Moon className="h-4 w-4" />
            )}
            <span className="sr-only">Toggle theme</span>
          </Button>

          {/* Notification Bell */}
          {user && (
            <div className="relative">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setIsNotifOpen((o) => !o)}
                className="relative rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors h-8 w-8 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                {notifCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 min-w-[15px] h-[15px] px-1 bg-gradient-to-r from-red-500 to-pink-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center leading-none animate-in zoom-in-75 duration-200 shadow-sm border border-white dark:border-slate-900">
                    {notifCount > 9 ? "9+" : notifCount}
                  </span>
                )}
              </Button>
              <NotificationPanel
                notifications={notifications}
                isOpen={isNotifOpen}
                onClose={() => setIsNotifOpen(false)}
              />
            </div>
          )}

          {/* User Menu */}
          {renderUserMenu()}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
