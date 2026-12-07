import {
  Anchor,
  Group,
  HoverCard,
  HoverCardDropdown,
  HoverCardTarget,
  InputLabel,
  Typography,
} from "@mantine/core";
import { IconHelpCircle } from "@tabler/icons-react";
import { ReactNode } from "react";

interface InputLabelInfoGroupProps {
  label: ReactNode;
  info?: ReactNode;
  showInfo?: boolean;
}

export function InputLabelInfoGroup({ label, info, showInfo = true }: InputLabelInfoGroupProps) {
  return (
    <Group gap={"xs"}>
      {showInfo && info ? (
        <HoverCard withArrow position="right">
          <HoverCardTarget>
            <Anchor inline inherit w={"1rem"} h={"1rem"}>
              <IconHelpCircle size={"1rem"} />
            </Anchor>
          </HoverCardTarget>

          <HoverCardDropdown>
            <Typography>{info}</Typography>
          </HoverCardDropdown>
        </HoverCard>
      ) : null}

      <InputLabel>{label}</InputLabel>
    </Group>
  );
}
