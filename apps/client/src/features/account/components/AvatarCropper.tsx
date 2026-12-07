import { Box, Button, Group, Slider, Stack, Text } from "@mantine/core";
import { IconCheck } from "@tabler/icons-react";
import { useRef, useState, type PointerEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  clampAvatarCrop,
  cropSourceRect,
  DEFAULT_AVATAR_CROP,
  MAX_AVATAR_ZOOM,
  type AvatarCrop,
} from "../lib/avatar-crop";

const VIEWPORT_PX = 240;

interface AvatarCropperProps {
  image: HTMLImageElement;
  busy: boolean;
  onCancel: () => void;
  onSave: (crop: AvatarCrop) => void;
}

/**
 * Square crop preview. The preview uses the same geometry as the saved 256 x 256 image, so
 * what the user sees inside the circle is what gets uploaded.
 */
export function AvatarCropper({ image, busy, onCancel, onSave }: AvatarCropperProps) {
  const { t } = useTranslation("account");
  const [crop, setCrop] = useState<AvatarCrop>(DEFAULT_AVATAR_CROP);
  const dragRef = useRef<{ x: number; y: number; crop: AvatarCrop } | null>(null);

  const rect = cropSourceRect(image.naturalWidth, image.naturalHeight, crop);
  const scale = VIEWPORT_PX / rect.size;
  const slackX = image.naturalWidth - rect.size;
  const slackY = image.naturalHeight - rect.size;

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, crop };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const origin = dragRef.current;
    if (!origin) {
      return;
    }
    // Dragging the image moves the crop square the other way, in source pixels.
    const deltaX = (event.clientX - origin.x) / scale;
    const deltaY = (event.clientY - origin.y) / scale;
    setCrop(
      clampAvatarCrop({
        zoom: origin.crop.zoom,
        offsetX: slackX > 0 ? origin.crop.offsetX - deltaX / (slackX / 2) : 0,
        offsetY: slackY > 0 ? origin.crop.offsetY - deltaY / (slackY / 2) : 0,
      }),
    );
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  return (
    <Stack gap="md" align="center">
      <Box
        data-testid="avatar-crop-viewport"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        style={{
          width: VIEWPORT_PX,
          height: VIEWPORT_PX,
          borderRadius: "50%",
          overflow: "hidden",
          position: "relative",
          cursor: "grab",
          touchAction: "none",
          userSelect: "none",
          background: "var(--mantine-color-default)",
        }}
      >
        <img
          src={image.src}
          alt=""
          draggable={false}
          style={{
            position: "absolute",
            width: image.naturalWidth * scale,
            height: image.naturalHeight * scale,
            left: -rect.x * scale,
            top: -rect.y * scale,
            maxWidth: "none",
            pointerEvents: "none",
          }}
        />
      </Box>

      <Text size="sm" c="dimmed" ta="center">
        {t("avatarCropHint")}
      </Text>

      <Stack gap={4} w="100%" maw={VIEWPORT_PX}>
        <Text size="sm" fw={500}>
          {t("avatarZoom")}
        </Text>
        <Slider
          min={1}
          max={MAX_AVATAR_ZOOM}
          step={0.05}
          value={crop.zoom}
          label={(value) => `${value.toFixed(2)}×`}
          aria-label={t("avatarZoom")}
          onChange={(zoom) => setCrop((current) => clampAvatarCrop({ ...current, zoom }))}
        />
      </Stack>

      <Group justify="center">
        <Button variant="default" onClick={onCancel} disabled={busy}>
          {t("cancelCrop")}
        </Button>
        <Button leftSection={<IconCheck size={16} />} loading={busy} onClick={() => onSave(crop)}>
          {t("saveAvatar")}
        </Button>
      </Group>
    </Stack>
  );
}
