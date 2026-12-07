import { Code, ScrollAreaAutosize } from "@mantine/core";
import { lazy, Suspense } from "react";

// Lazy: the highlighter (@mantine/code-highlight + highlight.js) stays out of the main chunk.
const HighlightedCode = lazy(() =>
  import("./HighlightedCode").then((module) => ({ default: module.HighlightedCode })),
);

/** Source file extensions the export produces. */
export type CodeFileLanguage = "tsx" | "ts" | "jsx" | "js";

export function languageOfPath(path: string): CodeFileLanguage {
  const extension = path.slice(path.lastIndexOf(".") + 1);
  return extension === "ts" || extension === "jsx" || extension === "js" ? extension : "tsx";
}

/** Shown while the highlighter loads, so the code is readable right away. */
function PlainCode({ code }: { code: string }) {
  return (
    <ScrollAreaAutosize mah="55vh" type="auto">
      <Code block data-testid="export-plain-code">
        {code}
      </Code>
    </ScrollAreaAutosize>
  );
}

export interface ExportCodeViewProps {
  code: string;
  language: CodeFileLanguage;
}

export function ExportCodeView({ code, language }: ExportCodeViewProps) {
  const highlightLanguage = language === "tsx" || language === "ts" ? "typescript" : "javascript";
  return (
    <Suspense fallback={<PlainCode code={code} />}>
      <HighlightedCode code={code} language={highlightLanguage} />
    </Suspense>
  );
}
