import { useComputedColorScheme, useMantineTheme } from "@mantine/core";
import { MantineBuilderIcon } from "@mantinebuilder/brand";
import { useDynamicFavicon } from "@mantinebuilder/brand";

export function RenderMainFavicon() {
  const theme = useMantineTheme();
  const scheme = useComputedColorScheme();

  const primaryShade =
    typeof theme.primaryShade === "number" ? theme.primaryShade : theme.primaryShade[scheme];

  const fill = theme.colors[theme.primaryColor][primaryShade];

  useDynamicFavicon(fill);

  return <MantineBuilderIcon color={fill} size="100%" strokeWidth={2} />;
}
