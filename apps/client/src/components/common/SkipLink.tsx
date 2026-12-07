import { useTranslation } from "react-i18next";
import classes from "./SkipLink.module.css";

interface SkipLinkProps {
  /** Id of the element the link jumps to (the main landmark). */
  targetId: string;
}

/**
 * First focusable element of every screen: hidden until it receives keyboard focus, then it jumps
 * over the navigation straight to the content.
 */
export function SkipLink({ targetId }: SkipLinkProps) {
  const { t } = useTranslation("common");

  return (
    <a
      href={`#${targetId}`}
      className={classes.skipLink}
      onClick={(event) => {
        const target = document.getElementById(targetId);
        if (!target) return;
        event.preventDefault();
        target.focus();
        target.scrollIntoView({ block: "start" });
      }}
    >
      {t("shell.skipToContent")}
    </a>
  );
}
