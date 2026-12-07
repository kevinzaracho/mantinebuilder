import { AUTH_APP_URL } from "@lib/app-urls";
/**
 * ConfigurationModal - User configuration modal with scroll-based navigation
 *
 * Sections:
 * - General: language, terms, privacy, licenses
 * - Account: avatar, logout, login, devices
 * - Hotkeys: keyboard shortcuts reference
 *
 * Uses manual scroll tracking for ToC navigation within ScrollArea
 */

import { openChangeEmail } from "@features/account/components/ChangeEmail/openChangeEmail";
import { openChangePassword } from "@features/account/components/ChangePassword/openChangePassword";
import { openChangeUsername } from "@features/account/components/ChangeUsername/openChangeUsername";
import { openDeleteAccount } from "@features/account/components/DeleteAccount/openDeleteAccount";
import { openManageEasyLogin } from "@features/account/components/ManageEasyLogin/openManageEasyLogin";
import { openModalChangeAvatar } from "@features/account/components/ModalChangeAvatar";
import { openModalLogout } from "@features/account/components/openModalLogout";
import { openLicensesModal } from "@features/auth/openLicensesModal";
import { TermsOrPrivacy } from "@features/auth/TermsOrPrivacy";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import {
  Avatar,
  Box,
  Button,
  Divider,
  Group,
  Loader,
  Modal,
  Paper,
  ScrollArea,
  Select,
  Stack,
  Text,
  Title,
  UnstyledButton,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import {
  IconDevices,
  IconKeyboard,
  IconLicense,
  IconLock,
  IconLogin2,
  IconLogout,
  IconMail,
  IconPencil,
  IconPhotoCircle,
  IconScript,
  IconSettings,
  IconTrash,
  IconUser,
  IconUserQuestion,
} from "@tabler/icons-react";
import { useRef, useState, useEffect } from "react";
import { useTranslation } from "react-i18next";
import classes from "./ConfigurationModal.module.css";
import { useQuerySessionUser } from "./useQuerySessionUser";
import { LogoText } from "@features/auth/components/LogoText";
import { RenderMainFavicon } from "./RenderMainFavicon";
import { brandFont } from "@hooks/fonts/local-fonts";
import packageInfo from "../../../../package.json";
import {
  changeLanguage,
  supportedLanguages,
  languageNames,
  parseLanguage,
  type SupportedLanguage,
} from "@lib/i18n";
import { ShortcutGroups } from "@features/shortcuts/ShortcutsSheet";

const authUrl = AUTH_APP_URL;

interface ConfigurationModalProps {
  opened: boolean;
  onClose: () => void;
  onOpen: () => void;
}

export function ConfigurationModal({ opened, onClose, onOpen }: ConfigurationModalProps) {
  const { t } = useTranslation(["sidebar"]);

  return (
    <Modal
      opened={opened}
      onClose={onClose}
      title={t("sidebar:configuration")}
      size="xl"
      centered
      keepMounted={false}
    >
      <ConfigurationModalContent onClose={onClose} onOpen={onOpen} />
    </Modal>
  );
}

export interface ConfigurationModalContentProps {
  onClose: () => void;
  onOpen: () => void;
}

export function ConfigurationModalContent({ onClose, onOpen }: ConfigurationModalContentProps) {
  const { t, i18n } = useTranslation(["sidebar", "auth", "common"]);
  const { querySessionUser } = useQuerySessionUser();
  const { isGuestMode, isAuthenticated } = useGuestMode();

  // Viewport ref for ScrollArea
  const viewportRef = useRef<HTMLDivElement>(null);

  // Ref for ToC Paper to measure its width
  const tocRef = useRef<HTMLDivElement>(null);
  const [tocWidth, setTocWidth] = useState(140); // Default fallback

  // Sections for fallback display
  const sections = [
    { id: "account", label: t("sidebar:account"), icon: IconUser },
    { id: "general", label: t("sidebar:general"), icon: IconSettings },
    { id: "hotkeys", label: t("sidebar:hotkeys"), icon: IconKeyboard },
  ];

  // Refs for each section to enable click-to-scroll
  const accountRef = useRef<HTMLHeadingElement>(null);
  const generalRef = useRef<HTMLHeadingElement>(null);
  const hotkeysRef = useRef<HTMLHeadingElement>(null);
  const sectionRefs = [accountRef, generalRef, hotkeysRef];

  // Track active section manually based on scroll position
  const [activeIndex, setActiveIndex] = useState(0);

  // Measure ToC width when it changes (e.g., language change)
  useEffect(() => {
    if (tocRef.current) {
      const width = tocRef.current.offsetWidth;
      setTocWidth(width + 15); // Add gap
    }
  }, [t]); // Re-measure when translations change

  // Handle scroll to update active section
  const handleScroll = (position: { x: number; y: number }) => {
    if (!viewportRef.current) return;

    // If scroll is at the top, always show first section as active
    if (position.y <= 10) {
      setActiveIndex(0);
      return;
    }

    const viewport = viewportRef.current;
    const viewportHeight = viewport.clientHeight;

    // Find which section is most visible
    let newActiveIndex = 0;
    for (let i = sectionRefs.length - 1; i >= 0; i--) {
      const ref = sectionRefs[i];
      if (ref.current) {
        const rect = ref.current.getBoundingClientRect();
        const viewportRect = viewport.getBoundingClientRect();
        const relativeTop = rect.top - viewportRect.top;

        // If the section title is in the top half of the viewport, it's active
        if (relativeTop <= viewportHeight / 3) {
          newActiveIndex = i;
          break;
        }
      }
    }

    setActiveIndex(newActiveIndex);
  };

  // Scroll to section when clicking ToC item
  const scrollToSection = (index: number) => {
    const ref = sectionRefs[index];
    if (ref.current && viewportRef.current) {
      ref.current.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  return (
    <Box pos="relative">
      {/* Table of Contents - Fixed left side */}
      <Paper
        ref={tocRef}
        shadow="md"
        withBorder
        p="sm"
        radius="md"
        pos="absolute"
        top={0}
        left={0}
        style={{ zIndex: 10 }}
      >
        <Stack gap={4}>
          {sections.map((section, index) => {
            const Icon = section.icon;
            return (
              <UnstyledButton
                key={section.id}
                className={classes.control}
                data-active={activeIndex === index || undefined}
                onClick={() => scrollToSection(index)}
              >
                <Group gap="xs" wrap="nowrap">
                  <Icon size="1rem" />
                  <Text size="sm">{section.label}</Text>
                </Group>
              </UnstyledButton>
            );
          })}
        </Stack>
      </Paper>

      {/* Scrollable Content - Right side with left padding */}
      <ScrollArea
        h={450}
        offsetScrollbars
        viewportRef={viewportRef}
        onScrollPositionChange={handleScroll}
      >
        <Box pl={tocWidth}>
          <Stack gap="xl" pr="md">
            {/* Account Section */}
            <Box>
              <Group gap="xs" mb="xs">
                <IconUser size="1rem" />
                <Title
                  ref={accountRef}
                  order={5}
                  data-config-heading={t("sidebar:account")}
                  style={{ scrollMarginTop: "1rem" }}
                >
                  {t("sidebar:account")}
                </Title>
              </Group>
              <Paper shadow="md" p="md" radius="md" withBorder>
                {/* Guest mode */}
                {isGuestMode && !isAuthenticated ? (
                  <Stack gap="sm">
                    <Group gap="sm">
                      <Avatar variant="light" color="orange" size={48}>
                        <IconUserQuestion size="1.5rem" />
                      </Avatar>
                      <Stack gap={2}>
                        <Text fw={600} c="orange">
                          {t("sidebar:guestModeTitle")}
                        </Text>
                        <Text size="xs" c="dimmed">
                          {t("sidebar:guestModeDescription")}
                        </Text>
                      </Stack>
                    </Group>

                    <Divider />

                    <Button component="a" href={authUrl} leftSection={<IconLogin2 size="1rem" />}>
                      {t("auth:login")}
                    </Button>
                    <Button
                      component="a"
                      href={`${authUrl}/auth/new`}
                      variant="light"
                      leftSection={<IconLogin2 size="1rem" />}
                    >
                      {t("auth:createAccount")}
                    </Button>
                  </Stack>
                ) : querySessionUser.isPending ? (
                  <Group justify="center" py="xl">
                    <Loader size="sm" />
                  </Group>
                ) : querySessionUser.data?.username ? (
                  <Stack gap="sm">
                    {/* User info */}
                    <Group gap="sm">
                      {querySessionUser.data.avatarUrl ? (
                        <Avatar size={48} src={querySessionUser.data.avatarUrl} />
                      ) : (
                        <Avatar
                          variant="gradient"
                          size={48}
                          name={querySessionUser.data.username}
                          color="initials"
                        />
                      )}
                      <Stack gap={2}>
                        <Text fw={600}>{querySessionUser.data.username}</Text>
                        <Text size="xs" c="dimmed">
                          {querySessionUser.data.email || t("sidebar:noEmail")}
                        </Text>
                      </Stack>
                    </Group>

                    <Divider />

                    {/* Actions */}
                    <Group grow>
                      <Button
                        variant="light"
                        color="blue"
                        leftSection={<IconPhotoCircle size="1rem" />}
                        onClick={() => {
                          onClose();
                          openModalChangeAvatar(onOpen);
                        }}
                      >
                        {t("sidebar:changeAvatar")}
                      </Button>

                      <Button
                        variant="light"
                        color="blue"
                        leftSection={<IconPencil size="1rem" />}
                        onClick={() => {
                          onClose();
                          openChangeUsername(onOpen);
                        }}
                      >
                        {t("sidebar:changeUsername")}
                      </Button>
                    </Group>

                    <Group grow>
                      <Button
                        variant="light"
                        color="yellow"
                        leftSection={<IconMail size="1rem" />}
                        onClick={() => {
                          onClose();
                          openChangeEmail(onOpen);
                        }}
                      >
                        {t("sidebar:changeEmail")}
                      </Button>

                      <Button
                        variant="light"
                        color="yellow"
                        leftSection={<IconLock size="1rem" />}
                        onClick={() => {
                          onClose();
                          openChangePassword(onOpen);
                        }}
                      >
                        {t("sidebar:changePassword")}
                      </Button>
                    </Group>

                    <Group grow>
                      <Button
                        variant="light"
                        color="red"
                        leftSection={<IconLogout size="1rem" />}
                        onClick={() => {
                          onClose();
                          openModalLogout(onOpen);
                        }}
                      >
                        {t("auth:logout")}
                      </Button>

                      <Button
                        variant="subtle"
                        color="red"
                        leftSection={<IconTrash size="1rem" />}
                        onClick={() => {
                          onClose();
                          openDeleteAccount(onOpen);
                        }}
                      >
                        {t("sidebar:deleteAccount")}
                      </Button>
                    </Group>

                    <Divider />

                    {/* Devices management */}
                    <Text size="sm" c="dimmed">
                      {t("sidebar:devicesDescription")}
                    </Text>
                    <Button
                      variant="light"
                      leftSection={<IconDevices size="1rem" />}
                      onClick={() => {
                        onClose();
                        openManageEasyLogin(onOpen);
                      }}
                    >
                      {t("sidebar:manageDevices")}
                    </Button>
                  </Stack>
                ) : (
                  <Stack gap="sm">
                    <Text c="dimmed">{t("sidebar:notLoggedIn")}</Text>
                    <Button component="a" href={authUrl} leftSection={<IconLogin2 size="1rem" />}>
                      {t("auth:login")}
                    </Button>
                  </Stack>
                )}
              </Paper>
            </Box>

            {/* General Section */}
            <Box>
              <Group gap="xs" mb="xs">
                <IconSettings size="1rem" />
                <Title
                  ref={generalRef}
                  order={5}
                  data-config-heading={t("sidebar:general")}
                  style={{ scrollMarginTop: "1rem" }}
                >
                  {t("sidebar:general")}
                </Title>
              </Group>
              <Paper shadow="md" p="md" radius="md" withBorder>
                <Stack gap="md">
                  {/* About section */}
                  <AboutSection />

                  <Divider />

                  <Select
                    label={t("common:language")}
                    value={parseLanguage(i18n.language)}
                    onChange={(value) => {
                      if (value) void changeLanguage(value as SupportedLanguage, true);
                    }}
                    data={supportedLanguages.map((lng) => ({
                      value: lng,
                      label: languageNames[lng],
                    }))}
                  />

                  <Divider />

                  <Stack gap="xs">
                    <Button
                      variant="subtle"
                      leftSection={<IconScript size="1rem" />}
                      justify="flex-start"
                      onClick={() => {
                        modals.open({
                          overlayProps: { backgroundOpacity: 1 },
                          title: <LogoText />,
                          size: "xl",
                          children: <TermsOrPrivacy toLoad="terms" />,
                        });
                      }}
                    >
                      {t("auth:termsOfService")}
                    </Button>

                    <Button
                      variant="subtle"
                      leftSection={<IconScript size="1rem" />}
                      justify="flex-start"
                      onClick={() => {
                        modals.open({
                          overlayProps: { backgroundOpacity: 1 },
                          title: <LogoText />,
                          size: "xl",
                          children: <TermsOrPrivacy toLoad="privacy" />,
                        });
                      }}
                    >
                      {t("auth:privacyPolicy")}
                    </Button>

                    <Button
                      variant="subtle"
                      leftSection={<IconLicense size="1rem" />}
                      justify="flex-start"
                      onClick={openLicensesModal}
                    >
                      {t("auth:openSourceLicenses")}
                    </Button>
                  </Stack>
                </Stack>
              </Paper>
            </Box>

            {/* Hotkeys Section */}
            <Box>
              <Group gap="xs" mb="xs">
                <IconKeyboard size="1rem" />
                <Title
                  ref={hotkeysRef}
                  order={5}
                  data-config-heading={t("sidebar:hotkeys")}
                  style={{ scrollMarginTop: "1rem" }}
                >
                  {t("sidebar:hotkeys")}
                </Title>
              </Group>
              <Paper shadow="md" p="md" radius="md" withBorder>
                <Stack gap="md">
                  <Text size="sm" c="dimmed">
                    {t("sidebar:hotkeysDescription")}
                  </Text>

                  {/* The same registry the shortcuts sheet (?) lists, so this cannot drift */}
                  <ShortcutGroups />
                </Stack>
              </Paper>
            </Box>

            {/* Bottom spacing */}
            <Box h={20} />
          </Stack>
        </Box>
      </ScrollArea>
    </Box>
  );
}

function AboutSection() {
  const { t } = useTranslation("sidebar");

  return (
    <Stack align="center" gap="sm">
      <Box w="4rem" h="4rem">
        <RenderMainFavicon />
      </Box>

      <Title order={4} ff={brandFont.fontFamily}>
        {t("mantinebuilder")}
      </Title>

      <Box
        display="grid"
        style={{
          gridTemplateColumns: "1fr 1fr",
          gap: "0.5rem",
        }}
      >
        <Stack w="100%" align="end" gap="0.25rem">
          <Text size="xs">{t("mantinebuilder")}</Text>
          <Text size="xs">{t("mantine")}</Text>
          <Text size="xs">{t("tablerIcons")}</Text>
        </Stack>

        <Stack w="100%" align="start" gap="0.25rem">
          <Text size="xs" c="dimmed">
            {packageInfo.version}
          </Text>
          <Text size="xs" c="dimmed">
            {packageInfo.dependencies["@mantine/core"].replace("^", "")}
          </Text>
          <Text size="xs" c="dimmed">
            {packageInfo.dependencies["@tabler/icons-react"].replace("^", "")}
          </Text>
        </Stack>
      </Box>
    </Stack>
  );
}
