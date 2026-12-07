import {
  Alert,
  Anchor,
  Avatar,
  Badge,
  Box,
  Button,
  Checkbox,
  Chip,
  Group,
  Loader,
  NavLink,
  Notification,
  Pagination,
  Radio,
  RangeSlider,
  SegmentedControl,
  Slider,
  Stack,
  Stepper,
  Switch,
  Tabs,
  Text,
  TextInput,
  Timeline,
  Title,
  TooltipFloating,
  Typography,
  VisuallyHidden,
} from "@mantine/core";
import {
  IconActivity,
  IconCheck,
  IconChevronRight,
  IconCircleOff,
  IconCode,
  IconExternalLink,
  IconEye,
  IconGauge,
  IconGitBranch,
  IconGitCommit,
  IconGitPullRequest,
  IconHome2,
  IconInfoCircle,
  IconMessageCircle,
  IconMessageDots,
  IconPhoto,
  IconSettings,
  IconX,
} from "@tabler/icons-react";
import { useState } from "react";
import { formatRelativeTime, useExamplesCopy, useExamplesLocale } from "../copy";

// -------------------- BUTTON --------------------

export function ButtonExample() {
  const t = useExamplesCopy();
  return (
    <Group>
      <Button variant="default">{t("button.default")}</Button>
      <Button variant="filled">{t("button.filled")}</Button>
      <Button variant="gradient">{t("button.gradient")}</Button>
      <Button variant="light">{t("button.light")}</Button>
      <Button variant="outline">{t("button.outline")}</Button>
      <Button variant="subtle">{t("button.subtle")}</Button>
      <Button variant="transparent">{t("button.transparent")}</Button>
      <Button variant="white">{t("button.white")}</Button>
    </Group>
  );
}

// -------------------- CHECKBOX --------------------

export function CheckboxExample() {
  const t = useExamplesCopy();
  return (
    <Group>
      <Checkbox variant="filled" label={t("checkbox.filled")} defaultChecked={false} />
      <Checkbox variant="filled" label={t("checkbox.filled")} defaultChecked />

      <Checkbox variant="outline" label={t("checkbox.outline")} defaultChecked={false} />
      <Checkbox variant="outline" label={t("checkbox.outline")} defaultChecked />
    </Group>
  );
}

// -------------------- SWITCH --------------------

export function SwitchExample() {
  const t = useExamplesCopy();
  return (
    <Group>
      <Switch defaultChecked label={t("switch.notify")} />
      <Switch label={t("switch.darkMode")} />
    </Group>
  );
}

// -------------------- RADIO --------------------

export function RadioExample() {
  const t = useExamplesCopy();
  return (
    <Stack>
      <Radio.Group
        name="billingPeriod"
        label={t("radio.planLabel")}
        description={t("radio.planDescription")}
        withAsterisk
        defaultValue="monthly"
      >
        <Group mt="xs">
          <Radio value="monthly" label={t("radio.monthly")} />
          <Radio value="annual" label={t("radio.annual")} />
          <Radio value="one-off" label={t("radio.oneOff")} />
        </Group>
      </Radio.Group>

      <Radio.Group name="language" label={t("radio.languageLabel")} defaultValue="english">
        <Group mt="xs">
          <Radio value="english" label={t("radio.english")} variant="outline" />
          <Radio value="spanish" label={t("radio.spanish")} variant="outline" />
          <Radio value="portuguese" label={t("radio.portuguese")} variant="outline" />
        </Group>
      </Radio.Group>
    </Stack>
  );
}

// -------------------- CHIP --------------------

export function ChipExample() {
  const t = useExamplesCopy();
  return (
    <Stack>
      <Chip.Group>
        <Group>
          <Chip value="design">{t("chip.single")}</Chip>
          <Chip value="code">{t("chip.code")}</Chip>
          <Chip value="copy">{t("chip.copy")}</Chip>
        </Group>
      </Chip.Group>

      <Chip.Group multiple>
        <Group mt="md">
          <Chip value="frontend">{t("chip.frontend")}</Chip>
          <Chip value="backend">{t("chip.backend")}</Chip>
          <Chip value="design">{t("chip.design")}</Chip>
        </Group>
      </Chip.Group>
    </Stack>
  );
}

