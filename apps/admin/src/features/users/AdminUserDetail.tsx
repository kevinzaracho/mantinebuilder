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
import { useAdminUserDetail } from "@/hooks/useAdminData";

/**
 * Admin user detail page
 */
export function AdminUserDetail() {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { data: user, isLoading } = useAdminUserDetail(userId ?? "");

  if (isLoading) {
    return (
      <Stack align="center" pt="xl">
        <Loader />
      </Stack>
    );
  }

  if (!user) {
    return (
      <Stack>
        <Text c="dimmed">User not found.</Text>
        <Button
          variant="subtle"
          leftSection={<IconArrowLeft size={16} />}
          onClick={() => navigate("/users")}
        >
          Back to Users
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
          onClick={() => navigate("/users")}
        >
          Back
        </Button>
      </Group>

      <Card withBorder p="md" radius="md">
        <Group>
          <Avatar src={user.avatarUrl} radius="xl" size="lg">
            {user.username[0]?.toUpperCase()}
          </Avatar>
          <Stack gap={2}>
            <Title order={3}>{user.username}</Title>
            <Text size="sm" c="dimmed">
              {user.email}
            </Text>
          </Stack>
        </Group>
      </Card>

      <SimpleGrid cols={{ base: 1, sm: 3 }}>
        <Card withBorder p="md" radius="md">
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            Locale
          </Text>
          <Text fw={500}>{user.locale}</Text>
        </Card>
        <Card withBorder p="md" radius="md">
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            Active Sessions
          </Text>
          <Text fw={500}>{user.sessionCount}</Text>
        </Card>
        <Card withBorder p="md" radius="md">
          <Text size="xs" c="dimmed" tt="uppercase" fw={700}>
            Joined
          </Text>
          <Text fw={500}>{new Date(user.createdAt).toLocaleDateString()}</Text>
        </Card>
      </SimpleGrid>

      <Title order={4}>Projects ({user.projects.length})</Title>
      {user.projects.length === 0 ? (
        <Text c="dimmed">No projects.</Text>
      ) : (
        <Table striped>
          <Table.Thead>
            <Table.Tr>
              <Table.Th>Name</Table.Th>
              <Table.Th>Role</Table.Th>
              <Table.Th>Created</Table.Th>
            </Table.Tr>
          </Table.Thead>
          <Table.Tbody>
            {user.projects.map((project) => (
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
                  <Badge size="sm" variant="light">
                    {project.role}
                  </Badge>
                </Table.Td>
                <Table.Td>
                  <Text size="sm">{new Date(project.createdAt).toLocaleDateString()}</Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      )}
    </Stack>
  );
}
