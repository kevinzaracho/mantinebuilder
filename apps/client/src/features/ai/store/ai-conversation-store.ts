/**
 * Conversations with Claude, one per page (or per theme or new project), kept in memory for the
 * session. The entries are what the panel shows; `history` is what the next request sends.
 */

import { create } from "zustand";
import type Anthropic from "@anthropic-ai/sdk";
import type { StepText } from "../run/describe-step";

/** Tabs of the page editor's right panel: the design inspector, the AI panel and the code view */
export type PanelTab = "inspector" | "ai" | "code";

export type AiEntry =
  | { kind: "user"; id: string; text: string; imageCount: number }
  | { kind: "assistant"; id: string; text: string; streaming: boolean }
  | { kind: "thinking"; id: string; text: string }
  | { kind: "step"; id: string; text: StepText; undo: unknown; after: unknown; undone: boolean }
  | { kind: "error"; id: string; key: string; values: Record<string, string | number> }
  | { kind: "notice"; id: string; key: string };

export interface AiConversation {
  history: Anthropic.Beta.Messages.BetaMessageParam[];
  entries: AiEntry[];
  running: boolean;
}

const EMPTY: AiConversation = { history: [], entries: [], running: false };

interface AiConversationState {
  conversations: Record<string, AiConversation>;
  /**
   * Keys whose saved conversation has been loaded (or found missing). Only these are written back
   * to storage, so a conversation is never saved over before it was read.
   */
  hydrated: Record<string, boolean>;
  /** Which tab of the right panel is open: the inspector or the AI panel. */
  panelTab: PanelTab;
  /** Bumped to ask the composer to take focus (Mod+K). */
  focusRequest: number;
  setPanelTab(tab: PanelTab): void;
  requestFocus(): void;
  /** Starts a run: adds the user's entry and marks the conversation as running. */
  beginRun(key: string, entry: AiEntry): void;
  appendText(key: string, delta: string): void;
  appendThinking(key: string, delta: string): void;
  pushEntry(key: string, entry: AiEntry): void;
  markStepUndone(key: string, stepId: string): void;
  /** Ends a run and stores the history the next run continues from. */
  endRun(key: string, history: Anthropic.Beta.Messages.BetaMessageParam[] | null): void;
  appendHistory(key: string, message: Anthropic.Beta.Messages.BetaMessageParam): void;
  clear(key: string): void;
  /**
   * Marks a key as loaded. A saved conversation is put in memory unless one is already there (a
   * request sent while loading must not be overwritten).
   */
  markHydrated(key: string, saved: AiConversation | null): void;
}

function conversationOf(state: AiConversationState, key: string): AiConversation {
  return state.conversations[key] ?? EMPTY;
}

function withConversation(
  state: AiConversationState,
  key: string,
  update: (conversation: AiConversation) => AiConversation,
): Partial<AiConversationState> {
  return {
    conversations: { ...state.conversations, [key]: update(conversationOf(state, key)) },
  };
}

export const useAiConversationStore = create<AiConversationState>()((set) => ({
  conversations: {},
  hydrated: {},
  panelTab: "inspector",
  focusRequest: 0,
  setPanelTab: (tab) => set({ panelTab: tab }),
  requestFocus: () => set((state) => ({ focusRequest: state.focusRequest + 1 })),
  beginRun: (key, entry) =>
    set((state) =>
      withConversation(state, key, (conversation) => ({
        ...conversation,
        running: true,
        entries: [...conversation.entries, entry],
      })),
    ),
  appendText: (key, delta) =>
    set((state) =>
      withConversation(state, key, (conversation) => {
        const last = conversation.entries[conversation.entries.length - 1];
        if (last?.kind === "assistant" && last.streaming) {
          const updated = { ...last, text: last.text + delta };
          return { ...conversation, entries: [...conversation.entries.slice(0, -1), updated] };
        }
        const entry: AiEntry = {
          kind: "assistant",
          id: `assistant-${conversation.entries.length}`,
          text: delta,
          streaming: true,
        };
        return { ...conversation, entries: [...conversation.entries, entry] };
      }),
    ),
  appendThinking: (key, delta) =>
    set((state) =>
      withConversation(state, key, (conversation) => {
        const last = conversation.entries[conversation.entries.length - 1];
        if (last?.kind === "thinking") {
          const updated = { ...last, text: last.text + delta };
          return { ...conversation, entries: [...conversation.entries.slice(0, -1), updated] };
        }
        const entry: AiEntry = {
          kind: "thinking",
          id: `thinking-${conversation.entries.length}`,
          text: delta,
        };
        return { ...conversation, entries: [...conversation.entries, entry] };
      }),
    ),
  pushEntry: (key, entry) =>
    set((state) =>
      withConversation(state, key, (conversation) => ({
        ...conversation,
        entries: [...conversation.entries, entry],
      })),
    ),
  markStepUndone: (key, stepId) =>
    set((state) =>
      withConversation(state, key, (conversation) => ({
        ...conversation,
        entries: conversation.entries.map((entry) =>
          entry.kind === "step" && entry.id === stepId ? { ...entry, undone: true } : entry,
        ),
      })),
    ),
  endRun: (key, history) =>
    set((state) =>
      withConversation(state, key, (conversation) => ({
        ...conversation,
        running: false,
        history: history ?? conversation.history,
        entries: conversation.entries.map((entry) =>
          entry.kind === "assistant" && entry.streaming ? { ...entry, streaming: false } : entry,
        ),
      })),
    ),
  appendHistory: (key, message) =>
    set((state) =>
      withConversation(state, key, (conversation) => ({
        ...conversation,
        history: [...conversation.history, message],
      })),
    ),
  clear: (key) =>
    set((state) => {
      const { [key]: _removed, ...rest } = state.conversations;
      return { conversations: rest };
    }),
  markHydrated: (key, saved) =>
    set((state) => {
      const hydrated = { ...state.hydrated, [key]: true };
      if (!saved || state.conversations[key]) return { hydrated };
      return { hydrated, conversations: { ...state.conversations, [key]: saved } };
    }),
}));

export function selectConversation(key: string) {
  return (state: AiConversationState): AiConversation => conversationOf(state, key);
}
