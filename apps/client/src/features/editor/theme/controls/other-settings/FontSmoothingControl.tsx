import { Group, Switch, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

export function FontSmoothingControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const currentValue = themeData?.fontSmoothing ?? true;

  const handleChange = async (checked: boolean) => {
    try {
      updateTheme({ fontSmoothing: checked });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateFontSmoothing"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("fontSmoothing")}
        info={<Text size="sm">{t("fontSmoothingInfoFull")}</Text>}
      />

      <Switch
        checked={currentValue}
        onChange={(event) => handleChange(event.currentTarget.checked)}
        disabled={isWorking}
      />
    </Group>
  );
}
