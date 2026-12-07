import { AUTH_APP_URL } from "@lib/app-urls";
import {
  ActionIcon,
  Avatar,
  Box,
  Group,
  Indicator,
  Loader,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuLabel,
  MenuSub,
  MenuSubDropdown,
  MenuSubItem,
  MenuSubTarget,
  MenuTarget,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import {
  IconAlertTriangle,
  IconCheck,
  IconDevices,
  IconDotsVertical,
  IconInfoCircle,
  IconLanguage,
  IconLicense,
  IconLock,
  IconLogin2,
  IconLogout,
  IconPhotoCircle,
  IconScript,
  IconTrash,
  IconUserQuestion,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { openChangePassword } from "@features/account/components/ChangePassword/openChangePassword";
import { openManageEasyLogin } from "@features/account/components/ManageEasyLogin/openManageEasyLogin";
import { openModalChangeAvatar } from "@features/account/components/ModalChangeAvatar";
import { openModalLogout } from "@features/account/components/openModalLogout";
import { LogoText } from "@features/auth/components/LogoText";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import { openLicensesModal } from "@features/auth/openLicensesModal";
import { TermsOrPrivacy } from "@features/auth/TermsOrPrivacy";
import {
  supportedLanguages,
  languageNames,
  changeLanguage,
  getCurrentLanguage,
  type SupportedLanguage,
} from "@lib/i18n";
import { AboutModalContent } from "./About";
import { LogoButton } from "./LogoButton";

const authUrl = AUTH_APP_URL;
import { useQuerySessionUser } from "./useQuerySessionUser";
import { OperationsIndicators } from "./OperationsIndicators";
import { ConnectionStatusIndicator } from "./ConnectionStatusIndicator";
import { UpdateIndicator } from "./UpdateIndicator";

export function SidebarTop() {
  return (
    <Group p={"sm"} justify="space-between" align="center">
      <LogoButton />

      <Group gap={"xs"}>
        <ConnectionStatusIndicator />

        <OperationsIndicators />

        <UpdateIndicator />

        <ButtonAccount />
      </Group>
    </Group>
  );
}

function ButtonAccount() {
  const { querySessionUser } = useQuerySessionUser();
  const { isGuestMode, isAuthenticated } = useGuestMode();
  const { t } = useTranslation(["sidebar", "auth", "common"]);
  const currentLanguage = getCurrentLanguage();

  const handleLanguageChange = (lng: SupportedLanguage) => {
    // Save to server if user is authenticated
    void changeLanguage(lng, isAuthenticated);
  };

  // Determine indicator color based on auth state
  const indicatorColor = isAuthenticated ? "green" : isGuestMode ? "orange" : "gray";

  return (
    <Menu>
      <MenuTarget>
        <Tooltip
          label={isGuestMode ? t("sidebar:guestModeTitle") : undefined}
          disabled={!isGuestMode}
          position="bottom"
        >
          <ActionIcon
            w={32}
            h={32}
            variant="transparent"
            radius={"100%"}
            aria-label={t("sidebar:account")}
          >
            <Indicator color={indicatorColor} withBorder>
              <Box w={32} h={32}>
                {querySessionUser.isPending ? (
                  <Avatar variant="default" size={32}>
                    <Loader size={"xs"} />
                  </Avatar>
                ) : querySessionUser.data?.avatarUrl ? (
                  <Avatar size={32} src={querySessionUser.data.avatarUrl} />
                ) : querySessionUser.data?.username ? (
                  <Avatar
                    variant="gradient"
                    size={32}
                    name={querySessionUser.data.username}
                    color="initials"
                  />
                ) : (
                  <Avatar variant="light" color="orange" size={32}>
                    <IconUserQuestion size={"1rem"} />
                  </Avatar>
                )}
              </Box>
            </Indicator>
          </ActionIcon>
        </Tooltip>
      </MenuTarget>

      <MenuDropdown>
        {/* Guest mode header with warning */}
        {isGuestMode && !isAuthenticated ? (
          <>
            <Box px="sm" py="xs">
              <Stack gap="xs">
                <Group gap="xs">
                  <IconAlertTriangle size="1rem" color="var(--mantine-color-orange-6)" />
                  <Text size="sm" fw={600} c="orange">
                    {t("sidebar:guestModeTitle")}
                  </Text>
                </Group>
                <Text size="xs" c="dimmed">
                  {t("sidebar:guestModeDescription")}
                </Text>
              </Stack>
            </Box>
            <MenuDivider />
            <MenuItem
              component="a"
              href={authUrl}
              leftSection={<IconLogin2 size={"1rem"} />}
              color="blue"
            >
              {t("auth:login")}
            </MenuItem>
            <MenuItem
              component="a"
              href={`${authUrl}/auth/new`}
              leftSection={<IconLogin2 size={"1rem"} />}
            >
              {t("auth:createAccount")}
            </MenuItem>
          </>
        ) : !querySessionUser.data?.username ? (
          <>
            <MenuLabel>{t("sidebar:account")}</MenuLabel>
            <MenuItem component="a" href={authUrl} leftSection={<IconLogin2 size={"1rem"} />}>
              {t("auth:login")}
            </MenuItem>
          </>
        ) : (
          <>
            <MenuLabel>{querySessionUser.data.username}</MenuLabel>
            {querySessionUser.isPending ? (
              <MenuItem disabled leftSection={<Loader size={"1rem"} />}>
                {t("common:waitMoment")}
              </MenuItem>
            ) : (
              <>
                <MenuItem
                  onClick={() => {
                    openModalChangeAvatar();
                  }}
                  leftSection={<IconPhotoCircle size={"1rem"} />}
                >
                  {t("sidebar:changeAvatar")}
                </MenuItem>

                <MenuItem
                  onClick={() => {
                    openModalLogout();
                  }}
                  color="red"
                  leftSection={<IconLogout size={"1rem"} />}
                >
                  {t("auth:logout")}
                </MenuItem>

                <MenuSub>
                  <MenuSubTarget>
                    <MenuSubItem leftSection={<IconDotsVertical size={"1rem"} />}>
                      {t("sidebar:more")}
                    </MenuSubItem>
                  </MenuSubTarget>

                  <MenuSubDropdown>
                    <MenuItem
                      onClick={() => {
                        openManageEasyLogin();
                      }}
                      leftSection={<IconDevices size={"1rem"} />}
                    >
                      {t("sidebar:devices")}
                    </MenuItem>

                    <MenuItem
                      onClick={() => {
                        openChangePassword();
                      }}
                      leftSection={<IconLock size={"1rem"} />}
                    >
                      {t("sidebar:changePassword")}
                    </MenuItem>

                    <MenuItem color="red" leftSection={<IconTrash size={"1rem"} />}>
                      {t("sidebar:deleteAccount")}
                    </MenuItem>
                  </MenuSubDropdown>
                </MenuSub>
              </>
            )}
          </>
        )}

        <MenuDivider />

        <MenuLabel>{t("sidebar:other")}</MenuLabel>

        <MenuItemAbout />

        <MenuItem
          leftSection={<IconScript size={"1rem"} />}
          onClick={() => {
            modals.open({
              overlayProps: {
                backgroundOpacity: 1,
              },
              title: <LogoText />,
              size: "xl",
              children: <TermsOrPrivacy toLoad="terms" />,
            });
          }}
        >
          {t("auth:termsOfService")}
        </MenuItem>

        <MenuItem
          leftSection={<IconScript size={"1rem"} />}
          onClick={() => {
            modals.open({
              overlayProps: {
                backgroundOpacity: 1,
              },
              title: <LogoText />,
              size: "xl",
              children: <TermsOrPrivacy toLoad="privacy" />,
            });
          }}
        >
          {t("auth:privacyPolicy")}
        </MenuItem>

        {/* Language selector submenu - before licenses */}
        <MenuSub>
          <MenuSubTarget>
            <MenuSubItem leftSection={<IconLanguage size={"1rem"} />}>
              {t("common:language")}
            </MenuSubItem>
          </MenuSubTarget>

          <MenuSubDropdown>
            {supportedLanguages.map((lng) => (
              <MenuItem
                key={lng}
                onClick={() => handleLanguageChange(lng)}
                leftSection={
                  currentLanguage === lng ? (
                    <IconCheck size="1rem" />
                  ) : (
                    <span style={{ width: "1rem" }} />
                  )
                }
              >
                {languageNames[lng]}
              </MenuItem>
            ))}
          </MenuSubDropdown>
        </MenuSub>

        <MenuItem leftSection={<IconLicense size={"1rem"} />} onClick={openLicensesModal}>
          {t("auth:openSourceLicenses")}
        </MenuItem>
      </MenuDropdown>
    </Menu>
  );
}

function MenuItemAbout() {
  const { t } = useTranslation("sidebar");

  function openModalAbout() {
    modals.open({
      modalId: "about-modal",
      centered: true,
      size: "xs",
      withCloseButton: false,
      children: <AboutModalContent />,
      padding: 0,
      radius: "lg",
      styles: {
        content: {
          overflow: "hidden",
        },
      },
    });
  }

  return (
    <MenuItem onClick={openModalAbout} leftSection={<IconInfoCircle size={"1rem"} />}>
      {t("about")}
    </MenuItem>
  );
}
