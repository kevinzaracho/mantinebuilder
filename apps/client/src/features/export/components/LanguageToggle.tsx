import { SegmentedControl } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { ExportLanguage } from "../types";

export interface LanguageToggleProps {
  value: ExportLanguage;
  onChange: (value: ExportLanguage) => void;
  /** Pages are TSX / JSX files, the theme is a TS / JS file. */
  kind: "page" | "theme";
}

export function LanguageToggle({ value, onChange, kind }: LanguageToggleProps) {
  const { t } = useTranslation("export");
  return (
    <SegmentedControl
      size="xs"
      aria-label={t("language")}
      value={value}
      onChange={(next) => onChange(next === "jsx" ? "jsx" : "tsx")}
      data={[
        { value: "tsx", label: kind === "page" ? "TSX" : "TS" },
        { value: "jsx", label: kind === "page" ? "JSX" : "JS" },
      ]}
    />
  );
}
