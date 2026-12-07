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

export function FontFamilyControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking, previewTheme, clearPreview } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localFont, setLocalFont] = useState<string | null>(null);

  const customFont = useMemo(() => {
    if (!themeData) return undefined;

    return themeData.fontFamily !== DEFAULT_THEME.fontFamily ? themeData.fontFamily : undefined;
  }, [themeData]);

  const queryFont = useFontsourceById(customFont);

  const handleApply = async () => {
    if (localFont === null) return;
    try {
      updateTheme({ fontFamily: localFont });
      clearPreview();
      setPopoverOpened(false);
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateFontFamily"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleResetToDefault = async () => {
    try {
      updateTheme({ fontFamily: DEFAULT_THEME.fontFamily });
      setLocalFont(DEFAULT_THEME.fontFamily);
      clearPreview();
      setPopoverOpened(false);
    } catch (error) {
      notifications.show({
        title: t("failedToResetFontFamily"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleOpenChange = (opened: boolean) => {
    setPopoverOpened(opened);
    if (opened) {
      setLocalFont(themeData?.fontFamily ?? DEFAULT_THEME.fontFamily);
    } else {
      // Closed without applying - clear preview
      clearPreview();
      setLocalFont(null);
    }
  };

  const hasChanges = localFont !== null && localFont !== themeData?.fontFamily;

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("fontFamily")}
        info={<Text size="sm">{t("fontFamilyInfoFull")}</Text>}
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
                value={localFont ?? themeData?.fontFamily}
                appliedValue={themeData?.fontFamily}
                onChange={(fontId) => {
                  setLocalFont(fontId);
                  previewTheme({ fontFamily: fontId });
                }}
              />
              <Divider />
              <Group gap="xs">
                <Button
                  size="xs"
                  variant="subtle"
                  leftSection={<IconRefresh size="0.875rem" />}
                  onClick={handleResetToDefault}
                  disabled={isWorking || themeData?.fontFamily === DEFAULT_THEME.fontFamily}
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
