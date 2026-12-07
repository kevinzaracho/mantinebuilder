/**
 * Palette tab: generate a 10-shade scale from one color, and check the contrast of the theme's
 * text and button colors against WCAG 2.2 (AA and AAA), with quick fixes that move the primary
 * shade to the nearest one that passes.
 */

import { useMemo, useState } from "react";
import {
  Badge,
  Box,
  Button,
  ColorInput,
  Group,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconCheck, IconWand, IconX } from "@tabler/icons-react";
import { generateColorScale, isHexColor } from "@mantinebuilder/ai";
import { useTranslation } from "react-i18next";
import { useThemeEditorContext } from "../hooks/useThemeEditorContext";
import { formatContrastRatio } from "../lib/color-contrast";
import {
  buildContrastChecks,
  countAaPasses,
  primaryShadeFor,
  primaryShadePatch,
  type ContrastCheck,
  type ContrastCheckId,
  type ContrastScheme,
} from "../lib/theme-contrast";

const DEFAULT_BASE = "#228be6";
const PALETTE_NAME_PATTERN = /^[a-z][a-z0-9-]{0,29}$/;

export function PaletteTools() {
  const { t } = useTranslation("themeEditor");
  const { themeData, effectiveThemeData, updateTheme, readOnly } = useThemeEditorContext();
  const primaryColor = themeData?.primaryColor ?? "blue";
  const currentPrimary =
    themeData?.colors?.[primaryColor]?.[primaryShadeFor(themeData, "light")] ?? DEFAULT_BASE;
  const [base, setBase] = useState<string>(currentPrimary);
  const [paletteName, setPaletteName] = useState("brand");
  const [scheme, setScheme] = useState<ContrastScheme>("light");
  const [announcement, setAnnouncement] = useState("");

  const scale = useMemo(() => (isHexColor(base) ? generateColorScale(base) : null), [base]);
  const nameIsValid = PALETTE_NAME_PATTERN.test(paletteName);

  const checks = useMemo(
    () => buildContrastChecks(effectiveThemeData ?? {}, scheme),
    [effectiveThemeData, scheme],
  );
  const { passed, total } = countAaPasses(checks);
  const schemeLabel = scheme === "light" ? t("preview.light") : t("preview.dark");

  const replacePrimaryPalette = () => {
    if (!scale) return;
    updateTheme((prev) => ({ colors: { ...prev.colors, [primaryColor]: scale } }));
    notifications.show({ message: t("palette.paletteUpdated"), color: "teal" });
  };

  const addPalette = () => {
    if (!scale || !nameIsValid) return;
    updateTheme((prev) => ({
      colors: { ...prev.colors, [paletteName]: scale },
      primaryColor: paletteName,
    }));
    notifications.show({ message: t("palette.paletteUpdated"), color: "teal" });
  };

  const applyFix = (check: ContrastCheck) => {
    if (!check.fix) return;
    updateTheme(primaryShadePatch(themeData ?? {}, scheme, check.fix.shade));
    setAnnouncement(
      t("palette.fixApplied", {
        check: t(`palette.checks.${check.id}`),
        shade: check.fix.shade,
      }),
    );
  };

  return (
    <Stack gap="xl">
      <Stack gap="md" component="section" aria-labelledby="palette-generate-title">
        <Stack gap={4}>
          <Title order={4} id="palette-generate-title">
            {t("palette.generateTitle")}
          </Title>
          <Text size="sm" c="dimmed">
            {t("palette.generateText")}
          </Text>
        </Stack>

        <Group align="flex-end" gap="sm" wrap="wrap">
          <ColorInput
            label={t("palette.baseColor")}
            format="hex"
            value={base}
            onChange={setBase}
            error={scale ? undefined : t("palette.invalidHex")}
            disabled={readOnly}
            w={220}
            withPicker={false}
            leftSection={
              <Box
                w={14}
                h={14}
                style={{ borderRadius: 4, background: scale ? base : "transparent" }}
                aria-hidden
              />
            }
          />
          <Button
            variant="default"
            leftSection={<IconWand size={16} aria-hidden />}
            onClick={() => setBase(currentPrimary)}
          >
            {t("palette.useCurrent")}
          </Button>
        </Group>

        {scale ? (
          <SimpleGrid
            cols={{ base: 1, sm: 2 }}
            spacing="xs"
            component="ul"
            aria-label={t("palette.generateTitle")}
            style={{ listStyle: "none", margin: 0, padding: 0 }}
          >
            {scale.map((hex, shade) => (
              <Group
                key={shade}
                component="li"
                gap="sm"
                wrap="nowrap"
                aria-label={t("palette.shadeRow", { shade, hex })}
              >
                <Box
                  w={36}
                  h={24}
                  aria-hidden
                  style={{
                    flex: "none",
                    borderRadius: "var(--mantine-radius-sm)",
                    background: hex,
                    border: "1px solid var(--mantine-color-default-border)",
                  }}
                />
                <Text size="sm" fw={500} w={16} ta="right" aria-hidden>
                  {shade}
                </Text>
                <Text size="sm" ff="monospace" c="dimmed">
                  {hex}
                </Text>
              </Group>
            ))}
          </SimpleGrid>
        ) : null}

        <Group align="flex-end" gap="sm" wrap="wrap">
          <TextInput
            label={t("palette.paletteName")}
            value={paletteName}
            onChange={(event) => setPaletteName(event.currentTarget.value.trim())}
            error={nameIsValid ? undefined : t("palette.invalidName")}
            disabled={readOnly}
            w={220}
          />
          <Button
            variant="light"
            disabled={readOnly || !scale || !nameIsValid}
            onClick={addPalette}
          >
            {t("palette.addPalette")}
          </Button>
          <Button variant="default" disabled={readOnly || !scale} onClick={replacePrimaryPalette}>
            {t("palette.replacePrimary", { name: primaryColor })}
          </Button>
        </Group>
      </Stack>

      <Stack gap="md" component="section" aria-labelledby="palette-contrast-title">
        <Stack gap={4}>
          <Title order={4} id="palette-contrast-title">
            {t("palette.contrastTitle")}
          </Title>
          <Text size="sm" c="dimmed">
            {t("palette.contrastText")}
          </Text>
        </Stack>

        <Group gap="sm" wrap="wrap" align="center">
          <Text size="sm" fw={500} id="palette-scheme-label">
            {t("palette.schemeLabel")}
          </Text>
          <SegmentedControl
            aria-labelledby="palette-scheme-label"
            value={scheme}
            onChange={(value) => setScheme(value as ContrastScheme)}
            data={[
              { label: t("preview.light"), value: "light" },
              { label: t("preview.dark"), value: "dark" },
            ]}
          />
        </Group>

        <Text component="output" size="sm">
          {t("palette.summary", { passed, total, scheme: schemeLabel.toLowerCase() })}
        </Text>
        {announcement ? (
          <Text component="output" size="sm" c="dimmed">
            {announcement}
          </Text>
        ) : null}

        <Stack gap="sm" component="ul" style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {checks.map((check) => (
            <li key={check.id}>
              <ContrastRow check={check} readOnly={readOnly} onFix={() => applyFix(check)} />
            </li>
          ))}
        </Stack>
      </Stack>
    </Stack>
  );
}

