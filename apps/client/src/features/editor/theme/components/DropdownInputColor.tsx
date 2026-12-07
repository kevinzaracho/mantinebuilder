import {
  ActionIcon,
  Button,
  ColorInput,
  ColorPicker,
  Group,
  SegmentedControl,
  Stack,
} from "@mantine/core";
import { useTranslation } from "react-i18next";
import { IconRestore } from "@tabler/icons-react";
import { useCallback, useState } from "react";
import { focusOnMount } from "@mantinebuilder/shared/utils";

type ColorFormat = "hex" | "hexa" | "rgba" | "rgb" | "hsl" | "hsla";

interface DropdownInputColorProps {
  color: string;
  onChange: (newColor: string) => void;
  defaultColor?: string;
}

export function DropdownInputColor({ color, onChange, defaultColor }: DropdownInputColorProps) {
  const { t } = useTranslation("editor");
  const detectColorFormat = useCallback(function detectColorFormat(
    colorValue: string,
  ): ColorFormat {
    if (colorValue.startsWith("#")) {
      return colorValue.length === 7 ? "hex" : "hexa";
    } else if (colorValue.startsWith("rgb")) {
      return colorValue.includes("a") ? "rgba" : "rgb";
    } else if (colorValue.startsWith("hsl")) {
      return colorValue.includes("a") ? "hsla" : "hsl";
    }
    return "hex";
  }, []);

  const [tempColor, setTempColor] = useState({
    color,
    format: detectColorFormat(color),
  });

  const data: ColorFormat[] = ["hex", "hexa", "hsl", "hsla", "rgba", "rgb"] as const;

  return (
    <Stack>
      <SegmentedControl
        value={tempColor.format}
        onChange={(value) => {
          setTempColor((prev) => ({
            ...prev,
            format: value as ColorFormat,
          }));
        }}
        fullWidth
        size="xs"
        data={[...data].map((format) => format)}
      />

      <ColorInput
        ref={focusOnMount}
        withPicker={false}
        value={tempColor.color}
        onChange={(value) => {
          setTempColor((prev) => ({
            ...prev,
            color: value,
          }));
        }}
        format={tempColor.format as ColorFormat}
      />

      <ColorPicker
        format={tempColor.format as ColorFormat}
        value={tempColor.color}
        onChange={(value) => {
          setTempColor((prev) => ({
            ...prev,
            color: value,
          }));
        }}
      />

      <Group
        display={"grid"}
        wrap="nowrap"
        style={{
          gridTemplateColumns: defaultColor ? "1fr auto" : "1fr",
        }}
      >
        <Button
          fullWidth
          onClick={() => {
            onChange(tempColor.color);
          }}
        >
          {t("apply")}
        </Button>

        {defaultColor ? (
          <ActionIcon
            disabled={tempColor.color === defaultColor}
            variant="default"
            size={"lg"}
            onClick={() => {
              setTempColor({
                color: defaultColor,
                format: detectColorFormat(defaultColor),
              });
            }}
          >
            <IconRestore size={"1.25rem"} />
          </ActionIcon>
        ) : null}
      </Group>
    </Stack>
  );
}
