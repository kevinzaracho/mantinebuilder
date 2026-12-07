import { Box, Stack, Text, Title, useComputedColorScheme, useMantineTheme } from "@mantine/core";
import { useTranslation } from "react-i18next";
import packageInfo from "../../../../package.json";
import { brandFont } from "@hooks/fonts/local-fonts";
import { RenderMainFavicon } from "./RenderMainFavicon";

export function AboutModalContent() {
  const { t } = useTranslation("sidebar");
  const theme = useMantineTheme();

  const scheme = useComputedColorScheme();

  const color = (() => {
    const primaryShade =
      typeof theme.primaryShade === "number" ? theme.primaryShade : theme.primaryShade[scheme];

    const colorValue = theme.colors[theme.primaryColor][primaryShade];

    return colorValue;
  })();

  return (
    <>
      <Box pos={"relative"} py={"xl"}>
        <Box
          pos={"absolute"}
          top={0}
          left={0}
          w={"100%"}
          h={"100%"}
          opacity={0.25 / 2}
          style={{
            backgroundColor: color,
          }}
        ></Box>

        <Stack
          align="center"
          p={"md"}
          style={{ willChange: "transform", backdropFilter: "blur(1rem)" }}
        >
          <Box w={"5rem"} h={"5rem"}>
            <RenderMainFavicon />
          </Box>

          <Stack align="center" gap={"sm"}>
            <Title ff={brandFont.fontFamily}>{t("mantinebuilder")}</Title>

            {/* <Badge variant="light" size="xs">
              Demo
            </Badge> */}
          </Stack>

          <Box
            display={"grid"}
            style={{
              gridTemplateColumns: "1fr 1fr",
              gap: "1rem",
            }}
          >
            <Stack w={"100%"} align="end" gap={"0.5rem"}>
              <Text size="xs">{t("mantinebuilder")}</Text>

              <Text size="xs">{t("mantine")}</Text>

              <Text size="xs">{t("tablerIcons")}</Text>
            </Stack>

            <Stack w={"100%"} align="start" gap={"0.5rem"}>
              <Text size="xs" c={"dimmed"}>
                {packageInfo.version}
              </Text>

              <Text size="xs" c={"dimmed"}>
                {packageInfo.dependencies["@mantine/core"].replace("^", "")}
              </Text>

              <Text size="xs" c={"dimmed"}>
                {packageInfo.dependencies["@tabler/icons-react"].replace("^", "")}
              </Text>
            </Stack>
          </Box>
        </Stack>
      </Box>
    </>
  );
}
