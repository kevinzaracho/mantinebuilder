import { Divider, Group, ScrollArea, Stack, TableOfContents, Text, Title } from "@mantine/core";
import { useTranslation } from "react-i18next";
import classes from "./aside.module.css";

export function AsideExamples() {
  const { t } = useTranslation("common");

  return (
    <ScrollArea w={"100%"} h={"100%"}>
      <Stack gap={0}>
        <Stack p={"md"}>
          <Group>
            <Title order={2}>{t("exampleComponents")}</Title>
          </Group>

          <Text c="dimmed">{t("exampleComponentsDescription")}</Text>

          <Text c="dimmed">{t("exampleComponentsGlobalTheme")}</Text>
        </Stack>

        <Divider />

        <Stack p={"md"}>
          <Text size={"sm"} fw={"bold"}>
            {t("tableOfContents")}
          </Text>

          <TableOfContents
            size={"sm"}
            radius={0}
            variant="light"
            scrollSpyOptions={{
              selector: "[data-heading]",
            }}
            getControlProps={({ data }) => ({
              onClick: () =>
                data.getNode().scrollIntoView({
                  behavior: "smooth",
                }),
              children: data.value,
            })}
            classNames={classes}
          />
        </Stack>
      </Stack>
    </ScrollArea>
  );
}
