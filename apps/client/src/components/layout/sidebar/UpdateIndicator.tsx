import { ActionIcon, Tooltip } from "@mantine/core";
import { IconDownload } from "@tabler/icons-react";
import { motion } from "motion/react";
import { useTranslation } from "react-i18next";
import { useUpdateChecker } from "./useUpdateChecker";

/**
 * Update available indicator.
 *
 * Appears when a new version of the application has been deployed.
 * The user can click to reload and get the new version.
 */
export function UpdateIndicator() {
  const { t } = useTranslation("sidebar");
  const { hasUpdate, currentVersion, newVersion, applyUpdate } = useUpdateChecker();

  if (!hasUpdate) {
    return null;
  }

  const tooltipLabel =
    newVersion && newVersion !== currentVersion
      ? t("updateAvailableMessage", { current: currentVersion, new: newVersion })
      : t("updateAvailableSimple");

  return (
    <Tooltip label={tooltipLabel} withArrow>
      <motion.div
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 400, damping: 15 }}
      >
        <motion.div
          animate={{
            boxShadow: [
              "0 0 0 0 rgba(34, 139, 230, 0)",
              "0 0 0 6px rgba(34, 139, 230, 0.4)",
              "0 0 0 0 rgba(34, 139, 230, 0)",
            ],
          }}
          transition={{
            duration: 2,
            repeat: Infinity,
            ease: "easeInOut",
          }}
          style={{ borderRadius: "100%", display: "inline-flex" }}
        >
          <ActionIcon
            variant="light"
            color="blue"
            size="sm"
            radius="xl"
            onClick={applyUpdate}
            style={{ cursor: "pointer" }}
            aria-label="Update available"
          >
            <motion.div
              animate={{ y: [0, 3, -2, 0] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                ease: "easeInOut",
              }}
              style={{ display: "flex", alignItems: "center", justifyContent: "center" }}
            >
              <IconDownload size="0.9rem" />
            </motion.div>
          </ActionIcon>
        </motion.div>
      </motion.div>
    </Tooltip>
  );
}
