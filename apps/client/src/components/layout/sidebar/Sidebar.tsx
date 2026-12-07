import { Box, Divider, Paper, useComputedColorScheme } from "@mantine/core";
import { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { SidebarFooter } from "./SidebarFooter";
import { SidebarTop } from "./SidebarTop";
import { SidebarHeader } from "./SidebarHeader";

export interface SidebarProps {
  childrenSidebar: ReactNode;
  /**
   * Header configuration for the new SidebarHeader component.
   * If not provided, falls back to the legacy SidebarTop.
   */
  header?: {
    title: string;
    subtitle?: string;
    titleLoading?: boolean;
    subtitleLoading?: boolean;
    menu: ReactNode;
    actions?: ReactNode;
  };
}

/** The left navigation (`nav` landmark): header, the screen's own list and the footer tools. */
export function Sidebar({ childrenSidebar, header }: SidebarProps) {
  const scheme = useComputedColorScheme();
  const { t } = useTranslation("common");

  return (
    <Paper
      component="nav"
      aria-label={t("shell.navigation")}
      bg={scheme === "light" ? "gray.1" : "dark.8"}
      radius={0}
      display={"grid"}
      style={{
        gridTemplateRows: "auto auto 1fr auto auto",
        borderLeft: "none",
        borderTop: "none",
        borderBottom: "none",
        overflow: "hidden",
      }}
      pos={"fixed"}
      w={"100%"}
      h={"100%"}
    >
      {header ? (
        <SidebarHeader
          title={header.title}
          subtitle={header.subtitle}
          titleLoading={header.titleLoading}
          subtitleLoading={header.subtitleLoading}
          menu={header.menu}
          actions={header.actions}
        />
      ) : (
        <SidebarTop />
      )}

      <Divider />

      <Box h={"100%"} style={{ overflow: "hidden" }}>
        {childrenSidebar}
      </Box>

      <Divider />

      <SidebarFooter />
    </Paper>
  );
}
