/**
 * CommonMenuItems - Shared menu items rendered at the bottom of all menus.
 *
 * Includes: Configuration, About, Language submenu, Other submenu (Terms, Privacy, Licenses).
 * Used by MainMenu, ProjectMenu, PageEditorMenu, and ThemeEditorMenu.
 */

import { MenuItem, MenuSub, MenuSubDropdown, MenuSubItem, MenuSubTarget } from "@mantine/core";
import { modals } from "@mantine/modals";
import {
  IconCheck,
  IconInfoCircle,
  IconLanguage,
  IconLicense,
  IconScript,
  IconSettings,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { LogoText } from "@features/auth/components/LogoText";
import { openLicensesModal } from "@features/auth/openLicensesModal";
import { TermsOrPrivacy } from "@features/auth/TermsOrPrivacy";
import { useGuestMode } from "@features/auth/hooks/useGuestMode";
import {
  supportedLanguages,
  languageNames,
  changeLanguage,
  getCurrentLanguage,
  type SupportedLanguage,
} from "@lib/i18n";
import { AboutModalContent } from "../About";
import { openConfigurationModal } from "../openConfigurationModal";

/**
 * Renders the common bottom section of every app menu:
 * Configuration, About, Language picker, and Other (Terms/Privacy/Licenses).
 *
 * Must be rendered inside a `<MenuDropdown>`.
 */
export function CommonMenuItems() {
  const { t } = useTranslation(["sidebar", "auth", "common"]);
  const { isAuthenticated } = useGuestMode();
  const currentLanguage = getCurrentLanguage();

  const handleLanguageChange = (lng: SupportedLanguage) => {
    void changeLanguage(lng, isAuthenticated);
  };

  const openModalAbout = () => {
    modals.open({
      modalId: "about-modal",
      centered: true,
      size: "xs",
      withCloseButton: false,
      children: <AboutModalContent />,
      padding: 0,
      radius: "lg",
      styles: { content: { overflow: "hidden" } },
    });
  };

  const openTerms = () => {
    modals.open({
      overlayProps: { backgroundOpacity: 1 },
      title: <LogoText />,
      size: "xl",
      children: <TermsOrPrivacy toLoad="terms" />,
    });
  };

  const openPrivacy = () => {
    modals.open({
      overlayProps: { backgroundOpacity: 1 },
      title: <LogoText />,
      size: "xl",
      children: <TermsOrPrivacy toLoad="privacy" />,
    });
  };

  return (
    <>
      {/* Configuration */}
      <MenuItem leftSection={<IconSettings size="1rem" />} onClick={openConfigurationModal}>
        {t("sidebar:configuration")}
      </MenuItem>

      {/* About */}
      <MenuItem leftSection={<IconInfoCircle size="1rem" />} onClick={openModalAbout}>
        {t("sidebar:about")}
      </MenuItem>

      {/* Language submenu */}
      <MenuSub>
        <MenuSubTarget>
          <MenuSubItem leftSection={<IconLanguage size="1rem" />}>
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

      {/* Other submenu */}
      <MenuSub>
        <MenuSubTarget>
          <MenuSubItem>{t("sidebar:other")}</MenuSubItem>
        </MenuSubTarget>

        <MenuSubDropdown>
          <MenuItem leftSection={<IconScript size="1rem" />} onClick={openTerms}>
            {t("auth:termsOfService")}
          </MenuItem>

          <MenuItem leftSection={<IconScript size="1rem" />} onClick={openPrivacy}>
            {t("auth:privacyPolicy")}
          </MenuItem>

          <MenuItem leftSection={<IconLicense size="1rem" />} onClick={openLicensesModal}>
            {t("auth:openSourceLicenses")}
          </MenuItem>
        </MenuSubDropdown>
      </MenuSub>
    </>
  );
}
