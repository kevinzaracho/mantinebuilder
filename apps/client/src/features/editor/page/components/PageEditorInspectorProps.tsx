/**
 * Props editor for the selected node: the sections (Content, Layout, Spacing, Typography, Colors,
 * Behavior, Styles API), the search and "modified only" filters, per-prop reset, and breakpoint
 * values for responsive props.
 *
 * Read-only users get the same sections with every control disabled (a native fieldset), so the
 * values stay readable.
 */

import {
  Box,
  Button,
  Collapse,
  Group,
  Paper,
  Stack,
  Text,
  ThemeIcon,
  ActionIcon,
  Badge,
} from "@mantine/core";
import {
  IconAdjustments,
  IconArrowBackUp,
  IconBoxMargin,
  IconChevronDown,
  IconLayoutBoard,
  IconPalette,
  IconTextCaption,
  IconTypography,
  type Icon,
} from "@tabler/icons-react";
import { useCallback, useMemo, useState, type ComponentType, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
  getComponentProps,
  getComponentSpecificProps,
  type PropDefinition,
} from "@features/pages/mantine-props";
import { getAllComponentCssVariables, getComponentStylesApi } from "@shared/constants";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import {
  INSPECTOR_SECTIONS,
  inheritedAt,
  isModified,
  isResponsiveCapable,
  propMatchesSearch,
  sectionForProp,
  valueAt,
  visibleProps,
  writeAt,
  type Breakpoint,
  type InspectorSection,
} from "../inspector/prop-model";
import { localizeProps } from "../inspector/prop-localize";
import { PropControl } from "./PageEditorInspectorControls";
import { StylesApiSection } from "./PageEditorInspectorStylesApi";

const SECTION_ICONS: Record<InspectorSection, Icon> = {
  content: IconTextCaption,
  layout: IconLayoutBoard,
  spacing: IconBoxMargin,
  typography: IconTypography,
  colors: IconPalette,
  behavior: IconAdjustments,
  stylesApi: IconPalette,
};

/** Styles API props, used to decide whether the section matches a search. */
const STYLES_API_NAMES = ["style", "className", "classNames", "styles", "vars"];

/** Field reset for a plain group (a fieldset with no border, padding or min-width). */
export const FIELDSET_RESET = { border: 0, margin: 0, padding: 0, minInlineSize: 0 } as const;

export interface PropsFilters {
  query: string;
  modifiedOnly: boolean;
  breakpoint: Breakpoint;
}

export interface PropsEditorProps extends PropsFilters {
  node: PageNode;
  readOnly: boolean;
}

/** Collapsible section with a count of modified props. */
function PropsSection({
  sectionId,
  title,
  modifiedCount,
  forceOpen,
  children,
}: {
  sectionId: InspectorSection;
  title: string;
  modifiedCount: number;
  forceOpen: boolean;
  children: ReactNode;
}) {
  const { t } = useTranslation("editor");
  const [expanded, setExpanded] = useState(true);
  const open = expanded || forceOpen;
  const Icon = SECTION_ICONS[sectionId] as ComponentType<{ size: string | number }>;
  const contentId = `inspector-section-${sectionId}`;

  return (
    <Paper shadow="xs">
      <Stack gap={0}>
        <Button
          onClick={() => setExpanded(!expanded)}
          aria-expanded={open}
          aria-controls={contentId}
          px="xs"
          w="100%"
          variant="transparent"
          color="dimmed"
          c="bright"
          fullWidth
          display="block"
          styles={{ inner: { justifyContent: "unset", width: "100%", display: "block" } }}
        >
          <Group justify="space-between" w="100%" wrap="nowrap">
            <Group gap="xs" wrap="nowrap">
              <Icon size="1rem" />
              <Text size="sm">{title}</Text>
              {modifiedCount > 0 ? (
                <Badge
                  size="xs"
                  variant="light"
                  color="blue"
                  aria-label={t("inspector.modifiedCount", { count: modifiedCount })}
                >
                  {modifiedCount}
                </Badge>
              ) : null}
            </Group>
            <ThemeIcon size="sm" variant="subtle" c="dimmed" aria-hidden>
              <IconChevronDown
                size="1rem"
                style={{ transition: "rotate 200ms ease", rotate: open ? "180deg" : undefined }}
              />
            </ThemeIcon>
          </Group>
        </Button>

        <Collapse expanded={open}>
          <Stack p="xs" gap="sm" id={contentId}>
            {open ? children : null}
          </Stack>
        </Collapse>
      </Stack>
    </Paper>
  );
}

