/**
 * Connects the open page to the room. While the room is reachable, the page store takes its
 * document from the room. If the room stays unreachable before the page ever loaded (the
 * fallback), the page loads through REST instead, and the editor keeps the REST flow for that
 * page (the room's version would overwrite the edits made meanwhile).
 */

import { useEffect, useLayoutEffect, useRef } from "react";
import { useNavigate } from "react-router";
import { useTranslation } from "react-i18next";
import { notifications } from "@mantine/notifications";
import type { PageDoc, PageOp } from "@mantinebuilder/collab";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { useCollabStore } from "./collab-store";
import { DocBinding } from "./doc-binding";
import { createPageAdapter } from "./page-room";
import { useRoomSession } from "./room-provider";

export function usePageRoom(options: {
  enabled: boolean;
  pageId: string | null;
  projectId: string | null;
  pageName: string | undefined;
}): void {
  const { enabled, pageId, projectId, pageName } = options;
  const { t } = useTranslation("collab");
  const session = useRoomSession();
  const navigate = useNavigate();
  const offlineLong = useCollabStore((s) => s.offlineLong);
  const roomLoaded = usePageEditorStore((s) => s.roomLoaded);

  // Latest values for callbacks that must not restart the binding
  const latest = useRef({ t, navigate, projectId, pageName });
  useLayoutEffect(() => {
    latest.current = { t, navigate, projectId, pageName };
  });

  const bindingRef = useRef<DocBinding<PageDoc, PageOp> | null>(null);
  /** The page this editor fell back to REST for (the fallback is for the first load only) */
  const fellBackFor = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !session || !pageId) return;
    if (fellBackFor.current === pageId) return;
    const store = usePageEditorStore.getState();
    store.setSyncMode("room");
    const binding = new DocBinding<PageDoc, PageOp>({
      docKey: `page:${pageId}`,
      session,
      adapter: createPageAdapter({
        pageId,
        getName: () => latest.current.pageName ?? "",
        canEdit: () => session.self?.role !== "viewer",
        onDeleted: () => {
          const current = latest.current;
          notifications.show({ message: current.t("notices.pageDeleted"), color: "red" });
          if (current.projectId) void current.navigate(`/project/${current.projectId}`);
        },
      }),
    });
    bindingRef.current = binding;
    binding.attach();
    return () => {
      binding.detach();
      if (bindingRef.current === binding) bindingRef.current = null;
      // The next page waits for its own snapshot, not for the previous page's content
      usePageEditorStore.setState({ roomLoaded: false });
      usePageEditorStore.getState().setSyncMode("rest");
    };
  }, [enabled, session, pageId]);

  useEffect(() => {
    if (!enabled || !pageId || !offlineLong || roomLoaded) return;
    if (fellBackFor.current === pageId) return;
    fellBackFor.current = pageId;
    bindingRef.current?.detach();
    bindingRef.current = null;
    usePageEditorStore.getState().setSyncMode("rest");
  }, [enabled, pageId, offlineLong, roomLoaded]);

  // The room has no page name: take it from the REST details once they are known
  useEffect(() => {
    if (roomLoaded && pageName) usePageEditorStore.setState({ currentPageName: pageName });
  }, [roomLoaded, pageName]);
}
