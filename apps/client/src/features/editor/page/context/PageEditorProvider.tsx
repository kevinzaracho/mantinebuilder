import { ReactNode, useCallback } from "react";
import { useParams } from "react-router";
import { PageEditorProviderBase } from "./PageEditorProviderBase";
import { useServerStorageStrategy } from "./useServerStorageStrategy";
import { useRoomSession } from "@features/collab/room-provider";

/**
 * Page Editor Provider for SERVER-BASED projects (authenticated users)
 * Uses REST API to fetch and save page data, and the project room while it is reachable
 * (the page itself is connected by usePageRoom in PageEditor).
 *
 * This is a thin wrapper around PageEditorProviderBase that provides
 * the server storage strategy.
 */
export function PageEditorProvider({ children }: { children: ReactNode }) {
  const { pageId, projectId } = useParams<{ pageId: string; projectId: string }>();

  const storage = useServerStorageStrategy(pageId ?? null, projectId ?? null);
  const session = useRoomSession();
  const onRestSaved = useCallback(() => {
    if (session && pageId) session.markRestSaved(`page:${pageId}`);
  }, [session, pageId]);

  return (
    <PageEditorProviderBase
      pageId={pageId ?? ""}
      projectId={projectId ?? ""}
      storage={storage}
      onRestSaved={onRestSaved}
    >
      {children}
    </PageEditorProviderBase>
  );
}
