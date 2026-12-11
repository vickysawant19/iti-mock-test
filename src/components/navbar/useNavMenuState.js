import { useCallback, useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate } from "react-router-dom";
import { useTheme } from "@/ThemeProvider";
import authService from "@/services/auth/auth.service";
import userProfileService from "@/services/auth/userProfileService";
import { removeUser, selectUser, selectUserLoading } from "@/store/userSlice";
import { addProfile, removeProfile, selectProfile } from "@/store/profileSlice";
import { clearActiveBatch, setActiveBatch } from "@/store/activeBatchSlice";
import { menuConfig, pathToHeading } from "./navMenu";

export const SIDEBAR_STORAGE_KEY = "iti_app_sidebar_collapsed";

export function readInitialSidebarCollapsed() {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function matchesRoutePattern(pattern, pathname) {
  if (pattern === "/") return pathname === "/";
  const patternParts = pattern.split("/").filter(Boolean);
  const pathParts = pathname.split("/").filter(Boolean);
  return (
    patternParts.length <= pathParts.length &&
    patternParts.every(
      (part, index) => part.startsWith(":") || part === pathParts[index]
    )
  );
}

export function useNavMenuState() {
  const user = useSelector(selectUser);
  const isLoading = useSelector(selectUserLoading);
  const profile = useSelector(selectProfile);
  const { activeBatchId, userBatches } = useSelector((state) => state.activeBatch);

  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { theme, setTheme } = useTheme();

  const [isLogoutLoading, setIsLogoutLoading] = useState(false);
  const [expandedGroup, setExpandedGroup] = useState("");

  const isTeacher = Boolean(user?.labels?.includes("Teacher"));
  const isAdmin = Boolean(user?.labels?.includes("admin"));
  const isStudent = Boolean(user && !isTeacher && !isAdmin);
  const isStudentEnrolled = !isStudent || (userBatches?.length || 0) > 0;
  const hasNoBatches = !userBatches || userBatches.length === 0;

  const dynamicBatchRoute = location.pathname.match(
    /^\/batches\/[^/]+\/(settings|students|records)$/
  );
  const dynamicHeading = dynamicBatchRoute
    ? {
        settings: "Batch Settings",
        students: "Manage Enrollment",
        records: "Batch Records & Activity",
      }[dynamicBatchRoute[1]]
    : "";
  const currentHeading = pathToHeading[location.pathname] || dynamicHeading;

  useEffect(() => {
    const activeGroup = menuConfig.find(
      (item) =>
        item.group &&
        item.children?.some((child) =>
          (child.activePaths || [child.path]).some((path) =>
            matchesRoutePattern(path, location.pathname)
          )
        )
    );
    if (activeGroup?.group) {
      setExpandedGroup(activeGroup.group);
    }
  }, [location.pathname]);

  const hasRole = useCallback(
    (roles) => {
      if (!roles) return true;
      return roles.some((role) => {
        if (role === "teacher") return isTeacher;
        if (role === "admin") return isAdmin;
        if (role === "student") return isStudent;
        return false;
      });
    },
    [isTeacher, isAdmin, isStudent]
  );

  const visibleMenuGroups = useMemo(() => {
    return menuConfig
      .map((configItem) => {
        if (configItem.roles && !hasRole(configItem.roles)) return null;
        if (configItem.requiresAuth && !user) return null;
        if (configItem.requiresBatch && !isStudentEnrolled) return null;

        const rawChildren = configItem.group
          ? configItem.children
          : configItem.items || [];

        const visibleChildren = rawChildren
          .filter(
            (child) =>
              (!child.requiresAuth || user) &&
              (!child.roles || hasRole(child.roles)) &&
              (!child.requiresBatch || isStudentEnrolled) &&
              (!child.hideIfNoBatch || !hasNoBatches)
          )
          .map((child) => ({
            ...child,
            resolvedLabel:
              child.teacherLabel && child.studentLabel
                ? isTeacher
                  ? child.teacherLabel
                  : child.studentLabel
                : child.label,
          }));

        if (visibleChildren.length === 0) return null;

        return {
          ...configItem,
          children: visibleChildren,
        };
      })
      .filter(Boolean);
  }, [hasRole, user, isStudentEnrolled, hasNoBatches, isTeacher]);

  const handleLogout = useCallback(async () => {
    if (isLoading || !user) return;
    try {
      setIsLogoutLoading(true);
      await authService.logout();
      userProfileService.clearCache();
      dispatch(removeUser());
      dispatch(removeProfile());
      dispatch(clearActiveBatch());
      navigate("/");
    } catch (error) {
      console.error(error);
    } finally {
      setIsLogoutLoading(false);
    }
  }, [isLoading, user, dispatch, navigate]);

  const toggleTheme = useCallback(() => {
    setTheme(theme === "dark" ? "light" : "dark");
  }, [theme, setTheme]);

  const handleBatchSwitch = useCallback(
    (batchId) => {
      if (!batchId || batchId === activeBatchId || !user?.$id) return;
      dispatch(
        setActiveBatch({
          batchId,
          userId: user.$id,
          isTeacher,
          currentBatches: userBatches,
        })
      );
    },
    [activeBatchId, dispatch, user?.$id, isTeacher, userBatches]
  );

  const handleAvatarUpdate = useCallback(
    async (newUrl) => {
      if (profile && profile.$id) {
        const updated = { ...profile, profileImage: newUrl };
        dispatch(addProfile({ data: updated }));
        await userProfileService.patchUserProfile(profile.$id, {
          profileImage: newUrl,
        });
      }
    },
    [profile, dispatch]
  );

  return {
    user,
    isLoading,
    profile,
    isTeacher,
    isAdmin,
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
    pathname: location.pathname,
  };
}
