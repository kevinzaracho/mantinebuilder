import {
  Alert,
  Box,
  Button,
  Center,
  Group,
  Loader,
  Modal,
  Stack,
  useComputedColorScheme,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { Editor } from "@monaco-editor/react";
import { IconCode } from "@tabler/icons-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { MantineThemeOverride } from "@shared/schemas";
import { ThemeMutationResult } from "../context/ThemeEditorContext";

interface ModalEditJSONProps {
  opened: boolean;
  onClose: () => void;
  themeData: MantineThemeOverride | null;
  mutationUpdateTheme: ThemeMutationResult;
}

export function ModalEditJSON({
  opened,
  onClose,
  themeData,
  mutationUpdateTheme,
}: ModalEditJSONProps) {
  const { t } = useTranslation("editor");
  const [isSaving, setIsSaving] = useState(false);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      closeOnClickOutside={!isSaving}
      closeOnEscape={!isSaving}
      withCloseButton={!isSaving}
      title={
        <Group gap="xs">
          <IconCode size="1.25rem" />
          {t("editJsonTitle")}
        </Group>
      }
      size="xl"
      centered
    >
      {opened && themeData && (
        <ModalEditJSONContent
          themeData={themeData}
          mutationUpdateTheme={mutationUpdateTheme}
          isSaving={isSaving}
          setIsSaving={setIsSaving}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}

function ModalEditJSONContent({
  themeData,
  mutationUpdateTheme,
  isSaving,
  setIsSaving,
  onClose,
}: {
  themeData: MantineThemeOverride;
  mutationUpdateTheme: ThemeMutationResult;
  isSaving: boolean;
  setIsSaving: (value: boolean) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation("editor");
  const scheme = useComputedColorScheme(undefined, {
    getInitialValueInEffect: false,
  });

  // Initialize with serialized theme data
  const [editorValue, setEditorValue] = useState(() => {
    try {
      return JSON.stringify(themeData, null, 2);
    } catch {
      return "";
    }
  });
  const [hasError, setHasError] = useState(false);

  const handleSave = useCallback(async () => {
    try {
      const parsed = JSON.parse(editorValue);
      setIsSaving(true);

      await mutationUpdateTheme.mutateAsync({ json: parsed });

      notifications.show({
        title: t("themeUpdated"),
        message: t("themeUpdatedMessage"),
        color: "green",
      });

      onClose();
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("themeUpdateFailed"),
        color: "red",
      });
    } finally {
      setIsSaving(false);
    }
  }, [editorValue, mutationUpdateTheme, setIsSaving, onClose, t]);

  const handleEditorChange = useCallback((value: string | undefined) => {
    setEditorValue(value ?? "");

    // Validate JSON as user types
    try {
      if (value) {
        JSON.parse(value);
      }
      setHasError(false);
    } catch {
      setHasError(true);
    }
  }, []);

  return (
    <Stack>
      <Alert color="blue" title={t("jsonEditor")}>
        {t("editJsonDescription")}
      </Alert>

      <Box
        h="30rem"
        style={{
          borderRadius: "var(--mantine-radius-sm)",
          overflow: "hidden",
          border: hasError
            ? "2px solid var(--mantine-color-red-filled)"
            : "1px solid var(--mantine-color-default-border)",
        }}
      >
        <Editor
          height="100%"
          language="json"
          theme={scheme === "light" ? "vs-light" : "vs-dark"}
          value={editorValue}
          onChange={handleEditorChange}
          loading={
            <Center h="100%">
              <Loader />
            </Center>
          }
          options={{
            minimap: { enabled: true },
            lineNumbers: "on",
            automaticLayout: true,
            readOnly: isSaving,
            tabSize: 2,
            formatOnPaste: true,
            formatOnType: true,
          }}
        />
      </Box>

      <Group justify="flex-end">
        <Button variant="default" onClick={onClose} disabled={isSaving}>
          {t("cancel")}
        </Button>
        <Button
          onClick={handleSave}
          loading={isSaving}
          disabled={hasError || !editorValue || isSaving}
        >
          {t("saveChanges")}
        </Button>
      </Group>
    </Stack>
  );
}
