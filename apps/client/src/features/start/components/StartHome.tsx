/**
 * The start page's main column: the hero prompt, the one guest notice, pending invitations, the
 * user's projects and the templates. It is about the person's work, not about Mantine Builder's parts.
 */

import { Container, Stack } from "@mantine/core";
import { StartInvitations } from "@features/sharing/components/StartInvitations";
import { StartComposer } from "./StartComposer";
import { GuestNotice } from "./GuestNotice";
import { ProjectsSection } from "./ProjectsSection";
import { TemplateSection } from "./TemplateSection";

export function StartHome() {
  return (
    <Container size="lg" py="lg" px="md">
      <Stack gap="xl">
        <StartComposer />
        <GuestNotice />
        <StartInvitations />
        <ProjectsSection />
        <TemplateSection />
      </Stack>
    </Container>
  );
}
