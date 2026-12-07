/**
 * Small coloured dots for the people at a place (a page or theme in a sidebar) or selecting a
 * node (the layer tree). The names are in a visually hidden label, so the dots are not just colour.
 */

import { Group, Tooltip, VisuallyHidden } from "@mantine/core";
import { useTranslation } from "react-i18next";
import type { PeerEntry } from "../collab-store";

const MAX_DOTS = 3;

export function PeerDots({ entries }: { entries: PeerEntry[] }) {
  const { t } = useTranslation("collab");
  if (entries.length === 0) return null;

  const shown = entries.slice(0, MAX_DOTS);
  const names = entries.map((entry) => entry.peer.name).join(", ");

  return (
    <Group gap={2} wrap="nowrap">
      <VisuallyHidden>{t("dots.here", { names })}</VisuallyHidden>
      {shown.map((entry) => (
        <Tooltip key={entry.peer.clientId} label={entry.peer.name} withArrow>
          <span
            aria-hidden
            style={{
              display: "inline-block",
              width: 8,
              height: 8,
              borderRadius: "50%",
              background: entry.peer.color,
              boxShadow: "0 0 0 1px var(--mantine-color-body)",
            }}
          />
        </Tooltip>
      ))}
    </Group>
  );
}
