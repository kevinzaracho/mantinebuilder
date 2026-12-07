import { Group, Loader, Pagination, Stack, Table, Text, TextInput, Title } from "@mantine/core";
import { useDebouncedValue } from "@mantine/hooks";
import { IconSearch } from "@tabler/icons-react";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useAdminProjects } from "@/hooks/useAdminData";

/**
 * Admin projects list page with search and pagination
 */
export function AdminProjects() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [debouncedSearch] = useDebouncedValue(search, 300);
  const { data, isLoading } = useAdminProjects(page, debouncedSearch);

  return (
    <Stack>
      <Group justify="space-between">
        <Title order={2}>Projects</Title>
        <TextInput
          placeholder="Search projects..."
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => {
            setSearch(e.currentTarget.value);
            setPage(1);
          }}
          w={300}
        />
      </Group>

      {isLoading ? (
        <Stack align="center" pt="xl">
          <Loader />
        </Stack>
      ) : !data || data.items.length === 0 ? (
        <Text c="dimmed" ta="center" pt="xl">
          No projects found.
        </Text>
      ) : (
        <>
          <Table striped highlightOnHover>
            <Table.Thead>
              <Table.Tr>
                <Table.Th>Name</Table.Th>
                <Table.Th>Owner</Table.Th>
                <Table.Th>Members</Table.Th>
                <Table.Th>Themes</Table.Th>
                <Table.Th>Pages</Table.Th>
                <Table.Th>Created</Table.Th>
              </Table.Tr>
            </Table.Thead>
            <Table.Tbody>
              {data.items.map((project) => (
                <Table.Tr
                  key={project.id}
                  style={{ cursor: "pointer" }}
                  onClick={() => navigate(`/projects/${project.id}`)}
                >
                  <Table.Td>
                    <Text size="sm" fw={500}>
                      {project.name}
                    </Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{project.ownerUsername}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{project.memberCount}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{project.themeCount}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{project.pageCount}</Text>
                  </Table.Td>
                  <Table.Td>
                    <Text size="sm">{new Date(project.createdAt).toLocaleDateString()}</Text>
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
