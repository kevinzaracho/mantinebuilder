/**
 * Page History Panel Component
 *
 * Displays the history of changes for a page, allowing users to
 * preview and restore previous versions.
 *
 * Uses the generic GenericHistoryPanel component.
 */

import {
  GenericHistoryPanel,
  GenericHistoryDrawer,
  type HistoryPanelConfig,
} from "@components/common/GenericHistoryPanel";
import { useQueryPageHistory, useMutationRestorePageHistory } from "../api/historyApi";
import type { PageHistoryEntry } from "@shared/schemas";

interface RestorePageHistoryParams {
  pageId: string;
  historyId: string;
}

interface HistoryPanelProps {
  pageId: string;
  projectId?: string;
  onRestored?: () => void;
}

function usePageHistoryConfig(
  pageId: string,
): HistoryPanelConfig<PageHistoryEntry, RestorePageHistoryParams> {
  return {
    entityId: pageId,
    entityIdField: "pageId",
    useQuery: useQueryPageHistory,
    useRestoreMutation: useMutationRestorePageHistory,
    createRestoreParams: (entityId, historyId) => ({
      pageId: entityId,
      historyId,
    }),
  };
}

/**
 * Main History Panel component with drawer
 */
export function HistoryPanel({ pageId, onRestored }: HistoryPanelProps) {
  const config = usePageHistoryConfig(pageId);
  return <GenericHistoryPanel config={config} onRestored={onRestored} />;
}

/**
 * Separate drawer component that can be controlled externally
 */
interface HistoryDrawerProps {
  opened: boolean;
  onClose: () => void;
  pageId: string;
  onRestored?: () => void;
}

export function HistoryDrawer({ opened, onClose, pageId, onRestored }: HistoryDrawerProps) {
  const config = usePageHistoryConfig(pageId);
  return (
    <GenericHistoryDrawer
      opened={opened}
      onClose={onClose}
      config={config}
      onRestored={onRestored}
    />
  );
}
