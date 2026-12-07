import { ActionIcon, ColorSwatch, Group, Popover, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { DEFAULT_THEME } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";
import { DropdownInputColor } from "../../components/DropdownInputColor";
import { compressHex } from "@lib/utils";

export function WhiteControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const currentValue = themeData?.white ?? DEFAULT_THEME.white;

  async function handleChange(value: string) {
    try {
      const compressedValue = compressHex(value);
      updateTheme({ white: compressedValue });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateWhiteColor"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  }

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup label={t("white")} info={<Text size="sm">{t("whiteInfo")}</Text>} />

      <Popover withArrow>
        <Popover.Target>
          <ActionIcon
            variant="transparent"
            size="lg"
            disabled={isWorking}
            aria-label={t("selectWhiteColor")}
          >
            <ColorSwatch size="1.5rem" color={currentValue} />
          </ActionIcon>
        </Popover.Target>

        <Popover.Dropdown>
          <DropdownInputColor
            color={currentValue}
            onChange={handleChange}
            defaultColor={DEFAULT_THEME.white}
          />
        </Popover.Dropdown>
      </Popover>
    </Group>
  );
}
