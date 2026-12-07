import { Alert, Button, Group, List, Select, Stack } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconMailPlus } from "@tabler/icons-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { InvitableRole, SkippedEntry } from "@shared/types/sharing";
import { useMutationInviteMembers } from "../api/mutationsSharing";
import { sharingErrorKey } from "../utils/errors";
import { inviteRolesFor } from "../utils/permissions";
import { EmailChipsInput, useEmailChips } from "./EmailChipsInput";

interface InviteFormProps {
  projectId: string;
  callerRole: string | undefined;
}

/** Invite by email. Owners pick editor or viewer, editors can only invite viewers. */
export function InviteForm({ projectId, callerRole }: InviteFormProps) {
  const { t } = useTranslation("sharing");
  const roles = inviteRolesFor(callerRole);
  const chips = useEmailChips();
  const [role, setRole] = useState<InvitableRole>("viewer");
  const [skipped, setSkipped] = useState<SkippedEntry[]>([]);
  const inviteMembers = useMutationInviteMembers(projectId);

  const submit = () => {
    const next = chips.preview(chips.draft);
    if (next.invalid.length > 0 || next.overflow > 0) {
      chips.commit(chips.draft);
      return;
    }
    if (next.emails.length === 0) {
      chips.setError(t("addAtLeastOne"));
      return;
    }

    setSkipped([]);
    inviteMembers.mutate(
      { emails: next.emails, role },
      {
        onSuccess: (result) => {
          chips.clear();
          setSkipped(result.skipped);
          if (result.invited.length > 0) {
            notifications.show({
              color: "green",
              message: t("invitationsSent", { count: result.invited.length }),
            });
          }
        },
        onError: (error) => {
          notifications.show({ color: "red", message: t(sharingErrorKey(error)) });
        },
      },
    );
  };

  return (
    <Stack gap="sm">
      <EmailChipsInput
        chips={chips}
        label={t("inviteEmailsLabel")}
        placeholder={t("inviteEmailsPlaceholder")}
        disabled={inviteMembers.isPending}
      />

      <Group align="flex-end" justify="space-between" wrap="nowrap">
        <Select
          label={t("inviteRoleLabel")}
          aria-label={t("inviteRoleLabel")}
          data={roles.map((value) => ({ value, label: t(`roles.${value}`) }))}
          value={role}
          onChange={(value) => {
            if (value === "editor" || value === "viewer") {
              setRole(value);
            }
          }}
          allowDeselect={false}
          disabled={inviteMembers.isPending || roles.length < 2}
          w={160}
          checkIconPosition="right"
        />

        <Button
          onClick={submit}
          loading={inviteMembers.isPending}
          leftSection={<IconMailPlus size="1rem" />}
        >
          {t("inviteButton")}
        </Button>
      </Group>

      {skipped.length > 0 && (
        <Alert
          color="yellow"
          variant="light"
          title={t("skippedTitle")}
          withCloseButton
          onClose={() => setSkipped([])}
        >
          <List size="sm" spacing="xs">
            {skipped.map((entry) => (
              <List.Item key={entry.email}>
                {t(`skipReason.${entry.reason}`, { email: entry.email })}
              </List.Item>
            ))}
          </List>
        </Alert>
      )}
    </Stack>
  );
}
