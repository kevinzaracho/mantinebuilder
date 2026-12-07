import { Alert, Box, Center, Loader, Stack, useComputedColorScheme } from "@mantine/core";
import { Editor } from "@monaco-editor/react";
import { Dispatch, SetStateAction } from "react";
import { useTranslation } from "react-i18next";

export function CustomTheme({
  editorValue,
  setEditorValue,
  disabled,
}: {
  editorValue: string;
  setEditorValue: Dispatch<SetStateAction<string>>;
  disabled: boolean;
}) {
  const { t } = useTranslation("projects");
  const scheme = useComputedColorScheme(undefined, {
    getInitialValueInEffect: false,
  });

  return (
    <Stack>
      <Alert title={t("customThemeEditor")}>
        {t("customThemeEditorNote")}
        <br /> {t("customThemeEditorExcluded")}
      </Alert>

      <Box h={"30rem"} opacity={disabled ? 0.5 : 1}>
        <Editor
          height={"100%"}
          language="json"
          theme={scheme === "light" ? "vs-light" : "vs-dark"}
          value={editorValue}
          onChange={(value) => {
            setEditorValue(value ?? "");
          }}
          loading={
            <Center h={"100%"}>
              <Loader />
            </Center>
          }
          options={{
            minimap: { enabled: true },
            lineNumbers: "on",
            automaticLayout: true,
            readOnly: disabled,
          }}
        />
      </Box>
    </Stack>
  );
}
