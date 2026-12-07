/**
 * Font Search Input with debounce and clear button
 */

import { TextInput, CloseButton } from "@mantine/core";
import { IconSearch } from "@tabler/icons-react";
import { useDebouncedCallback } from "@mantine/hooks";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { focusOnMount } from "@mantinebuilder/shared/utils";

interface FontSearchInputProps {
  value: string;
  onChange: (value: string) => void;
  debounceMs?: number;
}

export function FontSearchInput({ value, onChange, debounceMs = 150 }: FontSearchInputProps) {
  const { t } = useTranslation("editor");
  const [localValue, setLocalValue] = useState(value);
  const [syncedValue, setSyncedValue] = useState(value);

  // Sync local value when the external value changes (adjusted during render, not in an effect)
  if (value !== syncedValue) {
    setSyncedValue(value);
    setLocalValue(value);
  }

  const debouncedOnChange = useDebouncedCallback((newValue: string) => {
    onChange(newValue);
  }, debounceMs);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.currentTarget.value;
    setLocalValue(newValue);
    debouncedOnChange(newValue);
  };

  const handleClear = () => {
    setLocalValue("");
    onChange("");
  };

  return (
    <TextInput
      ref={focusOnMount}
      value={localValue}
      onChange={handleChange}
      leftSection={<IconSearch size="1rem" />}
      rightSection={
        localValue.length > 0 ? (
          <CloseButton size="sm" onClick={handleClear} aria-label={t("clearSearch")} />
        ) : null
      }
      placeholder={t("searchFonts")}
      size="sm"
    />
  );
}
