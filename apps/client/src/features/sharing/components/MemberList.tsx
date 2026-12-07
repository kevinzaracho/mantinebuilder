import {
  ActionIcon,
  Avatar,
  Badge,
  Group,
  Menu,
  MenuDivider,
  MenuDropdown,
  MenuItem,
  MenuTarget,
  Select,
  Stack,
  Text,
  Tooltip,
} from "@mantine/core";
import { modals } from "@mantine/modals";
import { notifications } from "@mantine/notifications";
import {
  IconArrowsExchange,
  IconDoorExit,
  IconDotsVertical,
  IconUserMinus,
} from "@tabler/icons-react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { ProjectRole } from "@shared/roles";
import type { InvitableRole, ProjectMemberInfo } from "@shared/types/sharing";
import {
  useMutationChangeMemberRole,
  useMutationRemoveMember,
  useMutationTransferOwnership,
} from "../api/mutationsSharing";
import { sharingErrorKey } from "../utils/errors";
import {
  canChangeMemberRole,
  canRemoveMember,
  canTransferOwnership,
  isSameAccount,
} from "../utils/permissions";
import { RoleBadge } from "./RoleBadge";

interface MemberListProps {
  projectId: string;
  members: ProjectMemberInfo[];
  callerRole: string | undefined;
  sessionEmail: string | undefined;
}

/** Every member with their role. The owner can change roles, and anyone can leave. */
export function MemberList({ projectId, members, callerRole, sessionEmail }: MemberListProps) {
  return (
    <Stack gap="sm">
      {members.map((member) => (
        <MemberRow
          key={member.userId}
          projectId={projectId}
          member={member}
          callerRole={callerRole}
          isSelf={isSameAccount(sessionEmail, member.email)}
        />
      ))}
    </Stack>
  );
}

interface MemberRowProps {
  projectId: string;
  member: ProjectMemberInfo;
  callerRole: string | undefined;
  isSelf: boolean;
}

function MemberRow({ projectId, member, callerRole, isSelf }: MemberRowProps) {
  const { t } = useTranslation("sharing");
  const navigate = useNavigate();
  const changeRole = useMutationChangeMemberRole(projectId);
  const removeMember = useMutationRemoveMember(projectId);
  const transferOwnership = useMutationTransferOwnership(projectId);

  const showRoleSelect = canChangeMemberRole(callerRole, member, isSelf);
  const showTransfer = canTransferOwnership(callerRole, member, isSelf);
  const showRemove = canRemoveMember(callerRole, member, isSelf) && !isSelf;
  const showLeave = isSelf && member.role !== ProjectRole.OWNER;
  const hasMenu = showTransfer || showRemove || showLeave;

  const changeRoleTo = (role: InvitableRole) => {
    changeRole.mutate(
      { userId: member.userId, role },
      {
        onSuccess: () => {
          notifications.show({ color: "green", message: t("roleChanged") });
        },
        onError: (error) => {
          notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
        },
      },
    );
  };

  const confirmRemove = () => {
    modals.openConfirmModal({
      modalId: `remove-member-${member.userId}`,
      title: t("confirmRemoveTitle", { name: member.username }),
      children: <Text size="sm">{t("confirmRemoveMessage")}</Text>,
      labels: { confirm: t("removeMember"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => {
        removeMember.mutate(member.userId, {
          onSuccess: () => {
            notifications.show({ color: "green", message: t("memberRemoved") });
          },
          onError: (error) => {
            notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
          },
        });
      },
    });
  };

  const confirmLeave = () => {
    modals.openConfirmModal({
      modalId: "leave-project",
      title: t("confirmLeaveTitle"),
      children: <Text size="sm">{t("confirmLeaveMessage")}</Text>,
      labels: { confirm: t("leaveProject"), cancel: t("cancel") },
      confirmProps: { color: "red" },
      onConfirm: () => {
        removeMember.mutate(member.userId, {
          onSuccess: () => {
            notifications.show({ color: "green", message: t("leftProject") });
            void navigate("/");
          },
          onError: (error) => {
            notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
          },
        });
      },
    });
  };

  const confirmTransfer = () => {
    modals.openConfirmModal({
      modalId: `transfer-ownership-${member.userId}`,
      title: t("confirmTransferTitle", { name: member.username }),
      children: <Text size="sm">{t("confirmTransferMessage", { name: member.username })}</Text>,
      labels: { confirm: t("transferOwnership"), cancel: t("cancel") },
      confirmProps: { color: "violet" },
      onConfirm: () => {
        transferOwnership.mutate(member.userId, {
          onSuccess: () => {
            notifications.show({ color: "green", message: t("ownershipTransferred") });
          },
          onError: (error) => {
            notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
          },
        });
      },
    });
  };

  return (
    <Group justify="space-between" wrap="nowrap" gap="sm">
      <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
        <Avatar
          src={member.avatarUrl ?? undefined}
          name={member.username}
          color="initials"
          radius="xl"
          size={32}
        />
        <Stack gap={0} style={{ minWidth: 0 }}>
          <Group gap="xs" wrap="nowrap">
            <Text size="sm" fw={600} truncate>
              {member.username}
            </Text>
            {isSelf ? (
              <Badge size="xs" variant="outline">
                {t("you")}
              </Badge>
            ) : null}
          </Group>
          <Text size="xs" c="dimmed" truncate>
            {member.email}
          </Text>
        </Stack>
      </Group>

      <Group gap="xs" wrap="nowrap">
        {showRoleSelect ? (
          <Select
            aria-label={t("changeRoleFor", { name: member.username })}
            size="xs"
            w={112}
            allowDeselect={false}
            data={[
              { value: "editor", label: t("roles.editor") },
              { value: "viewer", label: t("roles.viewer") },
            ]}
            value={member.role}
            onChange={(value) => {
              if (value === "editor" || value === "viewer") {
                changeRoleTo(value);
              }
            }}
            disabled={changeRole.isPending}
          />
        ) : (
          <RoleBadge role={member.role} />
        )}

        {hasMenu ? (
          <Menu position="bottom-end" width={220}>
            <MenuTarget>
              <Tooltip label={t("memberOptions")}>
                <ActionIcon
                  variant="subtle"
                  size="md"
                  aria-label={t("memberOptionsFor", { name: member.username })}
                >
                  <IconDotsVertical size="1rem" />
                </ActionIcon>
              </Tooltip>
            </MenuTarget>
            <MenuDropdown>
              {showTransfer ? (
                <MenuItem
                  leftSection={<IconArrowsExchange size="1rem" />}
                  onClick={confirmTransfer}
                >
                  {t("transferOwnership")}
                </MenuItem>
              ) : null}
              {showTransfer && showRemove ? <MenuDivider /> : null}
              {showRemove ? (
                <MenuItem
                  color="red"
                  leftSection={<IconUserMinus size="1rem" />}
                  onClick={confirmRemove}
                >
                  {t("removeMember")}
                </MenuItem>
              ) : null}
              {showLeave ? (
                <MenuItem
                  color="red"
                  leftSection={<IconDoorExit size="1rem" />}
                  onClick={confirmLeave}
                >
                  {t("leaveProject")}
                </MenuItem>
              ) : null}
            </MenuDropdown>
          </Menu>
        ) : null}
      </Group>
    </Group>
  );
}
