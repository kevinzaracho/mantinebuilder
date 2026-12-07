/**
 * Hook for managing font picker local state
 */

import { useState, useCallback } from "react";
import { FontPickerState, FontCategory, DEFAULT_PREVIEW_TEXT, DEFAULT_PREVIEW_SIZE } from "./types";

const STORAGE_KEY = "font-picker-preferences";

interface StoredPreferences {
  previewText: string;
  previewSize: number;
}

function loadPreferences(): Partial<StoredPreferences> {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      return JSON.parse(stored);
    }
  } catch {
    // Ignore errors
  }
  return {};
}

function savePreferences(prefs: StoredPreferences) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // Ignore errors
  }
}

export function useFontPickerState() {
  const storedPrefs = loadPreferences();

  const [state, setState] = useState<FontPickerState>({
    search: "",
    category: "all",
    previewText: storedPrefs.previewText ?? DEFAULT_PREVIEW_TEXT,
    previewSize: storedPrefs.previewSize ?? DEFAULT_PREVIEW_SIZE,
  });

  const setSearch = useCallback((search: string) => {
    setState((prev) => ({ ...prev, search }));
  }, []);

  const setCategory = useCallback((category: FontCategory) => {
    setState((prev) => ({ ...prev, category }));
  }, []);

  const setPreviewText = useCallback((previewText: string) => {
    setState((prev) => {
      const newState = { ...prev, previewText };
      savePreferences({ previewText, previewSize: prev.previewSize });
      return newState;
    });
  }, []);

  const setPreviewSize = useCallback((previewSize: number) => {
    setState((prev) => {
      const newState = { ...prev, previewSize };
      savePreferences({ previewText: prev.previewText, previewSize });
      return newState;
    });
  }, []);

  const reset = useCallback(() => {
    setState({
      search: "",
      category: "all",
      previewText: storedPrefs.previewText ?? DEFAULT_PREVIEW_TEXT,
      previewSize: storedPrefs.previewSize ?? DEFAULT_PREVIEW_SIZE,
    });
  }, [storedPrefs.previewText, storedPrefs.previewSize]);

  return {
    state,
    setSearch,
    setCategory,
    setPreviewText,
    setPreviewSize,
    reset,
  };
}
