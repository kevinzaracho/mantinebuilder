import { Menu, ActionIcon, Tooltip, Group, Text } from "@mantine/core";
import { IconLanguage, IconCheck } from "@tabler/icons-react";
import { supportedLanguages, languageNames, type SupportedLanguage } from "../constants";

export interface LanguageSelectorProps {
  /** Display variant */
  variant?: "icon" | "full";
  /** Current language */
  currentLanguage: SupportedLanguage;
  /** Callback when language changes */
  onLanguageChange: (lng: SupportedLanguage) => void;
  /** Translations */
  translations?: {
    language?: string;
  };
}

/**
 * Component to select the app language.
 *
 * This is a controlled component - the parent must provide
 * currentLanguage and handle language changes.
 */
export function LanguageSelector({
  variant = "icon",
  currentLanguage,
  onLanguageChange,
  translations = {},
}: LanguageSelectorProps) {
  const languageLabel = translations.language ?? "Language";

  return (
    <Menu position="bottom-end" withinPortal>
      <Menu.Target>
        {variant === "icon" ? (
          <Tooltip label={languageLabel}>
            <ActionIcon variant="subtle" color="default" size="lg">
              <IconLanguage size="1.25rem" />
            </ActionIcon>
          </Tooltip>
        ) : (
          <ActionIcon variant="subtle" color="default" size="lg">
            <Group gap="xs">
              <IconLanguage size="1rem" />
              <Text size="sm">{languageNames[currentLanguage]}</Text>
            </Group>
          </ActionIcon>
        )}
      </Menu.Target>

      <Menu.Dropdown>
        <Menu.Label>{languageLabel}</Menu.Label>
        {supportedLanguages.map((lng: SupportedLanguage) => (
          <Menu.Item
            key={lng}
            onClick={() => onLanguageChange(lng)}
            leftSection={
              currentLanguage === lng ? (
                <IconCheck size="1rem" />
              ) : (
                <span style={{ width: "1rem" }} />
              )
            }
          >
            {languageNames[lng]}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
