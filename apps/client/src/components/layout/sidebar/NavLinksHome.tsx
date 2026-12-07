import { NavLink, Stack } from "@mantine/core";
import { IconHome } from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { NavLink as NL } from "react-router";

export function NavLinks() {
  const { t } = useTranslation("sidebar");

  return (
    <>
      <Stack gap={0}>
        <NavLink
          component={NL}
          variant="light"
          label={t("start")}
          leftSection={<IconHome size={"1rem"} />}
          to={"/"}
        />
      </Stack>
    </>
  );
}
