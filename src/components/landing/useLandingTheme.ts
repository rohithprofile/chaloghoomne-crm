"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

const THEME_STORAGE_KEY = "cg-theme";
const THEME_CHANGE_EVENT = "cg-theme-change";

function readStoredDarkTheme(): boolean {
  if (typeof window === "undefined") {
    return false;
  }
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark";
  } catch {
    return false;
  }
}

function subscribeTheme(onStoreChange: () => void): () => void {
  if (typeof window === "undefined") {
    return () => {};
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === THEME_STORAGE_KEY) {
      onStoreChange();
    }
  };

  window.addEventListener("storage", handleStorage);
  window.addEventListener(THEME_CHANGE_EVENT, onStoreChange);
  return () => {
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener(THEME_CHANGE_EVENT, onStoreChange);
  };
}

function applyThemeClasses(isDark: boolean): void {
  if (typeof document === "undefined") return;
  document.documentElement.classList.toggle("fy-dark", isDark);
  document.documentElement.classList.toggle("dark", isDark);
}

export function useLandingTheme() {
  const isDark = useSyncExternalStore(
    subscribeTheme,
    readStoredDarkTheme,
    () => false,
  );

  useEffect(() => {
    applyThemeClasses(isDark);
  }, [isDark]);

  const setDark = useCallback((next: boolean) => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next ? "dark" : "light");
    } catch {
      // Ignore storage access failures in restricted environments
    }
    applyThemeClasses(next);
    window.dispatchEvent(new Event(THEME_CHANGE_EVENT));
  }, []);

  const toggleTheme = useCallback(() => {
    setDark(!isDark);
  }, [isDark, setDark]);

  return { isDark, setDark, toggleTheme };
}
