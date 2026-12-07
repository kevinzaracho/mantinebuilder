/**
 * Hook for managing recent fonts with localStorage
 */

import { useState, useCallback } from "react";

const STORAGE_KEY = "font-picker-recent";
const MAX_RECENT_FONTS = 10;

function loadRecentFonts(): string[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Ignore errors
  }
  return [];
}

export function useRecentFonts() {
  // Initialize state from localStorage
  const [recentFonts, setRecentFonts] = useState<string[]>(loadRecentFonts);

  const addRecentFont = useCallback((fontId: string) => {
    setRecentFonts((prev) => {
      // Remove if already exists, then add to front
      const filtered = prev.filter((id) => id !== fontId);
      const updated = [fontId, ...filtered].slice(0, MAX_RECENT_FONTS);

      // Save to localStorage
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore errors
      }

      return updated;
    });
  }, []);

  const clearRecentFonts = useCallback(() => {
    setRecentFonts([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore errors
    }
  }, []);

  return {
    recentFonts,
    addRecentFont,
    clearRecentFonts,
  };
}
