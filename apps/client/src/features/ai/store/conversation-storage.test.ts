import { describe, expect, it, vi } from "vite-plus/test";
import {
  conversationFromStored,
  MAX_STORED_ENTRIES,
  readStoredConversation,
  startConversationPersistence,
  storedFrom,
} from "./conversation-storage";
import { useAiConversationStore, type AiConversation, type AiEntry } from "./ai-conversation-store";

const HISTORY = [{ role: "user" as const, content: "Make a hero" }];

function conversation(entries: AiEntry[]): AiConversation {
  return { history: HISTORY, entries, running: true };
}

describe("storedFrom", () => {
  it("keeps the history and the entries, without the runtime flag", () => {
    const stored = storedFrom(conversation([{ kind: "user", id: "1", text: "hi", imageCount: 0 }]));
    expect(stored).toEqual({
      version: 1,
      history: HISTORY,
      entries: [{ kind: "user", id: "1", text: "hi", imageCount: 0 }],
    });
    expect(stored).not.toHaveProperty("running");
  });

  it("keeps only the most recent entries", () => {
    const entries: AiEntry[] = Array.from({ length: MAX_STORED_ENTRIES + 5 }, (_, index) => ({
      kind: "notice" as const,
      id: String(index),
      key: "notice.stopped",
    }));
    const stored = storedFrom(conversation(entries));
    expect(stored.entries).toHaveLength(MAX_STORED_ENTRIES);
    expect(stored.entries[0]).toMatchObject({ id: "5" });
  });
});

describe("conversationFromStored", () => {
  it("reads back what storedFrom wrote, not running", () => {
    const stored = storedFrom(conversation([{ kind: "notice", id: "n", key: "notice.stopped" }]));
    expect(conversationFromStored(JSON.parse(JSON.stringify(stored)))).toEqual({
      history: HISTORY,
      entries: [{ kind: "notice", id: "n", key: "notice.stopped" }],
      running: false,
    });
  });

  it("shows an answer that was still streaming as finished", () => {
    const restored = conversationFromStored({
      version: 1,
      history: HISTORY,
      entries: [{ kind: "assistant", id: "a", text: "Half", streaming: true }],
    });
    expect(restored?.entries).toEqual([
      { kind: "assistant", id: "a", text: "Half", streaming: false },
    ]);
  });

  it("ignores a record of another version or of the wrong shape", () => {
    expect(conversationFromStored(null)).toBeNull();
    expect(conversationFromStored("text")).toBeNull();
    expect(conversationFromStored({ version: 2, history: [], entries: [] })).toBeNull();
    expect(conversationFromStored({ version: 1, history: {}, entries: [] })).toBeNull();
    expect(conversationFromStored({ version: 1, history: [], entries: "x" })).toBeNull();
  });
});

describe("memory fallback", () => {
  it("reads nothing when IndexedDB is not available (the test environment has none)", async () => {
    expect(await readStoredConversation("page-1")).toBeNull();
  });

  it("keeps a changed conversation in memory, and does not throw, when storage is missing", async () => {
    vi.useFakeTimers();
    try {
      startConversationPersistence();
      const store = useAiConversationStore.getState();
      store.markHydrated("page-c", null);
      store.pushEntry("page-c", { kind: "notice", id: "n", key: "notice.stopped" });
      await vi.advanceTimersByTimeAsync(1_000);
      expect(useAiConversationStore.getState().conversations["page-c"]?.entries).toHaveLength(1);
    } finally {
      vi.useRealTimers();
      useAiConversationStore.getState().clear("page-c");
    }
  });
});

describe("markHydrated", () => {
  it("marks the key loaded and puts a saved conversation in memory", () => {
    const store = useAiConversationStore.getState();
    store.markHydrated("page-a", conversation([]));
    const state = useAiConversationStore.getState();
    expect(state.hydrated["page-a"]).toBe(true);
    expect(state.conversations["page-a"]?.history).toEqual(HISTORY);
    state.clear("page-a");
  });

  it("does not overwrite a conversation that is already in memory", () => {
    const store = useAiConversationStore.getState();
    store.pushEntry("page-b", { kind: "notice", id: "live", key: "notice.stopped" });
    store.markHydrated("page-b", conversation([]));
    expect(useAiConversationStore.getState().conversations["page-b"]?.entries).toEqual([
      { kind: "notice", id: "live", key: "notice.stopped" },
    ]);
    useAiConversationStore.getState().clear("page-b");
  });
});
