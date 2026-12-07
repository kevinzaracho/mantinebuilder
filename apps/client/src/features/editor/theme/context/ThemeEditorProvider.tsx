import { ReactNode } from "react";
import { ThemeEditorContext, ThemeEditorContextValue } from "./ThemeEditorContext";

export function ThemeEditorProvider({
  children,
  value,
}: {
  children: ReactNode;
  value: ThemeEditorContextValue;
}) {
  return <ThemeEditorContext.Provider value={value}>{children}</ThemeEditorContext.Provider>;
}
