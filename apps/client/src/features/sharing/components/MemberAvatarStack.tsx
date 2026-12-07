import { Avatar, AvatarGroup, Tooltip } from "@mantine/core";
import { useTranslation } from "react-i18next";

export interface AvatarStackMember {
  userId: string;
  username: string;
  avatarUrl?: string | null;
}

interface MemberAvatarStackProps {
  members: AvatarStackMember[];
  /** Members in the project, when it is more than the ones passed in. */
  total?: number;
  size?: number;
  max?: number;
}

/** Overlapping member avatars, with a "+n" bubble for the members not shown. */
export function MemberAvatarStack({ members, total, size = 28, max = 4 }: MemberAvatarStackProps) {
  const { t } = useTranslation("sharing");

  if (members.length === 0) {
    return null;
  }

  const shown = members.slice(0, max);
  const count = Math.max(total ?? members.length, members.length);
  const hidden = count - shown.length;
  const names = members.map((member) => member.username).join(", ");

  return (
    <Tooltip label={names} openDelay={300} multiline maw={240}>
      <AvatarGroup spacing="xs" aria-label={t("membersCount", { count })}>
        {shown.map((member) => (
          <Avatar
            key={member.userId}
            src={member.avatarUrl ?? undefined}
            name={member.username}
            color="initials"
            size={size}
            radius="xl"
          />
        ))}
        {hidden > 0 ? (
          <Avatar size={size} radius="xl" variant="default">
            +{hidden}
          </Avatar>
        ) : null}
      </AvatarGroup>
    </Tooltip>
  );
}
