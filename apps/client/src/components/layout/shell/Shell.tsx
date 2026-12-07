import { ActionIcon, alpha, Box, Center, Paper, useComputedColorScheme } from "@mantine/core";
import { useMediaQuery } from "@mantine/hooks";
import { IconGripVertical, IconLayoutSidebar } from "@tabler/icons-react";
import { ReactNode, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Sidebar, SidebarProps } from "../sidebar/Sidebar";
import { ResizeHandle } from "./ResizeHandle";
import { SkipLink } from "@components/common/SkipLink";
import { useResizablePanel } from "@hooks/useResizablePanel";

// Constants for panel sizing (in pixels)
const MIN_PANEL_WIDTH = 352; // 22rem
const MAX_PANEL_WIDTH = 640; // 40rem
const DEFAULT_PANEL_WIDTH = 352; // 22rem

/** Id of the main landmark, the target of the skip link. */
export const MAIN_CONTENT_ID = "main-content";

export interface ShellProps {
  sidebar?: ReactNode;
  children: ReactNode;
  aside?: ReactNode;
  /** Header configuration for the sidebar. If provided, uses new SidebarHeader. */
  sidebarHeader?: SidebarProps["header"];
}

/**
 * The app frame: a navigation sidebar on the left (`nav`), the screen in the middle (`main`) and an
 * optional details panel on the right (`aside`). Below 1024 px the sidebar and the aside become
 * overlays that open from a button, so the content keeps the full width.
 */