function ContrastRow({
  check,
  readOnly,
  onFix,
}: {
  check: ContrastCheck;
  readOnly: boolean;
  onFix: () => void;
}) {
  const { t } = useTranslation("themeEditor");
  const id: ContrastCheckId = check.id;
  const verdict = check.verdict;
  const label = t(`palette.checks.${id}`);

  return (
    <Paper withBorder radius="md" p="md">
      <Group justify="space-between" align="flex-start" wrap="wrap" gap="md">
        <Group gap="md" wrap="nowrap" align="center">
          <Box
            aria-hidden
            w={64}
            h={48}
            style={{
              flex: "none",
              display: "grid",
              placeItems: "center",
              borderRadius: "var(--mantine-radius-md)",
              background: check.background ?? "var(--mantine-color-body)",
              color: check.foreground ?? "var(--mantine-color-text)",
              border: "1px solid var(--mantine-color-default-border)",
              fontWeight: 600,
            }}
          >
            Aa
          </Box>
          <Stack gap={2}>
            <Text fw={600}>{label}</Text>
            <Text size="sm" c="dimmed">
              {t(`palette.checkHints.${id}`)}
            </Text>
          </Stack>
        </Group>

        <Stack gap={6} align="flex-end">
          {verdict ? (
            <>
              <Text size="sm" fw={600} ff="monospace">
                {t("palette.ratio", { ratio: formatContrastRatio(verdict.ratio) })}
              </Text>
              <Group gap={6}>
                <VerdictBadge
                  pass={verdict.aaNormal}
                  passLabel={t("palette.aaPass")}
                  failLabel={t("palette.aaFail")}
                />
                <VerdictBadge
                  pass={verdict.aaaNormal}
                  passLabel={t("palette.aaaPass")}
                  failLabel={t("palette.aaaFail")}
                />
              </Group>
            </>
          ) : (
            <Text size="sm" c="dimmed">
              {t("palette.unreadable")}
            </Text>
          )}

          {verdict && !verdict.aaNormal ? (
            check.fix ? (
              <Button
                size="xs"
                variant="light"
                disabled={readOnly}
                onClick={onFix}
                aria-label={`${t("palette.fixButton", { shade: check.fix.shade })}: ${label}`}
              >
                {t("palette.fixButton", { shade: check.fix.shade })}
              </Button>
            ) : (
              <Text size="xs" c="dimmed">
                {t("palette.noFix")}
              </Text>
            )
          ) : null}
        </Stack>
      </Group>
    </Paper>
  );
}

function VerdictBadge({
  pass,
  passLabel,
  failLabel,
}: {
  pass: boolean;
  passLabel: string;
  failLabel: string;
}) {
  return (
    <Badge
      color={pass ? "teal" : "red"}
      variant="light"
      leftSection={pass ? <IconCheck size={12} aria-hidden /> : <IconX size={12} aria-hidden />}
    >
      {pass ? passLabel : failLabel}
    </Badge>
  );
}
