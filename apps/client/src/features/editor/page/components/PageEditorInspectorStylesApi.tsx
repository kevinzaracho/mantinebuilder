/**
 * Styles API section: the Mantine props every component shares (style, className, classNames,
 * styles, vars). Shown collapsed, since most pages never need them.
 *
 * @see https://mantine.dev/styles/styles-api/
 */

import { Button, Divider, Group, Paper, Stack, Text, ThemeIcon, Collapse } from "@mantine/core";
import { IconChevronDown, IconCode } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ClassNamesPropControl,
  CssVariablesPropControl,
  StringPropControl,
  StylePropControl as InlineStylePropControl,
  StylesPropControl,
} from "../controls";

export interface StylesApiSectionProps {
  selectors: string[];
  cssVariables: Record<string, string[]>;
  currentProps: Record<string, unknown>;
  onPropChange: (propName: string, value: unknown) => void;
  /** Open at first render, for example while the user is searching. */
  forceOpen?: boolean;
}

export function StylesApiSection({
  selectors,
  cssVariables,
  currentProps,
  onPropChange,
  forceOpen = false,
}: StylesApiSectionProps) {
  const { t } = useTranslation("editor");
  const [expanded, setExpanded] = useState(false);
  const open = expanded || forceOpen;

  return (
    <Paper shadow="xs">
      <Stack gap={0}>
        <Button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={open}
          px="xs"
          w="100%"
          variant="transparent"
          color="dimmed"
          c="bright"
          fullWidth
          display="block"
          styles={{ inner: { justifyContent: "unset", width: "100%", display: "block" } }}
        >
          <Group justify="space-between" w="100%">
            <Group gap="xs">
              <IconCode size="1rem" />
              <Text size="sm">{t("stylesApi")}</Text>
            </Group>
            <ThemeIcon size="sm" variant="subtle" c="dimmed">
              <IconChevronDown
                size="1rem"
                style={{ transition: "rotate 200ms ease", rotate: open ? "180deg" : undefined }}
              />
            </ThemeIcon>
          </Group>
        </Button>

        <Collapse expanded={open}>
          {open ? (
            <Stack p="xs" gap="md">
              <InlineStylePropControl
                label="style"
                value={currentProps.style as Record<string, string | number> | undefined}
                onChange={(v) => onPropChange("style", v)}
                description={t("stylesApiStyle")}
              />

              <Divider />

              <Stack gap="xs">
                <Text size="sm" fw={500}>
                  className
                </Text>
                <Text size="xs" c="dimmed">
                  {t("stylesApiClassName")}
                </Text>
                <StringPropControl
                  value={currentProps.className as string | undefined}
                  onChange={(v) => onPropChange("className", v)}
                />
              </Stack>

              <Divider />

              <ClassNamesPropControl
                label="classNames"
                value={currentProps.classNames as Record<string, string> | undefined}
                onChange={(v) => onPropChange("classNames", v)}
                description={t("stylesApiClassNames")}
                selectors={selectors}
              />

              <Divider />

              <StylesPropControl
                label="styles"
                value={
                  currentProps.styles as Record<string, Record<string, string | number>> | undefined
                }
                onChange={(v) => onPropChange("styles", v)}
                description={t("stylesApiStyles")}
                selectors={selectors}
              />

              {Object.keys(cssVariables).length > 0 ? (
                <>
                  <Divider />
                  <CssVariablesPropControl
                    label="vars"
                    value={currentProps.vars as Record<string, Record<string, string>> | undefined}
                    onChange={(v) => onPropChange("vars", v)}
                    description={t("stylesApiVars")}
                    selectors={selectors}
                    cssVariables={cssVariables}
                  />
                </>
              ) : null}
            </Stack>
          ) : null}
        </Collapse>
      </Stack>
    </Paper>
  );
}
