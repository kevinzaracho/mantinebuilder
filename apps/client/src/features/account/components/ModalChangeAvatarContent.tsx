import {
  Alert,
  Avatar,
  Box,
  Button,
  Center,
  Group,
  LoadingOverlay,
  Popover,
  PopoverDropdown,
  PopoverTarget,
  Stack,
  Text,
} from "@mantine/core";
import { Dropzone, IMAGE_MIME_TYPE } from "@mantine/dropzone";
import { notifications } from "@mantine/notifications";
import { IconUpload, IconUserX, IconX } from "@tabler/icons-react";
import { useMutation } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { apiUpload, ApiClientError } from "@lib/api/api-client";
import { AvatarCropper } from "./AvatarCropper";
import { cropSourceRect, type AvatarCrop } from "../lib/avatar-crop";
import { loadImage, renderAvatarBlob } from "../lib/avatar-image";

interface PickedAvatar {
  url: string;
  image: HTMLImageElement;
}

export function ModalChangeAvatarContent() {
  const { t } = useTranslation("account");
  const { querySessionUser } = useQuerySessionUser();

  const openRef = useRef<() => void>(null);
  const [picked, setPicked] = useState<PickedAvatar | null>(null);

  // The object URL lives while its image is being cropped: revoke it when replaced or unmounted.
  useEffect(() => {
    if (!picked) {
      return;
    }
    return () => URL.revokeObjectURL(picked.url);
  }, [picked]);

  const uploadMutation = useMutation({
    mutationKey: ["upload-avatar"],
    mutationFn: async (blob: Blob) => {
      const formData = new FormData();
      formData.append("avatar", blob, blob.type === "image/png" ? "avatar.png" : "avatar.webp");
      await apiUpload("/user/avatar", formData);
    },
    onSuccess: async () => {
      notifications.show({
        title: t("success"),
        message: t("avatarUpdated"),
        color: "green",
      });
      setPicked(null);
      await querySessionUser.refetch();
    },
    onError: (error) => {
      const message = error instanceof ApiClientError ? error.message : t("avatarUploadFailed");
      notifications.show({
        title: t("error"),
        message,
        color: "red",
      });
    },
  });

  const handleDrop = async (files: File[]) => {
    const file = files[0];
    if (!file) {
      return;
    }

    const url = URL.createObjectURL(file);
    try {
      const image = await loadImage(url);
      setPicked({ url, image });
    } catch {
      URL.revokeObjectURL(url);
      notifications.show({
        id: "change-avatar-read-error",
        title: t("uploadError"),
        message: t("avatarReadFailed"),
        color: "red",
      });
    }
  };

  const handleSave = async (crop: AvatarCrop) => {
    if (!picked) {
      return;
    }

    const rect = cropSourceRect(picked.image.naturalWidth, picked.image.naturalHeight, crop);
    try {
      const blob = await renderAvatarBlob(picked.image, rect);
      uploadMutation.mutate(blob);
    } catch (error) {
      notifications.show({
        title: t("error"),
        message: error instanceof Error ? error.message : t("avatarUploadFailed"),
        color: "red",
      });
    }
  };

  const maxSize = 5 * 1024 ** 2;
  const maxSizeLabel = (maxSize / 1024 / 1024).toFixed(1);
  const isBusy = uploadMutation.isPending || querySessionUser.isRefetching;
  const avatarSrc = querySessionUser.data?.avatarUrl ?? undefined;

  if (picked) {
    return (
      <AvatarCropper
        key={picked.url}
        image={picked.image}
        busy={isBusy}
        onCancel={() => setPicked(null)}
        onSave={(crop) => void handleSave(crop)}
      />
    );
  }

  return (
    <>
      <Stack>
        <Center>
          <Box pos="relative">
            <LoadingOverlay
              visible={isBusy}
              zIndex={5}
              overlayProps={{ blur: 2, radius: "50%" }}
              data-testid="avatar-loading-overlay"
            />

            <Dropzone
              radius={"100%"}
              loading={isBusy}
              disabled={isBusy}
              openRef={openRef}
              maxSize={maxSize}
              accept={IMAGE_MIME_TYPE}
              onDrop={(files) => {
                if (isBusy) {
                  return;
                }
                void handleDrop(files);
              }}
              maxFiles={1}
              multiple={false}
              onReject={(fileRejections) => {
                notifications.hide("change-avatar-upload-error");

                const rejectionMessage =
                  fileRejections[0]?.errors[0]?.message ?? t("fileNotAllowed");

                notifications.show({
                  id: "change-avatar-upload-error",
                  title: t("uploadError"),
                  message: rejectionMessage,
                  color: "red",
                });
              }}
            >
              <Dropzone.Accept>
                <Popover opened>
                  <PopoverTarget>
                    <Avatar variant="gradient" size={32 * 3}>
                      <IconUpload size={"2rem"} />
                    </Avatar>
                  </PopoverTarget>

                  <PopoverDropdown>
                    <Alert title={t("ready")} color="green">
                      {t("releaseToUpload")}
                    </Alert>
                  </PopoverDropdown>
                </Popover>
              </Dropzone.Accept>
              <Dropzone.Reject>
                <Popover opened>
                  <PopoverTarget>
                    <Avatar variant="filled" size={32 * 3} color="red">
                      <IconX size={"2rem"} />
                    </Avatar>
                  </PopoverTarget>

                  <PopoverDropdown>
                    <Alert title={t("oops")} color="red">
                      {t("fileNotAllowed")}
                    </Alert>
                  </PopoverDropdown>
                </Popover>
              </Dropzone.Reject>
              <Dropzone.Idle>
                {avatarSrc ? (
                  <Avatar variant="gradient" size={32 * 3} src={avatarSrc} />
                ) : querySessionUser.data?.email ? (
                  <Avatar
                    variant="gradient"
                    size={32 * 3}
                    name={querySessionUser.data.email}
                    color="initials"
                  />
                ) : (
                  <Avatar variant="default" size={32 * 3}>
                    <IconUserX size={"1rem"} />
                  </Avatar>
                )}
              </Dropzone.Idle>
            </Dropzone>
          </Box>
        </Center>

        <Stack gap={4} ta="center">
          <Text fw={500}>{t("dragImageHere")}</Text>
          <Text size="sm" c="dimmed">
            {t("supportsFormats", { size: maxSizeLabel })}
          </Text>
        </Stack>

        <Group justify="center">
          <Button
            leftSection={<IconUpload size={"1rem"} />}
            disabled={isBusy}
            onClick={() => openRef.current?.()}
          >
            {t("openFilePicker")}
          </Button>
        </Group>
      </Stack>
    </>
  );
}
