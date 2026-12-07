import {
  Anchor,
  Button,
  Container,
  Group,
  Paper,
  Skeleton,
  Stack,
  Text,
  Typography,
} from "@mantine/core";
import { IconArrowRight, IconExternalLink } from "@tabler/icons-react";
import { useMemo } from "react";
import { Link } from "react-router";
import Markdown from "react-markdown";
import { LogoButton } from "@components/layout/sidebar/LogoButton";
import { useQueryFetchTermsOrPrivacy } from "./hooks/useQueryFetchTermsOrPrivacy";

export function TermsOrPrivacy({
  toLoad = "terms",
  fullPage = false,
}: {
  toLoad?: "terms" | "privacy";
  fullPage?: boolean;
}) {
  const { queryFetchTermsOrPrivacy } = useQueryFetchTermsOrPrivacy({ toLoad });

  const content = useMemo(() => {
    return (
      <>
        {queryFetchTermsOrPrivacy.isPending ? (
          <Stack>
            {Array.from({ length: fullPage ? 32 : 16 }).map((_, i) => (
              <Skeleton key={i} h={"1.5rem"} w={"100%"} />
            ))}
          </Stack>
        ) : null}

        {queryFetchTermsOrPrivacy.data ? (
          <Typography>
            <Markdown>{queryFetchTermsOrPrivacy.data}</Markdown>
          </Typography>
        ) : null}
      </>
    );
  }, [fullPage, queryFetchTermsOrPrivacy.data, queryFetchTermsOrPrivacy.isPending]);

  return (
    <>
      {!fullPage ? (
        <Anchor
          href={toLoad === "terms" ? "/terms" : "/privacy"}
          target="_blank"
          rel="noopener noreferrer"
        >
          <Group gap={"xs"}>
            <Text inherit>Open in full page</Text>

            <IconExternalLink size={"1rem"} />
          </Group>
        </Anchor>
      ) : null}

      {!fullPage ? content : null}

      {fullPage ? (
        <Stack>
          <Paper pos={"sticky"} top={0} radius={0} shadow="lg">
            <Container>
              <Group justify="space-between" py={"sm"}>
                <LogoButton />

                <Button
                  size="xs"
                  variant="subtle"
                  component={Link}
                  to={toLoad === "terms" ? "/privacy" : "/terms"}
                  rightSection={<IconArrowRight size={"1rem"} />}
                >
                  {toLoad === "terms" ? "Privacy" : "Terms"}
                </Button>
              </Group>
            </Container>
          </Paper>

          <Container py={"xl"}>{content}</Container>
        </Stack>
      ) : null}
    </>
  );
}
