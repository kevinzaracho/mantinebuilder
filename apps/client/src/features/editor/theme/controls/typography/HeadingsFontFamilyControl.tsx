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

export function HeadingsFontFamilyControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();
  const [popoverOpened, setPopoverOpened] = useState(false);
  const [localFont, setLocalFont] = useState<string | null>(null);

  const customFont = useMemo(() => {
    if (!themeData?.headings?.fontFamily) return undefined;

    return themeData.headings.fontFamily !== DEFAULT_THEME.headings.fontFamily
      ? themeData.headings.fontFamily
      : undefined;
  }, [themeData]);

  const queryFont = useFontsourceById(customFont);

  const currentFont = themeData?.headings?.fontFamily ?? DEFAULT_THEME.headings.fontFamily ?? "";

  const handleApply = async () => {
    if (localFont === null) return;
    try {
      updateTheme({
        headings: {
          ...themeData?.headings,
          fontFamily: localFont || undefined,
        },
      });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateHeadingsFontFamily"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  const handleResetToDefault = async () => {
    try {
      updateTheme({
        headings: {
          ...themeData?.headings,
          fontFamily: DEFAULT_THEME.headings.fontFamily ?? undefined,
        },
      });
      setLocalFont(DEFAULT_THEME.headings.fontFamily ?? "");
    } catch (error) {
      notifications.show({
        title: t("failedToResetHeadingsFontFamily"),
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
        label={t("headingsFontFamily")}
        info={<Text size="sm">{t("headingsFontFamilyInfoFull")}</Text>}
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
                    themeData?.headings?.fontFamily === DEFAULT_THEME.headings.fontFamily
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
