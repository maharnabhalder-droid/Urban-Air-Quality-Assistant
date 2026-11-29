/** Persists and applies the Light/Dark atmosphere theme on document.documentElement. */
"use client";

import { useEffect, useState } from "react";

const THEME_STORAGE_KEY = "urban-air-theme-v1";

/**
 * Manages Light/Dark theme state, localStorage persistence, and root dataset attribute.
 * @returns {{ themeMode: "dark" | "light", toggleTheme: () => void }}
 */
export function useThemeMode() {
  const [themeMode, setThemeMode] = useState("dark");

  useEffect(() => {
    try {
      const savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
      if (savedTheme === "light" || savedTheme === "dark") {
        setThemeMode(savedTheme);
      }
    } catch {
      // Ignore storage errors.
    }
  }, []);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = themeMode;
    }
  }, [themeMode]);

  const toggleTheme = () => {
    setThemeMode((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, next);
      } catch {
        // Ignore storage errors.
      }
      return next;
    });
  };

  return { themeMode, toggleTheme };
}
