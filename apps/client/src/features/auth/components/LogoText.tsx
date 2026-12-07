import { Box, Group, Stack, Title } from "@mantine/core";
import { brandFont } from "@hooks/fonts/local-fonts";
import { RenderMainFavicon } from "@components/layout/sidebar/RenderMainFavicon";

export function LogoText() {
  return (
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
  );
}
