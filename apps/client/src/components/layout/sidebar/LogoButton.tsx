import { Box, Button, Group, Stack, Title, Tooltip } from "@mantine/core";
import { Link } from "react-router";
import { useTranslation } from "react-i18next";
import { brandFont } from "@hooks/fonts/local-fonts";
import { RenderMainFavicon } from "./RenderMainFavicon";

export function LogoButton() {
  const { t } = useTranslation("sidebar");

  return (
    <Tooltip label={t("goToStartPage")} openDelay={500}>
      <Button
        component={Link}
        to={"/"}
        variant="subtle"
        px={"xs"}
        py={"0.25rem"}
        style={{
          boxSizing: "content-box",
        }}
      >
        <Group align="center">
          <Box w={"2rem"} h={"2rem"}>
            <RenderMainFavicon />
          </Box>

          <Stack gap={0}>
            <Title order={3} fz={"1.5rem"} ff={brandFont.fontFamily} fw={"bold"}>
              Mantine Builder
            </Title>
          </Stack>
        </Group>
      </Button>
    </Tooltip>
  );
}
