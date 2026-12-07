import { notifications } from "@mantine/notifications";
import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { copyText } from "../lib/browser";

/** Copy to the clipboard with a short-lived `copied` flag the button turns into a confirmation. */
export function useCopy(resetAfterMs = 2000) {
  const { t } = useTranslation("export");
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = useCallback(
    async (text: string): Promise<boolean> => {
      const ok = await copyText(text);
      if (!ok) {
        notifications.show({ color: "red", message: t("copyFailed") });
        return false;
      }
      setCopied(true);
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), resetAfterMs);
      return true;
    },
    [resetAfterMs, t],
  );

  return { copied, copy };
}