/** One prop: modified dot, the control for the current breakpoint, and a reset button. */
function PropRow({
  nodeId,
  prop,
  value,
  breakpoint,
  readOnly,
  onChange,
  onReset,
  onPreview,
  onClearPreview,
}: {
  nodeId: string;
  prop: PropDefinition;
  value: unknown;
  breakpoint: Breakpoint;
  readOnly: boolean;
  onChange: (next: unknown) => void;
  onReset: () => void;
  onPreview: (next: unknown) => void;
  onClearPreview: () => void;
}) {
  const { t } = useTranslation("editor");
  const responsive = isResponsiveCapable(prop);
  const atBreakpoint = breakpoint !== "base";
  const baseOnly = atBreakpoint && !responsive;
  const modified = isModified(value);
  const inherited = atBreakpoint && responsive ? inheritedAt(value, breakpoint) : null;

  return (
    <Group wrap="nowrap" align="flex-start" gap={6} data-prop={prop.name} data-modified={modified}>
      <Box w={8} pt={8} aria-hidden style={{ flexShrink: 0 }}>
        {modified ? <Box w={6} h={6} bg="blue.5" style={{ borderRadius: "50%" }} /> : null}
      </Box>

      <Box
        style={{ flex: 1, minWidth: 0 }}
        component="fieldset"
        disabled={baseOnly}
        data-node-id={nodeId}
      >
        <Stack gap={2}>
          <PropControl
            prop={prop}
            value={responsive ? valueAt(value, breakpoint) : value}
            nodeId={nodeId}
            onChange={(next) => onChange(responsive ? writeAt(value, breakpoint, next) : next)}
            onPreview={(next) => onPreview(responsive ? writeAt(value, breakpoint, next) : next)}
            onClearPreview={onClearPreview}
          />
          {inherited ? (
            <Text size="xs" c="dimmed" ta="right">
              {t("inspector.inheritedFrom", { from: inherited.from })}
            </Text>
          ) : null}
          {baseOnly ? (
            <Text size="xs" c="dimmed" ta="right">
              {t("inspector.baseOnly")}
            </Text>
          ) : null}
        </Stack>
      </Box>

      <Box w={28} style={{ flexShrink: 0 }}>
        {modified && !readOnly ? (
          <ActionIcon
            size="sm"
            variant="subtle"
            color="gray"
            aria-label={t("inspector.resetProp", { name: prop.label })}
            title={t("inspector.resetProp", { name: prop.label })}
            onClick={onReset}
          >
            <IconArrowBackUp size="0.875rem" />
          </ActionIcon>
        ) : null}
      </Box>
    </Group>
  );
}

/**
 * Props of one node, grouped into sections. Filters apply across all sections; sections with
 * matches open while the user searches or filters.
 */
