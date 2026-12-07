import { Alert, Card, Loader, SimpleGrid, Stack, Table, Text, Title } from "@mantine/core";
import { useAdminPlans } from "@/hooks/useAdminData";
import { formatCount, formatLimit } from "../ai-usage/format";

const PLAN_LABELS: Record<string, string> = { free: "Free", pro: "Pro" };

/**
 * Plans overview: users per plan, the limits each plan has (from the Worker vars) and the Pro
 * waitlist size. There is no checkout yet, so plans are changed in the database only.
 */
export function AdminPlans() {
  const { data, isLoading, isError } = useAdminPlans();

  return (
    <Stack>
      <Title order={2}>Plans</Title>

      {isLoading && (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      )}

      {isError && <Alert color="red">Could not load plans.</Alert>}

      {data && (
        <>
          <SimpleGrid cols={{ base: 1, xs: 3 }}>
            <Card withBorder p="md" radius="md">
              <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                Users
              </Text>
              <Text size="xl" fw={700}>
                {formatCount(data.totalUsers)}
              </Text>
            </Card>
            {data.plans.map((plan) => (
              <Card key={plan.plan} withBorder p="md" radius="md">
                <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                  {PLAN_LABELS[plan.plan] ?? plan.plan} users
                </Text>
                <Text size="xl" fw={700}>
                  {formatCount(plan.users)}
                </Text>
              </Card>
            ))}
            <Card withBorder p="md" radius="md">
              <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
                Pro waitlist
              </Text>
              <Text size="xl" fw={700}>
                {formatCount(data.waitlistCount)}
              </Text>
            </Card>
          </SimpleGrid>

          <Card withBorder p="md" radius="md">
            <Stack>
              <Title order={4}>Limits per plan</Title>
              <Table striped>
                <Table.Thead>
                  <Table.Tr>
                    <Table.Th>Plan</Table.Th>
                    <Table.Th ta="right">Projects per user</Table.Th>
                    <Table.Th ta="right">Collaborators per project</Table.Th>
                    <Table.Th ta="right">AI requests per day</Table.Th>
                  </Table.Tr>
                </Table.Thead>
                <Table.Tbody>
                  {data.plans.map((plan) => (
                    <Table.Tr key={plan.plan}>
                      <Table.Td>{PLAN_LABELS[plan.plan] ?? plan.plan}</Table.Td>
                      <Table.Td ta="right">{formatLimit(plan.limits.projects)}</Table.Td>
                      <Table.Td ta="right">
                        {formatLimit(plan.limits.collaboratorsPerProject)}
                      </Table.Td>
                      <Table.Td ta="right">{formatCount(plan.limits.aiRequestsPerDay)}</Table.Td>
                    </Table.Tr>
                  ))}
                </Table.Tbody>
              </Table>
              <Text size="xs" c="dimmed">
                Limits come from the Worker variables PLAN_* and AI_DAILY_REQUESTS_*. Plans are
                changed in the database until a payment provider is connected.
              </Text>
            </Stack>
          </Card>
        </>
      )}
    </Stack>
  );
}
