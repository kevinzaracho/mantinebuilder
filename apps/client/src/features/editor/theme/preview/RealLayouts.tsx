/**
 * Common page layouts drawn with the preview theme: hero, features, pricing, sign-in, dashboard
 * and settings. The `layouts` prop takes any list of sections, so the sections library from the
 * page builder can be plugged in later without changing this view.
 */

import {
  Badge,
  Button,
  Checkbox,
  Group,
  PasswordInput,
  Paper,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Switch,
  Table,
  Text,
  TextInput,
  ThemeIcon,
  Title,
} from "@mantine/core";
import { IconBolt, IconChartBar, IconDevices, IconShare } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

export interface PreviewLayout {
  id: string;
  title: string;
  render: () => ReactNode;
}

function HeroLayout() {
  const { t } = useTranslation("themeEditor");
  return (
    <Stack
      gap="md"
      align="flex-start"
      py="xl"
      component="section"
      aria-label={t("layouts.heroTitle")}
    >
      <Badge variant="light">{t("layouts.heroBadge")}</Badge>
      <Title order={2} maw={560}>
        {t("layouts.heroTitle")}
      </Title>
      <Text c="dimmed" maw={520}>
        {t("layouts.heroText")}
      </Text>
      <Group>
        <Button>{t("layouts.heroPrimary")}</Button>
        <Button variant="default">{t("layouts.heroSecondary")}</Button>
      </Group>
    </Stack>
  );
}

function FeaturesLayout() {
  const { t } = useTranslation("themeEditor");
  const features = [
    { icon: IconBolt, title: t("layouts.feature1Title"), text: t("layouts.feature1Text") },
    { icon: IconShare, title: t("layouts.feature2Title"), text: t("layouts.feature2Text") },
    { icon: IconDevices, title: t("layouts.feature3Title"), text: t("layouts.feature3Text") },
  ];
  return (
    <Stack gap="md" component="section" aria-label={t("layouts.featuresTitle")}>
      <Title order={3}>{t("layouts.featuresTitle")}</Title>
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        {features.map(({ icon: Icon, title, text }) => (
          <Paper key={title} withBorder p="md" radius="md">
            <ThemeIcon variant="light" size="lg" radius="md">
              <Icon size={18} aria-hidden />
            </ThemeIcon>
            <Text fw={600} mt="sm">
              {title}
            </Text>
            <Text size="sm" c="dimmed">
              {text}
            </Text>
          </Paper>
        ))}
      </SimpleGrid>
    </Stack>
  );
}

function PricingLayout() {
  const { t } = useTranslation("themeEditor");
  return (
    <Stack gap="md" component="section" aria-label={t("layouts.pricingTitle")}>
      <Title order={3}>{t("layouts.pricingTitle")}</Title>
      <SimpleGrid cols={{ base: 1, sm: 2 }} spacing="md">
        <Paper withBorder p="lg" radius="md">
          <Text fw={600}>{t("layouts.pricingFree")}</Text>
          <Text size="sm" c="dimmed" mb="md">
            {t("layouts.pricingFreeText")}
          </Text>
          <Text size="xl" fw={700}>
            $0{" "}
            <Text component="span" size="sm" c="dimmed">
              {t("layouts.pricingPeriod")}
            </Text>
          </Text>
          <Button variant="default" fullWidth mt="md">
            {t("layouts.pricingCta")}
          </Button>
        </Paper>
        <Paper
          withBorder
          p="lg"
          radius="md"
          style={{ borderColor: "var(--mantine-primary-color-filled)" }}
        >
          <Group justify="space-between">
            <Text fw={600}>{t("layouts.pricingPro")}</Text>
            <Badge>{t("layouts.pricingPopular")}</Badge>
          </Group>
          <Text size="sm" c="dimmed" mb="md">
            {t("layouts.pricingProText")}
          </Text>
          <Text size="xl" fw={700}>
            $12{" "}
            <Text component="span" size="sm" c="dimmed">
              {t("layouts.pricingPeriod")}
            </Text>
          </Text>
          <Button fullWidth mt="md">
            {t("layouts.pricingCta")}
          </Button>
        </Paper>
      </SimpleGrid>
    </Stack>
  );
}

function SignInLayout() {
  const { t } = useTranslation("themeEditor");
  return (
    <Paper
      withBorder
      p="xl"
      radius="md"
      maw={380}
      mx="auto"
      component="section"
      aria-label={t("layouts.signinTitle")}
    >
      <Stack gap="sm">
        <Title order={3}>{t("layouts.signinTitle")}</Title>
        <Text size="sm" c="dimmed">
          {t("layouts.signinText")}
        </Text>
        <TextInput
          label={t("layouts.signinEmail")}
          placeholder={t("layouts.signinEmailPlaceholder")}
        />
        <PasswordInput label={t("layouts.signinPassword")} />
        <Checkbox label={t("layouts.signinRemember")} />
        <Button fullWidth>{t("layouts.signinButton")}</Button>
        <Text size="sm" ta="center">
          <Text component="a" href="#preview" variant="link" inherit>
            {t("layouts.signinForgot")}
          </Text>
        </Text>
      </Stack>
    </Paper>
  );
}

