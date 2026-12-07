import { Button, Group, Popover, PopoverDropdown, PopoverTarget, Stack, Text } from "@mantine/core";
import { modals } from "@mantine/modals";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useQueryDevices } from "./useQueryDevices";
import type { EasySignInSession } from "@shared/types";
import { IconX } from "@tabler/icons-react";
import { apiPost } from "@lib/api";

export function EasySignInRemoveButton({ easySignIn }: { easySignIn: EasySignInSession }) {
  const { t } = useTranslation("account");
  const { queryDevices } = useQueryDevices();

  const mutationDeleteEasySignIn = useMutation({
    mutationFn: async (easySignInId: string) => {
      await apiPost("/auth/easysignin/delete", { tokenId: easySignInId });

      await queryDevices.refetch();

      modals.updateModal({
        modalId: "manage-easysignin",
        withCloseButton: true,
        closeOnClickOutside: true,
        closeOnEscape: true,
      });
    },
  });

  const handleRemoveClick = async () => {
    modals.updateModal({
      modalId: "manage-easysignin",
      withCloseButton: false,
      closeOnClickOutside: false,
      closeOnEscape: false,
    });

    await mutationDeleteEasySignIn.mutateAsync(easySignIn.id);
  };

  return (
    <Popover withArrow opened={mutationDeleteEasySignIn.isPending ? true : undefined}>
      <PopoverTarget>
        <Button
          variant="light"
          color="red"
          size="xs"
          leftSection={<IconX size={"0.8rem"} strokeWidth={3} />}
        >
          {t("revokeAccess")}
        </Button>
      </PopoverTarget>

      <PopoverDropdown>
        <Stack gap={"xs"} maw={320 / 1.5}>
          <Text size="sm">{t("removeConfirmMessage")}</Text>

          <Group justify="end">
            <Button
              size="xs"
              color="red"
              onClick={handleRemoveClick}
              disabled={mutationDeleteEasySignIn.isPending}
              loading={mutationDeleteEasySignIn.isPending}
            >
              {t("remove")}
            </Button>
          </Group>
        </Stack>
      </PopoverDropdown>
    </Popover>
  );
}
