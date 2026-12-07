import React from "react";
import MDXComponentsOriginal from "@theme-original/MDXComponents";
import {
  Badge,
  Button,
  Card,
  Code,
  Group,
  Stack,
  Text,
  Title,
  Alert,
  Paper,
  Kbd,
  Divider,
  ThemeIcon,
  Tabs,
  Accordion,
  Anchor,
} from "@mantine/core";
import { IconInfoCircle, IconAlertTriangle, IconCircleCheck, IconFlame } from "@tabler/icons-react";

/**
 * Extends default MDX components with Mantine components.
 * These can be used directly in .mdx files without imports.
 *
 * Example in MDX:
 *   <Badge color="blue">New</Badge>
 *   <Alert title="Important" icon={<IconInfoCircle />}>Content</Alert>
 */
const MDXComponents = {
  ...MDXComponentsOriginal,
  // Mantine components available in MDX
  Badge,
  Button,
  Card,
  Code,
  Group,
  Stack,
  Text,
  Title,
  Alert,
  Paper,
  Kbd,
  Divider,
  ThemeIcon,
  Tabs,
  Accordion,
  Anchor,
  // Tabler icons
  IconInfoCircle,
  IconAlertTriangle,
  IconCircleCheck,
  IconFlame,
};

export default MDXComponents;