function DashboardLayout() {
  const { t } = useTranslation("themeEditor");
  const stats = [
    { label: t("layouts.statRevenue"), value: "$24.5k", icon: IconChartBar, trend: "+12%" },
    { label: t("layouts.statUsers"), value: "1,284", icon: IconDevices, trend: "+4%" },
    { label: t("layouts.statTickets"), value: "17", icon: IconBolt, trend: "-3" },
  ];
  const rows = [
    { project: "Atlas", status: t("layouts.statusDone"), owner: "Ana Gómez" },
    { project: "Brújula", status: t("layouts.statusProgress"), owner: "Lucas Pérez" },
    { project: "Faro", status: t("layouts.statusReview"), owner: "Sofía Ruiz" },
  ];
  return (
    <Stack gap="md" component="section" aria-label={t("layouts.dashboardTitle")}>
      <Title order={3}>{t("layouts.dashboardTitle")}</Title>
      <SimpleGrid cols={{ base: 1, sm: 3 }} spacing="md">
        {stats.map(({ label, value, icon: Icon, trend }) => (
          <Paper key={label} withBorder p="md" radius="md">
            <Group justify="space-between" wrap="nowrap">
              <Text size="sm" c="dimmed">
                {label}
              </Text>
              <Icon size={16} aria-hidden />
            </Group>
            <Text size="xl" fw={700} mt={4}>
              {value}
            </Text>
            <Text size="xs" c="dimmed">
              {trend} {t("layouts.statChange")}
            </Text>
          </Paper>
        ))}
      </SimpleGrid>
      <Table striped highlightOnHover withTableBorder>
        <Table.Thead>
          <Table.Tr>
            <Table.Th>{t("layouts.tableProject")}</Table.Th>
            <Table.Th>{t("layouts.tableStatus")}</Table.Th>
            <Table.Th>{t("layouts.tableOwner")}</Table.Th>
          </Table.Tr>
        </Table.Thead>
        <Table.Tbody>
          {rows.map((row) => (
            <Table.Tr key={row.project}>
              <Table.Td>{row.project}</Table.Td>
              <Table.Td>{row.status}</Table.Td>
              <Table.Td>{row.owner}</Table.Td>
            </Table.Tr>
          ))}
        </Table.Tbody>
      </Table>
    </Stack>
  );
}

function SettingsLayout() {
  const { t } = useTranslation("themeEditor");
  return (
    <Stack gap="md" maw={520} component="section" aria-label={t("layouts.settingsTitle")}>
      <Title order={3}>{t("layouts.settingsTitle")}</Title>
      <Switch
        defaultChecked
        label={t("layouts.settingsEmail")}
        description={t("layouts.settingsEmailText")}
      />
      <Switch
        defaultChecked
        label={t("layouts.settingsMentions")}
        description={t("layouts.settingsMentionsText")}
      />
      <Stack gap={4}>
        <Text size="sm" fw={500}>
          {t("layouts.settingsFrequency")}
        </Text>
        <SegmentedControl
          aria-label={t("layouts.settingsFrequency")}
          defaultValue="weekly"
          data={[
            { label: t("layouts.frequencyDaily"), value: "daily" },
            { label: t("layouts.frequencyWeekly"), value: "weekly" },
            { label: t("layouts.frequencyMonthly"), value: "monthly" },
          ]}
        />
      </Stack>
      <Group>
        <Button>{t("layouts.settingsSave")}</Button>
      </Group>
    </Stack>
  );
}

/** The built-in layouts, in the order they appear in the preview. */
export const BUILT_IN_LAYOUTS: PreviewLayout[] = [
  { id: "hero", title: "Hero", render: () => <HeroLayout /> },
  { id: "features", title: "Features", render: () => <FeaturesLayout /> },
  { id: "pricing", title: "Pricing", render: () => <PricingLayout /> },
  { id: "sign-in", title: "Sign in", render: () => <SignInLayout /> },
  { id: "dashboard", title: "Dashboard", render: () => <DashboardLayout /> },
  { id: "settings", title: "Settings", render: () => <SettingsLayout /> },
];

export function RealLayouts({ layouts = BUILT_IN_LAYOUTS }: { layouts?: PreviewLayout[] }) {
  return (
    <Stack gap="xl">
      {layouts.map((layout) => (
        <div key={layout.id} data-layout={layout.id}>
          {layout.render()}
        </div>
      ))}
    </Stack>
  );
}
