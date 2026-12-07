import { Group, ThemeIcon, Tooltip } from "@mantine/core";
import { IconArrowDown, IconArrowUp } from "@tabler/icons-react";
import { useIsFetching, useIsMutating } from "@tanstack/react-query";
import { motion, Transition } from "motion/react";
import { useTranslation } from "react-i18next";

const flowKeyframes = {
  down: { y: ["-60%", "0%", "60%"], opacity: [0, 1, 0] },
  up: { y: ["60%", "0%", "-60%"], opacity: [0, 1, 0] },
};

const FLOW_DURATION = 1.2;
const COPIES = 3;
const delays = Array.from({ length: COPIES }, (_, idx) => idx * (FLOW_DURATION / COPIES));
const baseTransition: Transition = {
  duration: FLOW_DURATION,
  repeat: Infinity,
  repeatDelay: 0,
  ease: "linear" as const,
};

const iconLayerStyle = {
  position: "absolute" as const,
  inset: 0,
  display: "grid",
  placeItems: "center",
};

const ARROW_SIZE = "0.6rem";
type FlowDirection = keyof typeof flowKeyframes;

export function OperationsIndicators() {
  const { t } = useTranslation("common");
  const activeQueries = useIsFetching();
  const activeMutations = useIsMutating();

  return (
    <Group gap={"0.25rem"}>
      {activeQueries > 0 ? (
        <ArrowFlowIndicator
          color="green"
          direction="down"
          count={activeQueries}
          label={t("pendingQueries")}
        />
      ) : null}

      {activeMutations > 0 ? (
        <ArrowFlowIndicator
          color="red"
          direction="up"
          count={activeMutations}
          label={t("pendingMutations")}
        />
      ) : null}
    </Group>
  );
}

type ArrowFlowIndicatorProps = {
  color: string;
  direction: FlowDirection;
  count: number;
  label: string;
};

function ArrowFlowIndicator({ color, direction, count, label }: ArrowFlowIndicatorProps) {
  const Icon = direction === "down" ? IconArrowDown : IconArrowUp;

  return (
    <Tooltip label={`${label}: ${count}`} openDelay={400} withArrow>
      <ThemeIcon
        radius={"xl"}
        size={"sm"}
        color={color}
        variant="light"
        style={{ position: "relative", overflow: "hidden" }}
      >
        {delays.map((delay) => (
          <motion.div
            key={`${direction}-${delay}`}
            animate={flowKeyframes[direction]}
            transition={{ ...baseTransition, delay }}
            style={iconLayerStyle}
          >
            <Icon size={ARROW_SIZE} stroke={6} />
          </motion.div>
        ))}
      </ThemeIcon>
    </Tooltip>
  );
}
