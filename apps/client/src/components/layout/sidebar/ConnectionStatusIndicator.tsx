import { ActionIcon, Tooltip } from "@mantine/core";
import { IconCloudOff } from "@tabler/icons-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useQueryClient } from "@tanstack/react-query";
import { useQueryAuthChecker } from "@features/auth/hooks/useQueryAuthChecker";

/**
 * Indicator that shows when the server connection is lost.
 * Allows the user to continue working and manually retry.
 * Automatically pings the server periodically (via useQueryAuthChecker refetchInterval).
 */
export function ConnectionStatusIndicator() {
  const { t } = useTranslation("common");
  const { queryAuthChecker } = useQueryAuthChecker();
  const queryClient = useQueryClient();

  // Don't show offline indicator while:
  // - Initial check is pending
  // - Currently fetching/refetching (might be reconnecting)
  // Only show when we're sure we have a network error and not actively checking
  const isOffline =
    !queryAuthChecker.isPending &&
    !queryAuthChecker.isFetching &&
    queryAuthChecker.data === "network-error";

  if (!isOffline) return null;

  const handleRetry = () => {
    void queryClient.invalidateQueries({ queryKey: ["auth", "checker"] });
  };

  return (
    <Tooltip label={t("serverOffline")} withArrow position="bottom">
      <ActionIcon
        component={motion.button}
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0 }}
        variant="light"
        color="orange"
        size="sm"
        radius="xl"
        onClick={handleRetry}
        style={{ position: "relative", overflow: "hidden" }}
        aria-label={t("serverOffline")}
      >
        <motion.div
          animate={{ opacity: [1, 0.4, 1] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        >
          <IconCloudOff size="0.9rem" stroke={2} />
        </motion.div>
      </ActionIcon>
    </Tooltip>
  );
}
