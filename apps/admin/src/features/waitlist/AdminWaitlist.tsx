import { Group, Loader, Pagination, Stack, Table, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useAdminWaitlist } from "@/hooks/useAdminData";

/** Pro waitlist: everyone who asked to be told when Pro opens, newest first. */
export function AdminWaitlist() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminWaitlist(page);

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Pro waitlist</Title>
        {data && (
          <Text size="sm" c="dimmed">
            {data.total.toLocaleString("en-US")} emails
          </Text>
        )}
      </Group>

      {isLoading ? (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      ) : !data || data.items.length === 0 ? (
        <Text c="dimmed" ta="center" pt="xl">
          Nobody has joined the Pro waitlist yet.
        </Text>
      ) : (
        <>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Email</Table.Th>
                <Table.Th>Source</Table.Th>
                <Table.Th>Account</Table.Th>
                <Table.Th>Joined</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((item) => (
                <Table.Tr key={item.id}>
                  <Table.Td>{item.email}</Table.Td>
                  <Table.Td>{item.source}</Table.Td>
                  <Table.Td>{item.username ?? "—"}</Table.Td>
                  <Table.Td>{new Date(item.createdAt).toLocaleString()}</Table.Td>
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
