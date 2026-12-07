import { Badge } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { isValidRole, ProjectRole } from "@shared/roles";

const ROLE_COLORS: Record<ProjectRole, string> = {
  [ProjectRole.OWNER]: "violet",
  [ProjectRole.EDITOR]: "blue",
  [ProjectRole.VIEWER]: "gray",
};

/** Translated role label, colored per role. */
export function RoleBadge({ role }: { role: string }) {
  const { t } = useTranslation("sharing");

  if (!isValidRole(role)) {
    return null;
  }

  return (
    <Badge size="xs" variant="light" color={ROLE_COLORS[role]} style={{ flexShrink: 0 }}>
      {t(`roles.${role}`)}
    </Badge>
  );
}
