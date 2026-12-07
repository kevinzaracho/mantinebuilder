/**
 * The people in this project, as a stack of avatars in the header. Each avatar says where its
 * person is. Clicking it follows that person (click again to stop): the editor goes to their page
 * or theme, and the canvas follows their pointer.
 */

import { useMemo } from "react";
import { useLocation, useNavigate, useParams } from "react-router";
import { Avatar, Badge, Box, Group, Tooltip, UnstyledButton, VisuallyHidden } from "@mantine/core";
import { useTranslation } from "react-i18next";
import { initials, type PresenceState } from "@mantinebuilder/collab";
import { useCollabStore, type PeerEntry } from "../collab-store";
import { isGenerating, sortPeers } from "../presence-view";

/** Avatars shown before the "+N" overflow */
const MAX_AVATARS = 4;

export function AvatarStack() {
  const { t } = useTranslation("collab");
  const navigate = useNavigate();
  const location = useLocation();
  const { projectId } = useParams<{ projectId: string }>();
  const peers = useCollabStore((s) => s.peers);
  const followingId = useCollabStore((s) => s.followingId);
  const setFollowing = useCollabStore((s) => s.setFollowing);

  const entries = useMemo(() => sortPeers(Object.values(peers)), [peers]);
  if (entries.length === 0) return null;

  const shown = entries.slice(0, MAX_AVATARS);
  const overflow = entries.length - shown.length;

  const follow = (entry: PeerEntry) => {
    const stop = followingId === entry.peer.clientId;
    setFollowing(stop ? null : entry.peer.clientId);
    const target = stop || !projectId ? null : pathFor(projectId, entry.state);
    if (target && target !== location.pathname) void navigate(target);
  };

  return (
    <Group gap={0} wrap="nowrap">
      <VisuallyHidden>{t("avatars.label")}</VisuallyHidden>
      {shown.map((entry) => {
        const following = followingId === entry.peer.clientId;
        const where = describeWhere(entry.state, t);
        const withClaude = isGenerating(entry);
        return (
          <Tooltip key={entry.peer.clientId} label={`${entry.peer.name} · ${where}`} withArrow>
            <UnstyledButton
              onClick={() => follow(entry)}
              aria-pressed={following}
              aria-label={`${entry.peer.name}. ${where}.${
                withClaude ? ` ${t("claude.badgeLabel")}.` : ""
              } ${
                following
                  ? t("avatars.following", { name: entry.peer.name })
                  : t("avatars.follow", { name: entry.peer.name })
              }`}
              style={{
                marginLeft: -4,
                borderRadius: "50%",
                outline: following ? `2px solid ${entry.peer.color}` : "none",
              }}
            >
              <Box pos="relative" style={{ display: "inline-flex" }}>
                <Avatar
                  src={entry.peer.avatarUrl}
                  alt=""
                  size="sm"
                  radius="xl"
                  color={entry.peer.color}
                  style={{ boxShadow: `0 0 0 2px ${entry.peer.color}` }}
                >
                  {initials(entry.peer.name)}
                </Avatar>
                {withClaude && (
                  <Badge
                    aria-hidden
                    size="xs"
                    variant="filled"
                    color="grape"
                    style={{ position: "absolute", bottom: -6, right: -10, pointerEvents: "none" }}
                  >
                    {t("claude.badge")}
                  </Badge>
                )}
              </Box>
            </UnstyledButton>
          </Tooltip>
        );
      })}
      {overflow > 0 && (
        <Avatar
          size="sm"
          radius="xl"
          style={{ marginLeft: -4 }}
          aria-label={t("avatars.moreLabel", { count: overflow })}
        >
          {t("avatars.more", { count: overflow })}
        </Avatar>
      )}
    </Group>
  );
}

/** The route of a presence location, or null when the person has no presence yet. */
export function pathFor(projectId: string, state: PresenceState | null): string | null {
  if (!state) return null;
  switch (state.location.kind) {
    case "page":
      return `/project/${projectId}/page/${state.location.id}`;
    case "theme":
      return `/project/${projectId}/editor/theme/${state.location.id}`;
    case "project":
      return `/project/${projectId}`;
  }
}

/** "Editing a page", "Editing a theme", "In the project", or "Not on a page yet". */
export function describeWhere(state: PresenceState | null, t: (key: string) => string): string {
  if (!state) return t("avatars.at.none");
  switch (state.location.kind) {
    case "page":
      return t("avatars.at.page");
    case "theme":
      return t("avatars.at.theme");
    case "project":
      return t("avatars.at.project");
  }
}