export function PropsEditor({ node, readOnly, query, modifiedOnly, breakpoint }: PropsEditorProps) {
  const { t, i18n } = useTranslation("editor");
  const updateNodeProps = usePageEditorStore((s) => s.updateNodeProps);
  const setPreviewProps = usePageEditorStore((s) => s.setPreviewProps);
  const clearPreviewProps = usePageEditorStore((s) => s.clearPreviewProps);

  const currentProps = useMemo(() => node.props ?? {}, [node.props]);
  const filtering = query.trim().length > 0 || modifiedOnly;
  const language = i18n.language;

  const bySection = useMemo(() => {
    const groups = new Map<InspectorSection, PropDefinition[]>();
    const applicable = localizeProps(
      visibleProps(getComponentProps(node.type), currentProps),
      node.type,
      language,
    );
    for (const prop of applicable) {
      const section = sectionForProp(prop);
      if (!section) continue;
      groups.set(section, [...(groups.get(section) ?? []), prop]);
    }
    // Component options first inside Content, as before.
    const specific = new Set(getComponentSpecificProps(node.type).map((p) => p.name));
    for (const [section, props] of groups) {
      if (section === "content") {
        groups.set(
          section,
          [...props].sort((a, b) => Number(specific.has(b.name)) - Number(specific.has(a.name))),
        );
      }
    }
    return groups;
  }, [node.type, currentProps, language]);

  const stylesApiInfo = useMemo(() => getComponentStylesApi(node.type), [node.type]);
  const stylesApiCssVars = useMemo(() => getAllComponentCssVariables(node.type), [node.type]);

  const handleChange = useCallback(
    (propName: string, value: unknown) => updateNodeProps(node.id, { [propName]: value }),
    [updateNodeProps, node.id],
  );
  const handlePreview = useCallback(
    (propName: string, value: unknown) => setPreviewProps(node.id, { [propName]: value }),
    [setPreviewProps, node.id],
  );
  const handleReset = useCallback(
    (propName: string) => updateNodeProps(node.id, { [propName]: undefined }),
    [updateNodeProps, node.id],
  );

  const matchesSearch = (prop: PropDefinition) =>
    query.trim() === "" || propMatchesSearch(prop, query);
  const matchesFilters = (prop: PropDefinition) =>
    matchesSearch(prop) && (!modifiedOnly || isModified(currentProps[prop.name]));

  const sectionTitles: Record<InspectorSection, string> = {
    content: t("inspector.sections.content"),
    layout: t("inspector.sections.layout"),
    spacing: t("inspector.sections.spacing"),
    typography: t("inspector.sections.typography"),
    colors: t("inspector.sections.colors"),
    behavior: t("inspector.sections.behavior"),
    stylesApi: t("inspector.sections.stylesApi"),
  };

  const renderedSections = INSPECTOR_SECTIONS.filter((id) => id !== "stylesApi").flatMap(
    (sectionId) => {
      const all = bySection.get(sectionId) ?? [];
      const rows = all.filter(matchesFilters);
      if (rows.length === 0) return [];
      const modifiedCount = all.filter((prop) => isModified(currentProps[prop.name])).length;
      return [
        <PropsSection
          key={sectionId}
          sectionId={sectionId}
          title={sectionTitles[sectionId]}
          modifiedCount={modifiedCount}
          forceOpen={filtering}
        >
          {rows.map((prop) => (
            <PropRow
              key={prop.name}
              nodeId={node.id}
              prop={prop}
              value={currentProps[prop.name]}
              breakpoint={breakpoint}
              readOnly={readOnly}
              onChange={(next) => handleChange(prop.name, next)}
              onReset={() => handleReset(prop.name)}
              onPreview={(next) => handlePreview(prop.name, next)}
              onClearPreview={clearPreviewProps}
            />
          ))}
        </PropsSection>,
      ];
    },
  );

  const stylesApiMatches =
    !modifiedOnly &&
    (query.trim() === "" ||
      STYLES_API_NAMES.some((name) => name.toLowerCase().includes(query.trim().toLowerCase())));
  const showStylesApi = Boolean(stylesApiInfo) && stylesApiMatches;

  const nothingMatches = renderedSections.length === 0 && !showStylesApi;

  return (
    <Box
      component="fieldset"
      disabled={readOnly}
      style={FIELDSET_RESET}
      data-testid="inspector-props"
    >
      <Stack gap="md">
        {renderedSections}

        {showStylesApi && stylesApiInfo ? (
          <StylesApiSection
            selectors={stylesApiInfo.selectors}
            cssVariables={stylesApiCssVars}
            currentProps={currentProps}
            onPropChange={handleChange}
            forceOpen={filtering}
          />
        ) : null}

        {nothingMatches ? (
          <Text component="output" size="sm" c="dimmed" ta="center" py="md" display="block">
            {modifiedOnly && query.trim() === ""
              ? t("inspector.noModified")
              : t("inspector.noMatches")}
          </Text>
        ) : null}
      </Stack>
    </Box>
  );
}