// -------------------- TEXT INPUT --------------------

export function TextInputExample() {
  const t = useExamplesCopy();
  return (
    <Group grow>
      <TextInput
        label={t("input.nameLabel")}
        description={t("input.nameDescription")}
        placeholder={t("input.namePlaceholder")}
        withAsterisk
      />

      <TextInput
        variant="filled"
        label={t("input.emailLabel")}
        placeholder={t("input.emailPlaceholder")}
      />

      <TextInput
        variant="unstyled"
        label={t("input.notesLabel")}
        placeholder={t("input.notesPlaceholder")}
      />
    </Group>
  );
}

// -------------------- ANCHOR --------------------

export function AnchorExample() {
  const t = useExamplesCopy();
  return (
    <Group>
      <Anchor variant="text">{t("anchor.docs")}</Anchor>
      <Anchor variant="gradient">{t("anchor.gradient")}</Anchor>
    </Group>
  );
}

// -------------------- PAGINATION --------------------

export function PaginationExample() {
  return <Pagination total={10} withEdges />;
}

// -------------------- STEPPER --------------------

export function StepperExample() {
  const t = useExamplesCopy();
  const [active, setActive] = useState(1);
  const nextStep = () => setActive((current) => (current < 3 ? current + 1 : current));
  const prevStep = () => setActive((current) => (current > 0 ? current - 1 : current));

  return (
    <Stack>
      <Stepper active={active} onStepClick={setActive}>
        <Stepper.Step label={t("stepper.account")} description={t("stepper.accountDescription")}>
          {t("stepper.step1")}
        </Stepper.Step>

        <Stepper.Step label={t("stepper.verify")} description={t("stepper.verifyDescription")}>
          {t("stepper.step2")}
        </Stepper.Step>

        <Stepper.Step label={t("stepper.ready")} description={t("stepper.readyDescription")}>
          {t("stepper.step3")}
        </Stepper.Step>

        <Stepper.Completed>{t("stepper.completed")}</Stepper.Completed>
      </Stepper>

      <Group justify="center" mt="xl">
        <Button variant="default" onClick={prevStep}>
          {t("stepper.back")}
        </Button>
        <Button onClick={nextStep}>{t("stepper.next")}</Button>
      </Group>
    </Stack>
  );
}

// -------------------- TABS --------------------

export function TabsExample() {
  const t = useExamplesCopy();
  const tabs = (
    <>
      <Tabs.List>
        <Tabs.Tab value="overview" leftSection={<IconPhoto size={12} />}>
          {t("tabs.overview")}
        </Tabs.Tab>
        <Tabs.Tab value="activity" leftSection={<IconMessageCircle size={12} />}>
          {t("tabs.activity")}
        </Tabs.Tab>
        <Tabs.Tab value="settings" leftSection={<IconSettings size={12} />}>
          {t("tabs.settings")}
        </Tabs.Tab>
      </Tabs.List>

      <Tabs.Panel value="overview">{t("tabs.overviewText")}</Tabs.Panel>
      <Tabs.Panel value="activity">{t("tabs.activityText")}</Tabs.Panel>
      <Tabs.Panel value="settings">{t("tabs.settingsText")}</Tabs.Panel>
    </>
  );

  return (
    <Stack>
      <Tabs defaultValue="overview" variant="default">
        {tabs}
      </Tabs>

      <Tabs defaultValue="overview" variant="outline">
        {tabs}
      </Tabs>

      <Tabs defaultValue="overview" variant="pills">
        {tabs}
      </Tabs>
    </Stack>
  );
}

// -------------------- BADGE --------------------

