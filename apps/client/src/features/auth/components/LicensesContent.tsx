import {
  ActionIcon,
  Badge,
  Box,
  Group,
  Loader,
  Paper,
  Skeleton,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
} from "@mantine/core";
import { IconBrandGithub, IconLicense, IconPackage, IconSearch } from "@tabler/icons-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import fuzzysort from "fuzzysort";
import { useMemo, useRef, useState } from "react";
import type { PackageLicense } from "@shared/types";
import { useQueryFetchLicenses } from "../hooks/useQueryFetchLicenses";
import classes from "./LicensesContent.module.css";

// License type colors
const LICENSE_COLORS: Record<string, string> = {
  MIT: "blue",
  "Apache-2.0": "orange",
  ISC: "cyan",
  "BSD-3-Clause": "grape",
  "BSD-2-Clause": "grape",
  "LGPL-3.0-or-later": "yellow",
  "AGPL-3.0-or-later": "red",
  "GPL-3.0": "red",
  Unlicense: "gray",
  "CC0-1.0": "gray",
  "OFL-1.1": "pink",
  UNKNOWN: "dark",
};

function getLicenseColor(license: string): string {
  if (LICENSE_COLORS[license]) {
    return LICENSE_COLORS[license];
  }
  for (const [key, color] of Object.entries(LICENSE_COLORS)) {
    if (license.includes(key)) {
      return color;
    }
  }
  return "gray";
}

const ROW_HEIGHT = 56;

function PackageRow({ pkg }: { pkg: PackageLicense }) {
  const licenseDisplay = Array.isArray(pkg.license) ? pkg.license.join(", ") : pkg.license;

  return (
    <Paper className={classes.packageCard} withBorder p="sm" radius="md">
      <Group justify="space-between" wrap="nowrap" gap="xs">
        <Group gap="xs" wrap="nowrap" style={{ minWidth: 0, flex: 1, overflow: "hidden" }}>
          <ThemeIcon variant="light" size="sm" color="gray" style={{ flexShrink: 0 }}>
            <IconPackage size={14} />
          </ThemeIcon>
          <Text size="sm" fw={500} truncate>
            {pkg.name}
          </Text>
          <Text size="xs" c="dimmed" style={{ flexShrink: 0 }}>
            v{pkg.version}
          </Text>
        </Group>

        <Group gap="xs" wrap="nowrap" style={{ flexShrink: 0 }}>
          <Badge size="sm" variant="light" color={getLicenseColor(licenseDisplay)}>
            {licenseDisplay}
          </Badge>

          {pkg.repository && (
            <Tooltip label="View repository">
              <ActionIcon
                component="a"
                href={pkg.repository}
                target="_blank"
                rel="noopener noreferrer"
                size="md"
                variant="subtle"
              >
                <IconBrandGithub size="1rem" />
              </ActionIcon>
            </Tooltip>
          )}
        </Group>
      </Group>
    </Paper>
  );
}

function LicenseSummary({ summary, total }: { summary: Record<string, number>; total: number }) {
  const sortedLicenses = Object.entries(summary).sort(([, a], [, b]) => b - a);

  return (
    <Paper withBorder p="md" radius="md" className={classes.summaryCard}>
      <Group gap="xs" mb="sm">
        <ThemeIcon variant="light" color="blue">
          <IconLicense size={18} />
        </ThemeIcon>
        <Text fw={600}>License Summary</Text>
        <Badge variant="filled" size="sm">
          {total} packages
        </Badge>
      </Group>

      <Group gap="xs">
        {sortedLicenses.slice(0, 8).map(([license, count]) => (
          <Tooltip key={license} label={`${count} packages`}>
            <Badge
              variant="light"
              color={getLicenseColor(license)}
              size="sm"
              className={classes.summaryBadge}
            >
              {license}: {count}
            </Badge>
          </Tooltip>
        ))}
        {sortedLicenses.length > 8 && (
          <Text size="xs" c="dimmed">
            +{sortedLicenses.length - 8} more
          </Text>
        )}
      </Group>
    </Paper>
  );
}

function VirtualizedPackageList({ packages }: { packages: PackageLicense[] }) {
  const parentRef = useRef<HTMLDivElement>(null);

  const virtualizer = useVirtualizer({
    count: packages.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => ROW_HEIGHT,
    overscan: 5,
  });

  if (packages.length === 0) {
    return (
      <Paper withBorder p="lg" ta="center">
        <Text c="dimmed">No packages found</Text>
      </Paper>
    );
  }

  return (
    <Box
      ref={parentRef}
      h={400}
      style={{
        overflow: "auto",
        overflowX: "hidden",
      }}
    >
      <Box pos="relative" h={virtualizer.getTotalSize()}>
        {virtualizer.getVirtualItems().map((virtualRow) => {
          const pkg = packages[virtualRow.index];
          if (!pkg) return null;

          return (
            <Box
              key={`${pkg.name}@${pkg.version}`}
              pos="absolute"
              top={0}
              left={0}
              w="100%"
              style={{
                transform: `translateY(${virtualRow.start}px)`,
              }}
            >
              <Box pr="xs" pb={4}>
                <PackageRow pkg={pkg} />
              </Box>
            </Box>
          );
        })}
      </Box>
    </Box>
  );
}

export function LicensesContent() {
  const { queryFetchLicenses } = useQueryFetchLicenses();
  const [search, setSearch] = useState("");

  const packages = queryFetchLicenses.data?.packages;

  const filteredPackages = useMemo(() => {
    const pkgList = packages ?? [];
    if (!search.trim()) return pkgList;

    // Use fuzzysort for fuzzy search across name and license
    return fuzzysort
      .go(search, pkgList, {
        keys: ["name", (obj) => obj.license.toString()],
        threshold: 0.3,
        limit: 0,
      })
      .map((result) => result.obj);
  }, [packages, search]);

  if (queryFetchLicenses.isPending) {
    return (
      <Stack gap="md">
        <Skeleton h={80} radius="md" />
        <Skeleton h={40} radius="md" />
        <Stack gap="xs">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} h={ROW_HEIGHT} radius="md" />
          ))}
        </Stack>
      </Stack>
    );
  }

  if (queryFetchLicenses.isError) {
    return (
      <Paper withBorder p="xl" ta="center">
        <Text c="red">Failed to load licenses</Text>
      </Paper>
    );
  }

  const data = queryFetchLicenses.data;

  return (
    <Stack gap="md">
      <Text size="sm" c="dimmed">
        This application is built with the following open source packages. We are grateful to all
        the maintainers and contributors.
      </Text>

      {data && <LicenseSummary summary={data.summary} total={data.totalPackages} />}

      <TextInput
        placeholder="Search packages or licenses..."
        leftSection={<IconSearch size={16} />}
        rightSection={queryFetchLicenses.isFetching ? <Loader size="xs" /> : null}
        value={search}
        onChange={(e) => setSearch(e.currentTarget.value)}
      />

      <VirtualizedPackageList packages={filteredPackages} />

      {data && (
        <Text size="xs" c="dimmed" ta="center">
          Generated on {new Date(data.generatedAt).toLocaleDateString()}
        </Text>
      )}
    </Stack>
  );
}
