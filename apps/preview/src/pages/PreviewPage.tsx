import { apiBaseUrl } from "@shared/utils";
import { useParams } from "react-router";
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Box,
  Center,
  Loader,
  Text,
  Stack,
  Paper,
  useMantineTheme,
  MantineProvider,
  createTheme,
} from "@mantine/core";
import { IconAlertTriangle } from "@tabler/icons-react";
import { renderPage } from "@renderer/page-renderer";
import { usePageFonts } from "@renderer/fonts/use-page-fonts";
import { useInjectCornerShape } from "@renderer/theme/use-inject-corner-shape";
import type { PageNode } from "@shared/schemas";
import { migrateSavedNodesJson } from "@shared/migrations";

// API base URL from environment
const API_BASE = apiBaseUrl(import.meta.env.VITE_API_URL);

interface PreviewData {
  id: string;
  nodesJson: PageNode[];
  settings: {
    canvas?: {
      backgroundColor?: string;
    };
  } | null;
  themeJson: Record<string, unknown> | null;
  pageName: string;
  createdAt: string;
  expiresAt: string | null;
  isPublic: boolean;
  viewCount: number;
}

async function fetchPreview(previewId: string): Promise<PreviewData> {
  const response = await fetch(`${API_BASE}/preview/get?previewId=${previewId}`, {
    credentials: "include",
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.message || `Failed to fetch preview: ${response.status}`);
  }

  const preview: PreviewData = await response.json();
  return { ...preview, nodesJson: migrateSavedNodesJson(preview.nodesJson) };
}

// Convert theme JSON to Mantine theme - handles partial/invalid themes gracefully
// This mirrors how the client's MantineProvider handles themes
function createMantineTheme(
  themeJson: Record<string, unknown> | null,
  fontFamilyMap: Record<string, string> = {},
) {
  if (!themeJson || typeof themeJson !== "object") {
    return createTheme({});
  }

  // Helper to resolve font ID to CSS font-family
  const resolveFontFamily = (fontId: unknown): string | undefined => {
    if (typeof fontId !== "string" || !fontId) return undefined;
    // If it's in the map, use the resolved CSS value
    if (fontFamilyMap[fontId]) return fontFamilyMap[fontId];
    // Otherwise return as-is (might be a system font or already CSS)
    return fontId;
  };

  try {
    // Resolve font families from IDs to CSS values
    const fontFamily = resolveFontFamily(themeJson.fontFamily);
    const headingsFontFamily = resolveFontFamily(
      (themeJson.headings as { fontFamily?: string } | undefined)?.fontFamily,
    );
    const fontFamilyMonospace = resolveFontFamily(themeJson.fontFamilyMonospace);

    // Build font overrides - only override fonts that need resolving
    const fontOverrides: Record<string, unknown> = {};

    if (fontFamily) {
      fontOverrides.fontFamily = fontFamily;
    }

    if (fontFamilyMonospace) {
      fontOverrides.fontFamilyMonospace = fontFamilyMonospace;
    }

    // For headings, preserve all original properties and only override fontFamily
    if (headingsFontFamily && themeJson.headings) {
      fontOverrides.headings = {
        ...(themeJson.headings as object),
        fontFamily: headingsFontFamily,
      };
    }

    // Pass the entire themeJson to createTheme, overriding only resolved fonts
    // This ensures all properties like headings.fontWeight are preserved
    return createTheme({
      ...(themeJson as Parameters<typeof createTheme>[0]),
      ...fontOverrides,
    });
  } catch (err) {
    console.error("[PreviewPage] Error creating theme from JSON:", err);
    return createTheme({});
  }
}

export function PreviewPage() {
  const { previewId } = useParams<{ previewId: string }>();
  const mantineTheme = useMantineTheme();

  const {
    data: preview,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["preview", previewId],
    queryFn: () => fetchPreview(previewId!),
    enabled: !!previewId,
    staleTime: 1000 * 60 * 10, // 10 minutes - previews are immutable
  });

  // Parse themeJson if it came as a string (shouldn't happen but handle it)
  const themeJson = preview?.themeJson;
  const parsedThemeJson = useMemo(() => {
    if (!themeJson) return null;
    if (typeof themeJson === "string") {
      try {
        return JSON.parse(themeJson);
      } catch {
        console.error("[PreviewPage] Failed to parse themeJson string");
        return null;
      }
    }
    return themeJson;
  }, [themeJson]);

  // Extract theme font IDs for loading
  const themeFontIds = useMemo(() => {
    const ids: string[] = [];
    if (parsedThemeJson) {
      if (typeof parsedThemeJson.fontFamily === "string") {
        ids.push(parsedThemeJson.fontFamily);
      }
      if (typeof parsedThemeJson.headings?.fontFamily === "string") {
        ids.push(parsedThemeJson.headings.fontFamily);
      }
      if (typeof parsedThemeJson.fontFamilyMonospace === "string") {
        ids.push(parsedThemeJson.fontFamilyMonospace);
      }
    }
    return ids;
  }, [parsedThemeJson]);

  // Load fonts from nodes and theme - MUST be called before any early returns
  const { fontFamilyMap, isLoading: fontsLoading } = usePageFonts(
    preview?.nodesJson ?? null,
    themeFontIds,
  );

  const previewTheme = useMemo(
    () => createMantineTheme(parsedThemeJson, fontFamilyMap),
    [parsedThemeJson, fontFamilyMap],
  );

  // Extract and apply cornerShape from theme (custom extension)
  const cornerShape = parsedThemeJson?.cornerShape as string | undefined;
  useInjectCornerShape(cornerShape);

  const backgroundColor = preview?.settings?.canvas?.backgroundColor || "transparent";

  // Early returns AFTER all hooks
  if (isLoading) {
    return (
      <Center h="100vh">
        <Stack align="center" gap="md">
          <Loader size="lg" />
          <Text c="dimmed">Loading preview...</Text>
        </Stack>
      </Center>
    );
  }

  if (error) {
    return (
      <Center h="100vh">
        <Paper p="xl" withBorder>
          <Stack align="center" gap="md">
            <IconAlertTriangle size={48} color={mantineTheme.colors.red[6]} />
            <Text fw={500} size="lg">
              Unable to load preview
            </Text>
            <Text c="dimmed" size="sm">
              {(error as Error).message}
            </Text>
          </Stack>
        </Paper>
      </Center>
    );
  }

  if (!preview) {
    return (
      <Center h="100vh">
        <Paper p="xl" withBorder>
          <Stack align="center" gap="md">
            <IconAlertTriangle size={48} color={mantineTheme.colors.yellow[6]} />
            <Text fw={500} size="lg">
              Preview not found
            </Text>
            <Text c="dimmed" size="sm">
              This preview may have expired or been deleted.
            </Text>
          </Stack>
        </Paper>
      </Center>
    );
  }

  // Show loading while fonts are loading
  if (fontsLoading) {
    return (
      <Center h="100vh">
        <Stack align="center" gap="md">
          <Loader size="lg" />
          <Text c="dimmed">Loading fonts...</Text>
        </Stack>
      </Center>
    );
  }

  return (
    <MantineProvider theme={previewTheme} defaultColorScheme="auto">
      <Box
        style={{
          minHeight: "100vh",
          backgroundColor,
        }}
      >
        {renderPage(preview.nodesJson, { fontFamilyMap })}
      </Box>
    </MantineProvider>
  );
}
