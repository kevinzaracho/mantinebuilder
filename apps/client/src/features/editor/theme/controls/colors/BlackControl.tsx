import { ActionIcon, ColorSwatch, Group, Popover, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { DEFAULT_THEME } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";
import { DropdownInputColor } from "../../components/DropdownInputColor";
import { compressHex } from "@lib/utils";

export function BlackControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const currentValue = themeData?.black ?? DEFAULT_THEME.black;

  async function handleChange(value: string) {
    try {
      const compressedValue = compressHex(value);
      updateTheme({ black: compressedValue });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateBlackColor"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  }

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup label={t("black")} info={<Text size="sm">{t("blackInfo")}</Text>} />

      <Popover withArrow>
        <Popover.Target>
          <ActionIcon
            variant="transparent"
            size="lg"
            disabled={isWorking}
            aria-label={t("selectBlackColor")}
          >
            <ColorSwatch size="1.5rem" color={currentValue} />
          </ActionIcon>
        </Popover.Target>

        <Popover.Dropdown>
          <DropdownInputColor
            color={currentValue}
            onChange={handleChange}
            defaultColor={DEFAULT_THEME.black}
          />
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
