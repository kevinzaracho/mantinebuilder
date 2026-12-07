import { Group, Switch, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../../hooks/useThemeEditorContext";
import { InputLabelInfoGroup } from "../../components/InputLabelInfoGroup";

export function RespectReducedMotionControl() {
  const { t } = useTranslation("editor");
  const { themeData, updateTheme, isWorking } = useThemeEditorContext();

  const currentValue = themeData?.respectReducedMotion ?? true;

  const handleChange = async (checked: boolean) => {
    try {
      updateTheme({ respectReducedMotion: checked });
    } catch (error) {
      notifications.show({
        title: t("failedToUpdateReducedMotion"),
        message: error instanceof Error ? error.message : t("unknownError"),
        color: "red",
      });
    }
  };

  return (
    <Group justify="space-between">
      <InputLabelInfoGroup
        label={t("respectReducedMotion")}
        info={<Text size="sm">{t("respectReducedMotionInfoFull")}</Text>}
      />

      <Switch
        checked={currentValue}
        onChange={(event) => handleChange(event.currentTarget.checked)}
        disabled={isWorking}
      />
    </Group>
  );
}
