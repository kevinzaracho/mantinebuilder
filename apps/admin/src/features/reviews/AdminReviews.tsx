import { Group, Loader, Pagination, Rating, Stack, Table, Text, Title } from "@mantine/core";
import { useState } from "react";
import { useAdminReviews } from "@/hooks/useAdminData";

/**
 * Admin reviews list page
 */
export function AdminReviews() {
  const [page, setPage] = useState(1);
  const { data, isLoading } = useAdminReviews(page);

  return (
    <Stack>
      <Title order={2}>Reviews</Title>

      {isLoading ? (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      ) : !data || data.items.length === 0 ? (
        <Text c="dimmed" ta="center" pt="xl">
          No reviews found.
        </Text>
      ) : (
        <>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Rating</Table.Th>
                <Table.Th>Comment</Table.Th>
                <Table.Th>User Agent</Table.Th>
                <Table.Th>Date</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((review) => (
                <Table.Tr key={review.id}>
                  <Table.Td>
                    <Rating value={Number(review.rating)} readOnly size="sm" />
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" lineClamp={2} maw={400}>
                      {review.comment ?? "—"}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm" lineClamp={1} maw={200}>
                      {review.userAgent ?? "—"}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{new Date(review.createdAt).toLocaleString()}</Text>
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