export function BadgeExample() {
  const t = useExamplesCopy();
  return (
    <Group>
      <Badge variant="default">{t("button.default")}</Badge>
      <Badge variant="dot">{t("button.filled")}</Badge>
      <Badge variant="filled">{t("button.filled")}</Badge>
      <Badge variant="gradient">{t("button.gradient")}</Badge>
      <Badge variant="light">{t("button.light")}</Badge>
      <Badge variant="transparent">{t("button.transparent")}</Badge>
      <Badge variant="white">{t("button.white")}</Badge>
    </Group>
  );
}

// -------------------- TIMELINE --------------------

export function TimelineExample() {
  const t = useExamplesCopy();
  const locale = useExamplesLocale();
  return (
    <Timeline active={1} bulletSize={24} lineWidth={2}>
      <Timeline.Item bullet={<IconGitBranch size={12} />} title={t("timeline.created")}>
        <Text c="dimmed" size="sm">
          {t("timeline.createdText")}
        </Text>
        <Text size="xs" mt={4}>
          {formatRelativeTime(locale, 2, "hour")}
        </Text>
      </Timeline.Item>

      <Timeline.Item bullet={<IconGitCommit size={12} />} title={t("timeline.published")}>
        <Text c="dimmed" size="sm">
          {t("timeline.publishedText")}
        </Text>
        <Text size="xs" mt={4}>
          {formatRelativeTime(locale, 52, "minute")}
        </Text>
      </Timeline.Item>

      <Timeline.Item
        title={t("timeline.review")}
        bullet={<IconGitPullRequest size={12} />}
        lineVariant="dashed"
      >
        <Text c="dimmed" size="sm">
          {t("timeline.reviewText")}
        </Text>
        <Text size="xs" mt={4}>
          {formatRelativeTime(locale, 34, "minute")}
        </Text>
      </Timeline.Item>

      <Timeline.Item title={t("timeline.comment")} bullet={<IconMessageDots size={12} />}>
        <Text c="dimmed" size="sm">
          {t("timeline.commentText")}
        </Text>
        <Text size="xs" mt={4}>
          {formatRelativeTime(locale, 12, "minute")}
        </Text>
      </Timeline.Item>
    </Timeline>
  );
}

// -------------------- ALERT --------------------

export function AlertExample() {
  const t = useExamplesCopy();
  const icon = <IconInfoCircle />;
  return (
    <Box display={"grid"} style={{ gridTemplateColumns: "repeat(2, 1fr)", gap: "1rem" }}>
      <Alert variant="default" title={t("alert.default")} icon={icon}>
        {t("alert.body")}
      </Alert>

      <Alert variant="filled" title={t("alert.filled")} icon={icon}>
        {t("alert.body")}
      </Alert>

      <Alert variant="light" title={t("alert.light")} icon={icon}>
        {t("alert.body")}
      </Alert>

      <Alert variant="outline" title={t("alert.outline")} icon={icon}>
        {t("alert.body")}
      </Alert>

      <Alert variant="transparent" title={t("alert.transparent")} icon={icon}>
        {t("alert.body")}
      </Alert>

      <Alert variant="white" title={t("alert.white")} icon={icon}>
        {t("alert.body")}
      </Alert>
    </Box>
  );
}

// -------------------- LOADER --------------------

export function LoaderExample() {
  return (
    <Group>
      <Loader type="bars" />
      <Loader type="dots" />
      <Loader type="oval" />
    </Group>
  );
}

// -------------------- NOTIFICATION --------------------

export function NotificationExample() {
  const t = useExamplesCopy();
  const xIcon = <IconX size={20} />;
  const checkIcon = <IconCheck size={20} />;

  return (
    <Stack>
      <Notification title={t("notification.savedTitle")} icon={checkIcon} color="teal">
        {t("notification.savedText")}
      </Notification>

      <Notification icon={xIcon} color="red" title={t("notification.failedTitle")}>
        {t("notification.failedText")}
      </Notification>

      <Notification icon={checkIcon} color="blue" title={t("notification.publishedTitle")}>
        {t("notification.publishedText")}
      </Notification>
    </Stack>
  );
}

// -------------------- SEGMENTED CONTROL --------------------

