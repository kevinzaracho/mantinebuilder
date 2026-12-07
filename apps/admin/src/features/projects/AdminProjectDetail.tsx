import {
  Avatar,
  Badge,
  Button,
  Card,
  Group,
  Loader,
  SimpleGrid,
  Stack,
  Table,
  Text,
  Title,
} from "@mantine/core";
import { IconArrowLeft } from "@tabler/icons-react";
import { useNavigate, useParams } from "react-router";
import { useAdminProjectDetail } from "@/hooks/useAdminData";

/**
 * Admin project detail page
 */
export function AdminProjectDetail() {
  const { projectId } = useParams<{ projectId: string }>();
  const navigate = useNavigate();
  const { data: project, isLoading } = useAdminProjectDetail(projectId ?? "");

  if (isLoading) {
    return (
      <Stack align="center" pt="xl">
        <Loader />
      </Stack>
    );
  }

  if (!project) {
    return (
      <Stack>
        <Text c="dimmed">Project not found.</Text>
        <Button
          variant="subtle"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => navigate("/projects")}
        >
          Back to Projects
        </Button>
      </Stack>
    );
  }

  return (
    <Stack>
      <Group>
        <Button
          variant="subtle"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => navigate("/projects")}
        >
          Back
        </Button>
      </Group>

      <Card withBorder p="md" radius="md">
        <Stack gap={2}>
          <Title order={3}>{project.name}</Title>
          <Text size="sm" c="dimmed">
            Created {new Date(project.createdAt).toLocaleDateString()}
          </Text>
        </Stack>
      </Card>

      <Title order={4}>Members ({project.members.length})</Title>
      {project.members.length === 0 ? (
        <Text c="dimmed">No members.</Text>
      ) : (
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>User</Table.Th>
              <Table.Th>Email</Table.Th>
              <Table.Th>Role</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {project.members.map((member) => (
              <Table.Tr key={member.email}>
                <Table.Td>
                  <Group gap="sm">
                    <Avatar src={member.avatarUrl} radius="xl" size="sm">
                      {member.username[0]?.toUpperCase()}
                    </Avatar>
                    <Text size="sm" fw={500}>
                      {member.username}
                    </Text>
                  </Group>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{member.email}</Text>
                </Table.Td>
                <Table.Td>
                  <Badge size="sm" variant="light">
                    {member.role}
                  </Badge>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}

      <SimpleGrid cols={{ base: 1, sm: 2 }}>
        <Card withBorder p="md" radius="md">
          <Title order={4} mb="sm">
            Themes ({project.themes.length})
          </Title>
          {project.themes.length === 0 ? (
            <Text c="dimmed" size="sm">
              No themes.
            </Text>
          ) : (
            <Stack gap="xs">
              {project.themes.map((theme) => (
                <Group key={theme.id} justify="space-between">
                  <Text size="sm">{theme.name}</Text>
                  <Text size="xs" c="dimmed">
                    {new Date(theme.updatedAt).toLocaleDateString()}
                  </Text>
                </Group>
              ))}
            </Stack>
          )}
        </Card>

        <Card withBorder p="md" radius="md">
          <Title order={4} mb="sm">
            Pages ({project.pages.length})
          </Title>
          {project.pages.length === 0 ? (
            <Text c="dimmed" size="sm">
              No pages.
            </Text>
          ) : (
            <Stack gap="xs">
              {project.pages.map((page) => (
                <Group key={page.id} justify="space-between">
                  <Text size="sm">{page.name}</Text>
                  <Text size="xs" c="dimmed">
                    {new Date(page.updatedAt).toLocaleDateString()}
                  </Text>
                </Group>
              ))}
            </Stack>
          )}
        </Card>
      </SimpleGrid>
    </Stack>
  );
}
