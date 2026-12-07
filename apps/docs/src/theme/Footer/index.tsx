import React from "react";
import { Box, Container, Group, Stack, Text, Anchor, Divider } from "@mantine/core";
import { IconExternalLink } from "@tabler/icons-react";
import { useThemeConfig } from "@docusaurus/theme-common";
import Link from "@docusaurus/Link";

export default function Footer(): React.ReactElement | null {
  const { footer } = useThemeConfig();

  if (!footer) return null;

  const { links, copyright } = footer;

  return (
    <Box
      component="footer"
      py="xl"
      mt="xl"
      bg="var(--mantine-color-body)"
      style={{
        borderTop: "1px solid var(--mantine-color-default-border)",
      }}
    >
      <Container size="xl">
        {links && links.length > 0 && (
          <>
            <Group align="flex-start" justify="space-between" wrap="wrap" gap="xl">
              {links.map((column: any, idx: number) => (
                <Stack key={idx} gap="xs">
                  <Text fw={700} size="sm" tt="uppercase" c="dimmed">
                    {column.title}
                  </Text>
                  {column.items?.map((item: any, itemIdx: number) => (
                    <FooterLink key={itemIdx} item={item} />
                  ))}
                </Stack>
              ))}
            </Group>
            <Divider my="lg" />
          </>
        )}

        {copyright && (
          <Text size="sm" c="dimmed" ta="center">
            {copyright}
          </Text>
        )}
      </Container>
    </Box>
  );
}

function FooterLink({ item }: { item: any }) {
  const isExternal = item.href?.startsWith("http");

  if (isExternal) {
    return (
      <Anchor
        href={item.href}
        target="_blank"
        rel="noopener noreferrer"
        size="sm"
        c="dimmed"
        underline="hover"
      >
        <Group gap={4}>
          {item.label}
          <IconExternalLink size={12} />
        </Group>
      </Anchor>
    );
  }

  return (
    <Anchor
      component={Link}
      to={item.to || item.href || "/"}
      size="sm"
      c="dimmed"
      underline="hover"
    >
      {item.label}
    </Anchor>
  );
}