export function SegmentedControlExample() {
  const t = useExamplesCopy();
  const [value, setValue] = useState("week");

  const iconProps = {
    style: { display: "block" },
    size: 20,
    stroke: 1.5,
  };

  return (
    <Stack align="start">
      <SegmentedControl
        value={value}
        onChange={setValue}
        data={[
          { label: t("segmented.day"), value: "day" },
          { label: t("segmented.week"), value: "week" },
          { label: t("segmented.month"), value: "month" },
          { label: t("segmented.year"), value: "year" },
        ]}
      />

      <SegmentedControl
        data={[
          {
            value: "preview",
            label: (
              <>
                <IconEye {...iconProps} />
                <VisuallyHidden>{t("segmented.preview")}</VisuallyHidden>
              </>
            ),
          },
          {
            value: "code",
            label: (
              <>
                <IconCode {...iconProps} />
                <VisuallyHidden>{t("segmented.code")}</VisuallyHidden>
              </>
            ),
          },
          {
            value: "export",
            label: (
              <>
                <IconExternalLink {...iconProps} />
                <VisuallyHidden>{t("segmented.export")}</VisuallyHidden>
              </>
            ),
          },
        ]}
      />
    </Stack>
  );
}

// -------------------- SLIDER --------------------

export function SliderExample() {
  return (
    <Stack py={"md"} maw={"50%"} mx={"auto"} gap={"4rem"}>
      <Slider />

      <Slider
        defaultValue={40}
        marks={[
          { value: 20, label: "20%" },
          { value: 50, label: "50%" },
          { value: 80, label: "80%" },
        ]}
      />

      <RangeSlider
        defaultValue={[20, 60]}
        marks={[
          { value: 20, label: "20%" },
          { value: 50, label: "50%" },
          { value: 80, label: "80%" },
        ]}
      />

      <Slider
        restrictToMarks
        defaultValue={25}
        marks={Array.from({ length: 5 }).map((_, index) => ({
          value: index * 25,
        }))}
      />
    </Stack>
  );
}

// -------------------- NAVLINK --------------------

export function NavLinkExample() {
  const t = useExamplesCopy();
  return (
    <>
      <NavLink
        href="#required-for-focus"
        label={t("nav.home")}
        leftSection={<IconHome2 size={16} stroke={1.5} />}
      />
      <NavLink
        href="#required-for-focus"
        label={t("nav.projects")}
        leftSection={<IconGauge size={16} stroke={1.5} />}
        rightSection={<IconChevronRight size={12} stroke={1.5} className="mantine-rotate-rtl" />}
      />
      <NavLink
        href="#required-for-focus"
        label={t("nav.disabled")}
        leftSection={<IconCircleOff size={16} stroke={1.5} />}
        disabled
      />
      <NavLink
        href="#required-for-focus"
        label={t("nav.inbox")}
        description={t("nav.inboxDescription")}
        leftSection={
          <Badge size="xs" color="red" circle>
            3
          </Badge>
        }
      />
      <NavLink
        href="#required-for-focus"
        label={t("nav.subtleActive")}
        leftSection={<IconActivity size={16} stroke={1.5} />}
        rightSection={<IconChevronRight size={12} stroke={1.5} className="mantine-rotate-rtl" />}
        variant="subtle"
        active
      />
      <NavLink
        href="#required-for-focus"
        label={t("nav.lightActive")}
        leftSection={<IconActivity size={16} stroke={1.5} />}
        rightSection={<IconChevronRight size={12} stroke={1.5} className="mantine-rotate-rtl" />}
        active
      />
      <NavLink
        href="#required-for-focus"
        label={t("nav.filledActive")}
        leftSection={<IconActivity size={16} stroke={1.5} />}
        rightSection={<IconChevronRight size={12} stroke={1.5} className="mantine-rotate-rtl" />}
        variant="filled"
        active
      />
    </>
  );
}

// -------------------- AVATAR --------------------

