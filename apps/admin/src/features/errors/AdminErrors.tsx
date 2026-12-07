import { Badge, Group, Loader, Pagination, Select, Stack, Table, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useAdminErrors } from "@/hooks/useAdminData";

const LEVEL_COLORS: Record<string, string> = {
  error: "red",
  warn: "yellow",
  info: "blue",
  debug: "gray",
};

/**
 * Admin error logs page with source/level filters
 */
export function AdminErrors() {
  const [page, setPage] = useState(1);
  const [source, setSource] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);

  const { data, isLoading } = useAdminErrors(page, {
    source: source ?? undefined,
    level: level ?? undefined,
  });

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Error Logs</Title>
        <Group>
          <Select
            placeholder="Source"
            data={["client", "auth", "server", "admin"]}
            value={source}
            onChange={(val) => {
              setSource(val);
              setPage(1);
            }}
            clearable
            w={140}
          />
          <Select
            placeholder="Level"
            data={["error", "warn", "info", "debug"]}
            value={level}
            onChange={(val) => {
              setLevel(val);
              setPage(1);
            }}
            clearable
            w={140}
          />
        </Group>
      </Group>

      {isLoading ? (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      ) : !data || data.items.length === 0 ? (
        <Text c="dimmed" ta="center" pt="xl">
          No error logs found.
        </Text>
      ) : (
        <>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Level</Table.Th>
                <Table.Th>Source</Table.Th>
                <Table.Th>Message</Table.Th>
                <Table.Th>URL</Table.Th>
                <Table.Th>Date</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((log) => (
                <Table.Tr key={log.id}>
                  <Table.Td>
                    <Badge size="sm" color={LEVEL_COLORS[log.level] ?? "gray"} variant="light">
                      {log.level}
                    </Badge>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{log.source}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" lineClamp={2} maw={400}>
                      {log.message}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" lineClamp={1} maw={200}>
                      {log.url ?? "—"}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{new Date(log.createdAt).toLocaleString()}</Text>
                  </Table.Td>
                </Table.Tr>
              ))}
            </Table.Tbody>
          </Table>

          {data.totalPages > 1 && (
            <Group justify="center">
              <Pagination total={data.totalPages} value={page} onChange={setPage} />
            </Group>
          )}
        </>
      )}
    </Stack>
  );
}