export function Shell({ sidebar, children, aside, sidebarHeader }: ShellProps) {
  const { t } = useTranslation("common");

  // Resizable panels
  const {
    width: leftPanelWidth,
    isResizing: isResizingLeft,
    startResizing: startResizingLeft,
    resetWidth: resetLeftWidth,
  } = useResizablePanel({
    minWidth: MIN_PANEL_WIDTH,
    maxWidth: MAX_PANEL_WIDTH,
    defaultWidth: DEFAULT_PANEL_WIDTH,
    storageKey: "mantinebuilder-left-panel-width",
    side: "left",
  });

  const {
    width: rightPanelWidth,
    isResizing: isResizingRight,
    startResizing: startResizingRight,
    resetWidth: resetRightWidth,
  } = useResizablePanel({
    minWidth: MIN_PANEL_WIDTH,
    maxWidth: MAX_PANEL_WIDTH,
    defaultWidth: DEFAULT_PANEL_WIDTH,
    storageKey: "mantinebuilder-right-panel-width",
    side: "right",
  });

  const queryIsSm = `(min-width: ${20 + 22 * 2}rem)`;

  const isSm = useMediaQuery(queryIsSm, undefined, {
    getInitialValueInEffect: false,
  });

  // Below `sm`, the sidebar and the aside take turns (or, without an aside, the sidebar opens over
  // the content from the navigation button).
  const [currentSidebar, setCurrentSidebar] = useState<"left" | "right">("left");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const showSidebar = isSm || (aside ? currentSidebar === "left" : mobileNavOpen);
  const showAside = isSm || currentSidebar === "right";

  const buttonSidebar = useMemo(() => {
    return (
      <Center h={"100%"}>
        <ActionIcon
          onClick={() => {
            setCurrentSidebar((prev) => (prev === "left" ? "right" : "left"));
          }}
          size={"xl"}
          w={"auto"}
          h={"auto"}
          color="bright"
          variant="default"
          aria-label={t("shell.switchPanels")}
          bg={alpha("bright", 0.1)}
          style={{
            paddingInline: "0rem",
            paddingBlock: "1rem",
            backdropFilter: "blur(10px)",
          }}
        >
          <IconGripVertical size={"2rem"} aria-hidden />
        </ActionIcon>
      </Center>
    );
  }, [t]);

  const scheme = useComputedColorScheme();
  const showNavButton = !isSm && !aside && Boolean(sidebar);

  return (
    <>
      <SkipLink targetId={MAIN_CONTENT_ID} />

      {sidebar ? (
        <Box
          style={{
            gridTemplateRows: "auto auto auto 1fr auto auto",
            borderLeft: "none",
            borderTop: "none",
            borderBottom: "none",
            overflow: "hidden",
            transform: showSidebar ? "translateX(0)" : `translateX(-${leftPanelWidth}px)`,
            transition: "transform 200ms ease",
            zIndex: isSm ? undefined : 110,
          }}
          pos={"fixed"}
          left={0}
          top={0}
          bottom={0}
          w={isSm ? leftPanelWidth : `min(${leftPanelWidth}px, 100vw)`}
          h={"100%"}
        >
          <Sidebar header={sidebarHeader} childrenSidebar={sidebar} />
          {isSm && (
            <ResizeHandle
              side="right"
              onMouseDown={startResizingLeft}
              onDoubleClick={resetLeftWidth}
              isResizing={isResizingLeft}
            />
          )}
        </Box>
      ) : null}

      {showNavButton && !mobileNavOpen ? (
        <ActionIcon
          pos="fixed"
          top={12}
          left={12}
          size="lg"
          variant="default"
          radius="md"
          aria-label={t("shell.openNavigation")}
          aria-expanded={mobileNavOpen}
          onClick={() => setMobileNavOpen(true)}
          style={{ zIndex: 105 }}
        >
          <IconLayoutSidebar size={18} aria-hidden />
        </ActionIcon>
      ) : null}

      {showNavButton && mobileNavOpen ? (
        <Box
          pos="fixed"
          top={0}
          right={0}
          bottom={0}
          left={0}
          aria-hidden
          onClick={() => setMobileNavOpen(false)}
          style={{ zIndex: 100, backgroundColor: "rgba(0, 0, 0, 0.35)" }}
        />
      ) : null}

      <Box
        component="main"
        id={MAIN_CONTENT_ID}
        tabIndex={-1}
        style={{ outline: "none" }}
        ml={isSm && sidebar && showSidebar ? leftPanelWidth : 0}
        mr={isSm && aside && showAside ? rightPanelWidth : 0}
      >
        <Box pos={"relative"}>{children}</Box>
      </Box>

      {aside ? (
        <>
          <Paper
            component="aside"
            aria-label={t("shell.details")}
            bg={scheme === "light" ? "gray.1" : "dark.8"}
            pos={"fixed"}
            right={0}
            top={0}
            bottom={0}
            w={isSm ? rightPanelWidth : `min(${rightPanelWidth}px, 100vw)`}
            radius={0}
            style={{
              borderRight: "none",
              borderTop: "none",
              borderBottom: "none",
              overflow: "hidden",
              transform: showAside ? "translateX(0)" : `translateX(${rightPanelWidth}px)`,
              transition: "transform 200ms ease",
            }}
          >
            {isSm && (
              <ResizeHandle
                side="left"
                onMouseDown={startResizingRight}
                onDoubleClick={resetRightWidth}
                isResizing={isResizingRight}
              />
            )}
            <Box pos={"relative"} w={"100%"} h={"100%"} style={{ overflow: "hidden" }}>
              {aside}
            </Box>
          </Paper>
        </>
      ) : null}

      {!isSm && aside ? (
        <>
          <Box
            top={0}
            bottom={0}
            pos={"fixed"}
            p={"0.5rem"}
            {...(currentSidebar === "left" ? { left: "-5rem" } : {})}
            {...(currentSidebar === "right" ? { left: 0 } : {})}
          >
            {buttonSidebar}
          </Box>

          <Box
            top={0}
            bottom={0}
            pos={"fixed"}
            p={"0.5rem"}
            {...(currentSidebar === "right" ? { right: "-5rem" } : {})}
            {...(currentSidebar === "left" ? { right: 0 } : {})}
          >
            {buttonSidebar}
          </Box>
        </>
      ) : null}
    </>
  );
}
