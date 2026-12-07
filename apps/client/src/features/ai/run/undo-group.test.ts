import { describe, it, expect } from "vite-plus/test";
import { create } from "zustand";
import { temporal } from "zundo";
import { openUndoGroup } from "./undo-group";

interface Counter {
  count: number;
  add(): void;
}

function makeCounterStore() {
  return create<Counter>()(
    temporal(
      (set) => ({
        count: 0,
        add: () => set((state) => ({ count: state.count + 1 })),
      }),
      { partialize: (state) => ({ count: state.count }), limit: 50 },
    ),
  );
}

describe("openUndoGroup", () => {
  it("turns many changes into one undo step", () => {
    const store = makeCounterStore();
    const group = openUndoGroup(store.temporal, () => ({ count: store.getState().count }));
    store.getState().add();
    store.getState().add();
    store.getState().add();
    group.close(true);

    expect(store.temporal.getState().pastStates).toHaveLength(1);
    store.temporal.getState().undo();
    expect(store.getState().count).toBe(0);
  });

  it("records nothing when the document did not change", () => {
    const store = makeCounterStore();
    const group = openUndoGroup(store.temporal, () => ({ count: store.getState().count }));
    group.close(false);
    expect(store.temporal.getState().pastStates).toHaveLength(0);
  });

  it("resumes tracking after the group and ignores a second close", () => {
    const store = makeCounterStore();
    const group = openUndoGroup(store.temporal, () => ({ count: store.getState().count }));
    group.close(true);
    group.close(true);
    expect(store.temporal.getState().isTracking).toBe(true);
    expect(store.temporal.getState().pastStates).toHaveLength(1);

    store.getState().add();
    expect(store.temporal.getState().pastStates).toHaveLength(2);
  });

  it("clears redo history when a group commits", () => {
    const store = makeCounterStore();
    store.getState().add();
    store.temporal.getState().undo();
    expect(store.temporal.getState().futureStates).toHaveLength(1);

    const group = openUndoGroup(store.temporal, () => ({ count: store.getState().count }));
    store.getState().add();
    group.close(true);
    expect(store.temporal.getState().futureStates).toHaveLength(0);
  });
});
