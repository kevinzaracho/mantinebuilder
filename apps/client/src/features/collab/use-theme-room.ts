/**
 * Connects the open theme to the room. The theme store takes its document from the room while
 * the room is reachable. Like the page editor, it falls back to REST for the first load when the
 * room stays unreachable (see use-page-room).
 */

import { useEffect, useLayoutEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { ThemeDoc, ThemeOp } from "@mantinebuilder/collab";
import { useThemeEditorStore } from "@features/editor/theme/store/themeEditorStore";
import { useCollabStore } from "./collab-store";
import { DocBinding } from "./doc-binding";
import { createThemeAdapter } from "./theme-room";
import { useRoomSession } from "./room-provider";
import { notifications } from "@mantine/notifications";

export function useThemeRoom(options: { enabled: boolean; themeId: string | null }): void {
  const { enabled, themeId } = options;
  const { t } = useTranslation("collab");
  const session = useRoomSession();
  const offlineLong = useCollabStore((s) => s.offlineLong);
  const roomLoaded = useThemeEditorStore((s) => s.roomLoaded);

  const tRef = useRef(t);
  useLayoutEffect(() => {
    tRef.current = t;
  });

  const bindingRef = useRef<DocBinding<ThemeDoc, ThemeOp> | null>(null);
  const fellBackFor = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled || !session || !themeId) return;
    if (fellBackFor.current === themeId) return;
    useThemeEditorStore.getState().setSyncMode("room");
    const binding = new DocBinding<ThemeDoc, ThemeOp>({
      docKey: `theme:${themeId}`,
      session,
      adapter: createThemeAdapter({
        themeId,
        canEdit: () => session.self?.role !== "viewer",
        onDeleted: () => {
          notifications.show({ message: tRef.current("notices.themeDeleted"), color: "red" });
        },
      }),
    });
    bindingRef.current = binding;
    binding.attach();
    return () => {
      binding.detach();
      if (bindingRef.current === binding) bindingRef.current = null;
      useThemeEditorStore.setState({ roomLoaded: false });
      useThemeEditorStore.getState().setSyncMode("rest");
    };
  }, [enabled, session, themeId]);

  useEffect(() => {
    if (!enabled || !themeId || !offlineLong || roomLoaded) return;
    if (fellBackFor.current === themeId) return;
    fellBackFor.current = themeId;
    bindingRef.current?.detach();
    bindingRef.current = null;
    useThemeEditorStore.getState().setSyncMode("rest");
  }, [enabled, themeId, offlineLong, roomLoaded]);
}
