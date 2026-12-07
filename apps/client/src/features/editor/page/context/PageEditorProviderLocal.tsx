import { ReactNode } from "react";
import { useParams } from "react-router";
import { PageEditorProviderBase } from "./PageEditorProviderBase";
import { useLocalStorageStrategy } from "./useLocalStorageStrategy";

/**
 * Page Editor Provider for LOCAL projects (guest mode)
 * Uses IndexedDB storage instead of server API
 *
 * This is a thin wrapper around PageEditorProviderBase that provides
 * the local storage strategy.
 */
export function PageEditorProviderLocal({ children }: { children: ReactNode }) {
  const { pageId, projectId } = useParams<{ pageId: string; projectId: string }>();

  const storage = useLocalStorageStrategy(pageId ?? null, projectId ?? null);

  return (
    <PageEditorProviderBase pageId={pageId ?? ""} projectId={projectId ?? ""} storage={storage}>
      {children}
    </PageEditorProviderBase>
  );
}
