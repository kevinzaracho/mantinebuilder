import { AppShell, Burger, Group, NavLink, ScrollArea, Text, Title } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconDashboard,
  IconUsers,
  IconFolders,
  IconDeviceDesktop,
  IconBug,
  IconStar,
  IconSettings,
  IconLogout,
  IconShieldCheck,
  IconSparkles,
  IconCreditCard,
  IconMailForward,
} from "@tabler/icons-react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Outlet, useLocation, useNavigate } from "react-router";
import { apiPost } from "@lib/api/api-client";
import { useAdminSession } from "@/hooks/useAdminSession";
import { ColorSchemeMenu } from "@mantinebuilder/shared/components";

const navItems = [
  { label: "Dashboard", icon: IconDashboard, path: "/" },
  { label: "Users", icon: IconUsers, path: "/users" },
  { label: "Projects", icon: IconFolders, path: "/projects" },
  { label: "Sessions", icon: IconDeviceDesktop, path: "/sessions" },
  { label: "Errors", icon: IconBug, path: "/errors" },
  { label: "Reviews", icon: IconStar, path: "/reviews" },
  { label: "AI usage", icon: IconSparkles, path: "/ai-usage" },
  { label: "Plans", icon: IconCreditCard, path: "/plans" },
  { label: "Waitlist", icon: IconMailForward, path: "/waitlist" },
  { label: "Settings", icon: IconSettings, path: "/settings" },
] as const;

/**
 * Main admin shell with sidebar navigation and header
 */
export function AdminShell() {
  const [opened, { toggle }] = useDisclosure();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { data: session } = useAdminSession();

  const logoutMutation = useMutation({
    mutationKey: ["admin", "logout"],
    mutationFn: () => apiPost("/admin/auth/logout", {}),
    onSuccess: () => {
      queryClient.clear();
      void navigate("/login");
    },
  });

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{
        width: 260,
        breakpoint: "sm",
        collapsed: { mobile: !opened },
      }}
      padding="md"
    >
      <AppShell.Header>
        <Group h="100%" px="md" justify="space-between">
          <Group>
            <Burger opened={opened} onClick={toggle} hiddenFrom="sm" size="sm" />
            <Group gap="xs">
              <IconShieldCheck size={28} color="var(--mantine-color-blue-6)" />
              <Title order={4}>Mantine Builder Admin</Title>
            </Group>
          </Group>
          <Group gap="sm">
            {session && (
              <Text size="sm" c="dimmed">
                {session.username}
              </Text>
            )}
            <ColorSchemeMenu />
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        <AppShell.Section grow component={ScrollArea}>
          {navItems.map((item) => (
            <NavLink
              key={item.path}
              label={item.label}
              leftSection={<item.icon size={18} />}
              active={
                item.path === "/"
                  ? location.pathname === "/"
                  : location.pathname.startsWith(item.path)
              }
              onClick={() => {
                void navigate(item.path);
                toggle();
              }}
            />
          ))}
        </AppShell.Section>

        <AppShell.Section>
          <NavLink
            label="Logout"
            leftSection={<IconLogout size={18} />}
            onClick={() => logoutMutation.mutate()}
            c="red"
          />
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Outlet />
      </AppShell.Main>
    </AppShell>
  );
}
