/**
 * Syntax highlighted code. This file is loaded lazily (see ExportCodeView): it pulls in
 * @mantine/code-highlight and highlight.js, which the rest of the app does not need.
 */

import {
  CodeHighlight,
  CodeHighlightAdapterProvider,
  type CodeHighlightAdapter,
} from "@mantine/code-highlight";
import { ScrollAreaAutosize } from "@mantine/core";
import hljs from "highlight.js/lib/core";
import javascript from "highlight.js/lib/languages/javascript";
import typescript from "highlight.js/lib/languages/typescript";
import xml from "highlight.js/lib/languages/xml";
import classes from "./HighlightedCode.module.css";

// JSX inside the javascript and typescript grammars is highlighted through the xml grammar.
hljs.registerLanguage("javascript", javascript);
hljs.registerLanguage("typescript", typescript);
hljs.registerLanguage("xml", xml);

/** Highlighting 220 KB of code takes about 60 ms. Past this size the code is shown as plain text. */
export const MAX_HIGHLIGHT_CHARS = 200_000;

export type HighlightLanguage = "typescript" | "javascript";

const adapter: CodeHighlightAdapter = {
  getHighlighter:
    () =>
    ({ code, language }) => {
      if (
        language === undefined ||
        code.length > MAX_HIGHLIGHT_CHARS ||
        !hljs.getLanguage(language)
      ) {
        return { highlightedCode: code, isHighlighted: false };
      }
      return {
        highlightedCode: hljs.highlight(code, { language, ignoreIllegals: true }).value,
        isHighlighted: true,
        codeElementProps: { className: `hljs language-${language}` },
      };
    },
};

export interface HighlightedCodeProps {
  code: string;
  language: HighlightLanguage;
}

export function HighlightedCode({ code, language }: HighlightedCodeProps) {
  return (
    <CodeHighlightAdapterProvider adapter={adapter}>
      <ScrollAreaAutosize mah="55vh" type="auto">
        <CodeHighlight
          code={code}
          language={language}
          className={classes.code}
          withLineNumbers
          withCopyButton={false}
          withBorder
          radius="sm"
        />
      </ScrollAreaAutosize>
    </CodeHighlightAdapterProvider>
  );
}
