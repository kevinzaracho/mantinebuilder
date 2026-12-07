import {
  Button,
  DEFAULT_THEME,
  Divider,
  Group,
  Popover,
  Skeleton,
  Stack,
  Text,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconRefresh } from "@tabler/icons-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";
import { FontPicker } from "@hooks/fonts/font-picker";
import { useFontsourceById } from "@hooks/fonts/use-fontsource-by-id";

export function FontFamilyMonospaceControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localFont, setLocalFont] = useState<string | null>(null);

  const customFont = useMemo(() => {
    if (!themeData) return undefined;

    return themeData.fontFamilyMonospace !== DEFAULT_THEME.fontFamilyMonospace
      ? themeData.fontFamilyMonospace
      : undefined;
  }, [themeData]);

  const queryFont = useFontsourceById(customFont);

  const currentFont = themeData?.fontFamilyMonospace ?? DEFAULT_THEME.fontFamilyMonospace;

  const handleApply = async () => {
    if (localFont === null) return;
    try {
      updateTheme({ fontFamilyMonospace: localFont });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateMonospaceFontFamily"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleResetToDefault = async () => {
    try {
      updateTheme({ fontFamilyMonospace: DEFAULT_THEME.fontFamilyMonospace });
      setLocalFont(DEFAULT_THEME.fontFamilyMonospace);
    } catch (error) {
      notifications.show({
        title: t("failedToResetMonospaceFontFamily"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalFont(currentFont);
    } else {
      setLocalFont(null);
    }
  };

  const hasChanges = localFont !== null && localFont !== currentFont;

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("monospace")}
        info={<Text size="sm">{t("monospaceInfoFull")}</Text>}
      />

      <Popover withArrow opened={popoverOpened} onChange={handleOpenChange}>
        <Popover.Target>
          <Button
            size="xs"
            variant="default"
            disabled={isWorking}
            onClick={() => setPopoverOpened((o) => !o)}
          >
            {!customFont ? t("system") : null}

            {customFont ? (
              <>
                {queryFont.isPending ? (
                  <Skeleton>{t("themeEditor:controls.custom")}</Skeleton>
                ) : null}
                {queryFont.data ? queryFont.data.family : null}
              </>
            ) : null}
          </Button>
        </Popover.Target>

        <Popover.Dropdown>
          {popoverOpened && (
            <Stack gap="sm">
              <FontPicker
                value={localFont ?? currentFont}
                appliedValue={currentFont}
                onChange={setLocalFont}
              />
              <Divider />
              <Group gap="xs">
                <Button
                  size="xs"
                  variant="subtle"
                  leftSection={<IconRefresh size="0.875rem" />}
                  onClick={handleResetToDefault}
                  disabled={
                    isWorking ||
                    themeData?.fontFamilyMonospace === DEFAULT_THEME.fontFamilyMonospace
                  }
                >
                  {t("resetToDefault")}
                </Button>
                <Button
                  size="xs"
                  onClick={handleApply}
                  disabled={isWorking || !hasChanges}
                  style={{ marginLeft: "auto" }}
                >
                  {t("apply")}
                </Button>
              </Group>
            </Stack>
          )}
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
