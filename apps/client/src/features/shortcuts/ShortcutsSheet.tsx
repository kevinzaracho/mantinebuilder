/**
 * The shortcuts sheet: every registered shortcut, grouped by area, opened with `?`.
 */

import { Fragment, useEffect, useMemo } from "react";
import { Group, Kbd, Stack, Text, Title, VisuallyHidden } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useTranslation } from "react-i18next";
import { BUILT_IN_SHORTCUTS } from "./catalog";
import { detectShortcutPlatform, isEditableTarget, shortcutLabels } from "./format";
import {
  SHORTCUT_AREAS,
  useRegisteredShortcuts,
  useRegisterShortcuts,
  type ShortcutArea,
  type ShortcutDefinition,
} from "./registry";

const SHEET_ID = "shortcuts-sheet";
let sheetOpen = false;

/** Opens the sheet, or closes it when it is already open (the `?` key toggles it). */
export function toggleShortcutsSheet(): void {
  if (sheetOpen) {
    modals.close(SHEET_ID);
    return;
  }
  sheetOpen = true;
  modals.open({
    modalId: SHEET_ID,
    title: <SheetTitle />,
    size: "md",
    onClose: () => {
      sheetOpen = false;
    },
    children: <ShortcutsSheetContent />,
  });
}

function SheetTitle() {
  const { t } = useTranslation("common");
  return t("shortcuts.title");
}

export function ShortcutsSheetContent() {
  const { t } = useTranslation("common");

  return (
    <Stack gap="lg">
      <Text size="sm" c="dimmed">
        {t("shortcuts.description")}
      </Text>

      <ShortcutGroups />
    </Stack>
  );
}

/** Every registered shortcut, one group per area. Used by the sheet and the settings dialog. */
export function ShortcutGroups() {
  const shortcuts = useRegisteredShortcuts();
  const platform = useMemo(() => detectShortcutPlatform(), []);

  const groups = SHORTCUT_AREAS.map((area) => ({
    area,
    items: shortcuts.filter((shortcut) => shortcut.area === area),
  })).filter((group) => group.items.length > 0);

  return (
    <Stack gap="lg">
      {groups.map((group) => (
        <ShortcutGroup key={group.area} area={group.area} items={group.items} platform={platform} />
      ))}
    </Stack>
  );
}

function ShortcutGroup({
  area,
  items,
  platform,
}: {
  area: ShortcutArea;
  items: ShortcutDefinition[];
  platform: "mac" | "other";
}) {
  const { t } = useTranslation("common");
  const headingId = `shortcut-group-${area}`;

  return (
    <Stack gap={4} component="section" aria-labelledby={headingId}>
      <Title order={3} size="xs" c="dimmed" tt="uppercase" id={headingId}>
        {t(`shortcuts.areas.${area}`)}
      </Title>

      <Stack gap={0} component="ul" style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {items.map((item) => {
          const labels = shortcutLabels(item.keys, platform);
          return (
            <Group
              key={item.id}
              component="li"
              justify="space-between"
              wrap="nowrap"
              py={6}
              style={{ borderBottom: "1px solid var(--mantine-color-default-border)" }}
            >
              <Text size="sm">{t(item.label)}</Text>
              <Group gap={4} wrap="nowrap">
                <VisuallyHidden>{labels.join(" + ")}</VisuallyHidden>
                {labels.map((label, index) => (
                  <Fragment key={`${item.id}-${index}`}>
                    <Kbd size="sm" aria-hidden>
                      {label}
                    </Kbd>
                  </Fragment>
                ))}
              </Group>
            </Group>
          );
        })}
      </Stack>
    </Stack>
  );
}

/**
 * Mounted once for the whole app: registers the built-in shortcuts and listens for `?`, which
 * opens the sheet unless the person is typing.
 */
export function GlobalShortcuts() {
  useRegisterShortcuts(BUILT_IN_SHORTCUTS);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "?" || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isEditableTarget(event.target)) return;
      event.preventDefault();
      toggleShortcutsSheet();
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      // The open flag lives outside React; it must not outlive the listener that owns it.
      if (sheetOpen) {
        sheetOpen = false;
        modals.close(SHEET_ID);
      }
    };
  }, []);

  return null;
}
