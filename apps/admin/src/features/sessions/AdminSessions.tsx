import { Group, Loader, Pagination, Stack, Table, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useAdminSessions } from "@/hooks/useAdminData";

/**
 * Admin active sessions list page
 */
export function AdminSessions() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminSessions(page);

  return (
    <Stack>
      <Title order={2}>Active Sessions</Title>

      {isLoading ? (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      ) : !data || data.items.length === 0 ? (
        <Text c="dimmed" ta="center" pt="xl">
          No active sessions.
        </Text>
      ) : (
        <>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>User</Table.Th>
                <Table.Th>Email</Table.Th>
                <Table.Th>User Agent</Table.Th>
                <Table.Th>Created</Table.Th>
                <Table.Th>Expires</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((session) => (
                <Table.Tr key={session.id}>
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {session.username}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{session.email}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" lineClamp={1} maw={300}>
                      {session.userAgent ?? "—"}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{new Date(session.createdAt).toLocaleDateString()}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{new Date(session.expiresAt).toLocaleDateString()}</Text>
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
