import { Card, Group, Loader, SimpleGrid, Stack, Text, Title } from "@mantine/core";
import { AreaChart } from "@mantine/charts";
import "@mantine/charts/styles.css";
import {
  IconUsers,
  IconFolders,
  IconPalette,
  IconFile,
  IconDeviceDesktop,
} from "@tabler/icons-react";
import { useAdminDashboard } from "@/hooks/useAdminData";
import type { ReactNode } from "react";

interface StatCardProps {
  title: string;
  value: number;
  icon: ReactNode;
  color: string;
}

function StatCard({ title, value, icon, color }: StatCardProps) {
  return (
    <Card withBorder p="md" radius="md">
      <Group justify="space-between">
        <Stack gap={0}>
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            {title}
          </Text>
          <Text size="xl" fw={700}>
            {value.toLocaleString()}
          </Text>
        </Stack>
        <Text c={color}>{icon}</Text>
      </Group>
    </Card>
  );
}

/**
 * Admin dashboard with platform stats and signup chart
 */
export function AdminDashboard() {
  const { data, isLoading } = useAdminDashboard();

  if (isLoading) {
    return (
      <Stack align="center" pt="xl">
        <Loader />
      </Stack>
    );
  }

  if (!data) {
    return (
      <Text c="dimmed" ta="center" pt="xl">
        Could not load dashboard data.
      </Text>
    );
  }

  return (
    <Stack>
      <Title order={2}>Dashboard</Title>

      <SimpleGrid cols={{ base: 1, xs: 2, md: 3, lg: 5 }}>
        <StatCard
          title="Users"
          value={data.totalUsers}
          icon={<IconUsers size={28} />}
          color="blue"
        />
        <StatCard
          title="Projects"
          value={data.totalProjects}
          icon={<IconFolders size={28} />}
          color="green"
        />
        <StatCard
          title="Themes"
          value={data.totalThemes}
          icon={<IconPalette size={28} />}
          color="violet"
        />
        <StatCard
          title="Pages"
          value={data.totalPages}
          icon={<IconFile size={28} />}
          color="orange"
        />
        <StatCard
          title="Active Sessions"
          value={data.activeSessionsCount}
          icon={<IconDeviceDesktop size={28} />}
          color="teal"
        />
      </SimpleGrid>

      <Card withBorder p="md" radius="md">
        <Stack>
          <Title order={4}>New Signups (Last 30 Days)</Title>
          {data.recentSignups.length > 0 ? (
            <AreaChart
              h={300}
              data={data.recentSignups}
              dataKey="date"
              series={[{ name: "count", color: "blue.6" }]}
              curveType="monotone"
              withDots={false}
              fillOpacity={0.2}
            />
          ) : (
            <Text c="dimmed" ta="center" py="xl">
              No signup data available.
            </Text>
          )}
        </Stack>
      </Card>
    </Stack>
  );
}