const SAMPLE_PEOPLE = [
  "Ana Gómez",
  "Lucas Pérez",
  "Sofía Ruiz",
  "Mateo Díaz",
  "Valentina López",
  "Tomás Fernández",
  "Camila Torres",
  "Diego Romero",
  "Lucía Martín",
  "Nicolás Silva",
];

export function AvatarExample() {
  const avatars = SAMPLE_PEOPLE.map((name) => (
    <TooltipFloating key={name} label={name} position="bottom" offset={16 * 2}>
      <Box style={{ pointerEvents: "all" }} px={"0.25rem"}>
        <Avatar name={name} color="initials" />
      </Box>
    </TooltipFloating>
  ));
  return (
    <Group gap={0} style={{ rowGap: "0.5rem" }}>
      {avatars}
    </Group>
  );
}

// -------------------- TITLE --------------------

export function TitleExample() {
  const t = useExamplesCopy();
  return (
    <>
      {[1, 2, 3, 4, 5, 6].map((level) => (
        <Title key={level} order={level as 1 | 2 | 3 | 4 | 5 | 6}>
          {t("title.heading", { level })}
        </Title>
      ))}
    </>
  );
}

// -------------------- TEXT --------------------

export function TextExample() {
  const t = useExamplesCopy();
  return (
    <>
      <Text size="xs">{t("text.xs")}</Text>
      <Text size="sm">{t("text.sm")}</Text>
      <Text size="md">{t("text.md")}</Text>
      <Text size="lg">{t("text.lg")}</Text>
      <Text size="xl">{t("text.xl")}</Text>
      <Text fw={500}>{t("text.semibold")}</Text>
      <Text fw={700}>{t("text.bold")}</Text>
      <Text fs="italic">{t("text.italic")}</Text>
      <Text td="underline">{t("text.underlined")}</Text>
      <Text td="line-through">{t("text.strikethrough")}</Text>
      <Text c="dimmed">{t("text.dimmed")}</Text>
      <Text c="blue">{t("text.accent")}</Text>
      <Text c="teal.4">{t("text.teal")}</Text>
      <Text tt="uppercase">{t("text.uppercase")}</Text>
      <Text tt="capitalize">{t("text.capitalized")}</Text>
      <Text ta="center">{t("text.centered")}</Text>
      <Text ta="right">{t("text.right")}</Text>
    </>
  );
}

// -------------------- TYPOGRAPHY --------------------

export function TypographyExample() {
  const t = useExamplesCopy();
  return (
    <Typography maw={"68ch"} mx={"auto"}>
      <div>
        <h1>{t("typography.title")}</h1>

        <p>{t("typography.intro")}</p>

        <h2>{t("typography.hierarchy")}</h2>

        <p>{t("typography.hierarchyText")}</p>

        <blockquote>{t("typography.quote")}</blockquote>

        <ul>
          <li>{t("typography.listBody")}</li>
          <li>{t("typography.listHeadings")}</li>
          <li>{t("typography.listCode")}</li>
        </ul>

        <h4>{t("typography.tableSection")}</h4>

        <table>
          <thead>
            <tr>
              <th>{t("typography.tableRole")}</th>
              <th>{t("typography.tableSize")}</th>
              <th>{t("typography.tableUse")}</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{t("typography.tableTitle")}</td>
              <td>32 px</td>
              <td>{t("typography.tableTitleUse")}</td>
            </tr>
            <tr>
              <td>{t("typography.tableBody")}</td>
              <td>16 px</td>
              <td>{t("typography.tableBodyUse")}</td>
            </tr>
            <tr>
              <td>{t("typography.tableCaption")}</td>
              <td>12 px</td>
              <td>{t("typography.tableCaptionUse")}</td>
            </tr>
          </tbody>
        </table>

        <hr />

        <p>{t("typography.codeNote")}</p>

        <pre>
          <code>{`const theme = createTheme({ fontFamily: "Inter, sans-serif" });`}</code>
        </pre>

        <p>{t("typography.end")}</p>
      </div>
    </Typography>
  );
}
