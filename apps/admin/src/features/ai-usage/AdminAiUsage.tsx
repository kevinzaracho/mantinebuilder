import {
  Alert,
  Card,
  Group,
  Loader,
  SegmentedControl,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { AreaChart, BarChart } from "@mantine/charts";
import "@mantine/charts/styles.css";
import { useState, type ReactNode } from "react";
import { useAdminAiUsage } from "@/hooks/useAdminData";
import { dayLabel, formatCount, formatUsd } from "./format";

const WINDOWS = [
  { label: "7 days", value: "7" },
  { label: "30 days", value: "30" },
  { label: "90 days", value: "90" },
];

/**
 * AI usage: requests and tokens per UTC day, the cost estimate and the top users. The cost uses
 * the configured model's list price for every request (AiUsage keeps no model per row).
 */
export function AdminAiUsage() {
  const [windowValue, setWindowValue] = useState("30");
  const { data, isLoading, isError } = useAdminAiUsage(Number(windowValue));

  return (
    <Stack>
      <Group justify="space-between" align="flex-end" wrap="wrap">
        <Stack gap={2}>
          <Title order={2}>AI usage</Title>
          {data && (
            <Text size="sm" c="dimmed">
              Model {data.model}. Prices as of {data.pricing.pricesAsOf}.
            </Text>
          )}
        </Stack>
        <SegmentedControl
          value={windowValue}
          onChange={setWindowValue}
          data={WINDOWS}
          aria-label="Time window"
        />
      </Group>

      {isLoading && (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      )}

      {isError && <Alert color="red">Could not load AI usage.</Alert>}

      {data && (
        <>
          <SimpleGrid cols={{ base: 1, xs: 2, md: 4 }}>
            <StatCard title="Requests" value={formatCount(data.totals.requests)} />
            <StatCard title="Input tokens" value={formatCount(data.totals.inputTokens)} />
            <StatCard title="Output tokens" value={formatCount(data.totals.outputTokens)} />
            <StatCard
              title="Estimated cost"
              value={formatUsd(data.totals.estimatedCostUsd)}
              hint={data.pricing.perMillionTokens ? undefined : "No price for this model"}
            />
          </SimpleGrid>

          <Card withBorder p="md" radius="md">
            <Stack>
              <Title order={4}>Requests per day</Title>
              <BarChart
                h={240}
                data={data.daily.map((row) => ({ ...row, day: dayLabel(row.date) }))}
                dataKey="day"
                series={[{ name: "requests", label: "Requests", color: "blue.6" }]}
                tickLine="none"
                withLegend={false}
              />
            </Stack>
          </Card>

          <Card withBorder p="md" radius="md">
            <Stack>
              <Title order={4}>Tokens per day</Title>
              <AreaChart
                h={240}
                data={data.daily.map((row) => ({ ...row, day: dayLabel(row.date) }))}
                dataKey="day"
                type="stacked"
                series={[
                  { name: "inputTokens", label: "Input", color: "blue.6" },
                  { name: "outputTokens", label: "Output", color: "teal.6" },
                ]}
                curveType="monotone"
                withDots={false}
                tickLine="none"
              />
            </Stack>
          </Card>

          <Card withBorder p="md" radius="md">
            <Stack>
              <Title order={4}>Top users</Title>
              {data.topUsers.length === 0 ? (
                <Text c="dimmed" ta="center" py="md">
                  No AI requests in this window yet.
                </Text>
              ) : (
                <Table striped highlightOnHover>
                  <Table.Thead>
                    <Table.Tr>
                      <Table.Th>User</Table.Th>
                      <Table.Th>Email</Table.Th>
                      <Table.Th ta="right">Requests</Table.Th>
                      <Table.Th ta="right">Input tokens</Table.Th>
                      <Table.Th ta="right">Output tokens</Table.Th>
                      <Table.Th ta="right">Est. cost</Table.Th>
                    </Table.Tr>
                  </Table.Thead>
                  <Table.Tbody>
                    {data.topUsers.map((user) => (
                      <Table.Tr key={user.userId}>
                        <Table.Td>{user.username}</Table.Td>
                        <Table.Td>{user.email}</Table.Td>
                        <Table.Td ta="right">{formatCount(user.requests)}</Table.Td>
                        <Table.Td ta="right">{formatCount(user.inputTokens)}</Table.Td>
                        <Table.Td ta="right">{formatCount(user.outputTokens)}</Table.Td>
                        <Table.Td ta="right">{formatUsd(user.estimatedCostUsd)}</Table.Td>
                      </Table.Tr>
                    ))}
                  </Table.Tbody>
                </Table>
              )}
            </Stack>
          </Card>

          <Text size="xs" c="dimmed">
            Cost is an estimate from list prices. Input tokens include cache reads and writes at the
            base input price, so the figure is a ceiling, not an invoice.
          </Text>
        </>
      )}
    </Stack>
  );
}

function StatCard({ title, value, hint }: { title: string; value: string; hint?: ReactNode }) {
  return (
    <Card withBorder p="md" radius="md">
      <Stack gap={0}>
        <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
          {title}
        </Text>
        <Text size="xl" fw={700}>
          {value}
        </Text>
        {hint && (
          <Text size="xs" c="dimmed">
            {hint}
          </Text>
        )}
      </Stack>
    </Card>
  );
}
