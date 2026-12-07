import { ActionIcon, Badge, Group, Tooltip } from "@mantine/core";
import { IconSquare, IconSquareOff } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useOutline } from "@components/outline/outline";
import { ColorSchemeMenu } from "./ColorSchemeMenu";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { ViewportMenuButton } from "@features/editor/page/iframe/ViewportMenuButton";

export function SidebarFooter() {
  return (
    <Group justify="center" py={"xs"} px="xs" wrap="wrap" gap="xs">
      <Group gap={"xs"}>
        <OutlineToggler />

        <ViewportMenuButton />

        <ColorSchemeMenu />
      </Group>

      <CanvasSizeBadge />
    </Group>
  );
}

function OutlineToggler() {
  const { t } = useTranslation("common");
  const { outline, setOutline } = useOutline();
  const label = t("globalOutline");

  return (
    <Tooltip label={label}>
      <ActionIcon
        variant="subtle"
        color="default"
        aria-label={label}
        aria-pressed={outline}
        onClick={() => {
          setOutline((prev) => !prev);
        }}
      >
        {outline ? <IconSquare size={"1.25rem"} aria-hidden /> : null}

        {!outline ? <IconSquareOff size={"1.25rem"} aria-hidden /> : null}
      </ActionIcon>
    </Tooltip>
  );
}

/** Rounds to one decimal, so the canvas size reads "736 × 7453.7" and never "736.00000001". */
export function formatCanvasPixels(value: number): string {
  return String(Math.round(value * 10) / 10);
}

/**
 * The canvas size while a page is on screen, labelled, so the numbers mean something. Hidden when
 * no canvas reports a size (start page, project overview).
 */
function CanvasSizeBadge() {
  const { t } = useTranslation("common");
  const canvasSize = usePageEditorStore((s) => s.canvasSize);

  if (!canvasSize) return null;

  const text = `${formatCanvasPixels(canvasSize.width)} × ${formatCanvasPixels(canvasSize.height)} px`;

  return (
    <Tooltip label={t("canvasSize")}>
      <Badge
        radius={"xs"}
        variant="default"
        color="blue"
        aria-label={`${t("canvasSize")}: ${text}`}
      >
        {text}
      </Badge>
    </Tooltip>
  );
}
