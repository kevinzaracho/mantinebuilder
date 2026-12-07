import { ActionIcon, Badge, Code, Group, Stack, Text, Tooltip } from "@mantine/core";
import { IconCheck, IconCopy } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useCopy } from "../hooks/useCopy";
import { buildInstallCommand } from "../lib/code";

export interface DependenciesListProps {
  /** Package name to exact version, as reported by the code generator. */
  dependencies: Readonly<Record<string, string>>;
}

export function DependenciesList({ dependencies }: DependenciesListProps) {
  const { t } = useTranslation("export");
  const { copied, copy } = useCopy();
  const command = buildInstallCommand(dependencies);
  const names = Object.keys(dependencies).sort();

  return (
    <Stack gap="xs" data-testid="export-dependencies">
      <Text fw={600} size="sm">
        {t("dependencies")}
      </Text>
      {command === null ? (
        <Text size="sm" c="dimmed">
          {t("noDependencies")}
        </Text>
      ) : (
        <>
          <Group gap={6}>
            {names.map((name) => (
              <Badge key={name} variant="light" color="gray" tt="none" fw={500}>
                {name} {dependencies[name]}
              </Badge>
            ))}
          </Group>
          <Text size="xs" c="dimmed">
            {t("dependenciesHint")}
          </Text>
          <Group gap="xs" wrap="nowrap" align="flex-start">
            <Code block flex={1} style={{ overflowX: "auto" }}>
              {command}
            </Code>
            <Tooltip label={copied ? t("copied") : t("copyCommand")}>
              <ActionIcon
                variant="default"
                size="lg"
                aria-label={t("copyCommand")}
                onClick={() => void copy(command)}
              >
                {copied ? <IconCheck size={16} /> : <IconCopy size={16} />}
              </ActionIcon>
            </Tooltip>
          </Group>
        </>
      )}
    </Stack>
  );
}
