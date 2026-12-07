/**
 * Keeps each page's conversation with Claude in IndexedDB, so it survives a reload. Only pages
 * that were loaded through `loadPageConversation` (remote projects) are written. When IndexedDB is
 * missing or fails, the conversation stays in memory for the session: that is the fallback, and
 * nothing in the panel depends on storage working.
 */

import { createStore, del, get, set, type UseStore } from "idb-keyval";
import { useAiConversationStore, type AiConversation, type AiEntry } from "./ai-conversation-store";

const DATABASE_NAME = "mantinebuilder-ai";
const STORE_NAME = "conversations";
const FORMAT_VERSION = 1;
const SAVE_DELAY_MS = 400;
/** Older entries are dropped from storage (not from memory) to keep each record small. */
export const MAX_STORED_ENTRIES = 200;

export interface StoredConversation {
  version: typeof FORMAT_VERSION;
  history: AiConversation["history"];
  entries: AiEntry[];
}

/** What is written for a conversation. Runtime flags (running, streaming) are not stored. */
export function storedFrom(conversation: AiConversation): StoredConversation {
  return {
    version: FORMAT_VERSION,
    history: conversation.history,
    entries: conversation.entries.slice(-MAX_STORED_ENTRIES),
  };
}

/** Reads a stored record back into a conversation. Anything unrecognised is ignored. */
export function conversationFromStored(raw: unknown): AiConversation | null {
  if (typeof raw !== "object" || raw === null) return null;
  const record = raw as Partial<Record<keyof StoredConversation, unknown>>;
  if (record.version !== FORMAT_VERSION) return null;
  if (!Array.isArray(record.history) || !Array.isArray(record.entries)) return null;
  return {
    history: record.history as AiConversation["history"],
    entries: (record.entries as AiEntry[]).map(settleEntry),
    running: false,
  };
}

/** A stored answer can end mid-stream (the tab closed). It is shown as finished. */
function settleEntry(entry: AiEntry): AiEntry {
  return entry.kind === "assistant" && entry.streaming ? { ...entry, streaming: false } : entry;
}

let database: UseStore | null | undefined;

/** Opens the database once. Null means storage is unavailable: memory only. */
function openDatabase(): UseStore | null {
  if (database === undefined) {
    try {
      database = createStore(DATABASE_NAME, STORE_NAME);
    } catch {
      database = null;
    }
  }
  return database;
}

/** After a failed read or write, the rest of the session is memory only. */
function giveUp(): void {
  database = null;
}

function keyOf(pageId: string): string {
  return `conversation:${pageId}`;
}

export async function readStoredConversation(pageId: string): Promise<AiConversation | null> {
  const db = openDatabase();
  if (!db) return null;
  try {
    return conversationFromStored(await get<unknown>(keyOf(pageId), db));
  } catch {
    giveUp();
    return null;
  }
}

async function writeStoredConversation(pageId: string, conversation: AiConversation) {
  const db = openDatabase();
  if (!db) return;
  try {
    await set(keyOf(pageId), storedFrom(conversation), db);
  } catch {
    giveUp();
  }
}

async function deleteStoredConversation(pageId: string) {
  const db = openDatabase();
  if (!db) return;
  try {
    await del(keyOf(pageId), db);
  } catch {
    giveUp();
  }
}

const pendingSaves = new Map<string, ReturnType<typeof setTimeout>>();
let started = false;

/**
 * Writes a loaded conversation after each change, at most once per SAVE_DELAY_MS per page. A
 * conversation that is empty (cleared) is removed from storage. Starts once per session.
 */
export function startConversationPersistence(): void {
  if (started) return;
  started = true;
  useAiConversationStore.subscribe((state, previous) => {
    for (const pageId of Object.keys(state.hydrated)) {
      if (state.conversations[pageId] !== previous.conversations[pageId]) {
        scheduleSave(pageId);
      }
    }
  });
}

function scheduleSave(pageId: string): void {
  const timer = pendingSaves.get(pageId);
  if (timer !== undefined) clearTimeout(timer);
  pendingSaves.set(
    pageId,
    setTimeout(() => {
      pendingSaves.delete(pageId);
      void persist(pageId);
    }, SAVE_DELAY_MS),
  );
}

async function persist(pageId: string): Promise<void> {
  const conversation = useAiConversationStore.getState().conversations[pageId];
  if (!conversation || (conversation.entries.length === 0 && conversation.history.length === 0)) {
    await deleteStoredConversation(pageId);
    return;
  }
  await writeStoredConversation(pageId, conversation);
}
