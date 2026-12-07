import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { act, cleanup, render } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router";
import { testI18n } from "@features/sharing/test/test-utils";
import type { PageNode } from "@shared/schemas";
import { usePageEditorStore } from "@features/pages/store/pageEditorStore";
import { AUTOSAVE_DELAY_MS, PageEditorProviderBase } from "./PageEditorProviderBase";
import type { PageData, PageEditorStorageStrategy, SavePageParams } from "./types";

const PAGE: PageData = { id: "page-1", name: "Home", nodesJson: [], settings: null };
const HERO: PageNode = { id: "hero", type: "Box", props: {}, children: [] };

function strategy(
  savePage: (params: SavePageParams) => Promise<void>,
  options: { autosave: boolean; data?: PageData },
): PageEditorStorageStrategy {
  return {
    query: { data: options.data ?? PAGE, isPending: false, isError: false, error: null },
    savePage,
    preserveLocalParam: options.autosave,
    autosave: options.autosave,
  };
}

function editor(storage: PageEditorStorageStrategy) {
  return (
    <I18nextProvider i18n={testI18n}>
      <MemoryRouter initialEntries={["/project/project-1/page/page-1?local=true"]}>
        <PageEditorProviderBase pageId="page-1" projectId="project-1" storage={storage}>
          {null}
        </PageEditorProviderBase>
      </MemoryRouter>
    </I18nextProvider>
  );
}

function addHero() {
  act(() => usePageEditorStore.getState().addNode(null, HERO, 0));
}

describe("PageEditorProviderBase autosave", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
    usePageEditorStore.setState({
      currentPageId: null,
      currentPageName: "",
      nodesJson: [],
      selectedNodeId: null,
      canvasSettings: { backgroundColor: "var(--mantine-color-body)" },
      isDirty: false,
      isSaving: false,
      saveError: false,
      syncMode: "rest",
    });
    usePageEditorStore.temporal.getState().clear();
  });

  afterEach(() => {
    cleanup();
    // The undo history groups changes with a timer; a fake one left pending would block it in the
    // next test
    vi.runOnlyPendingTimers();
    vi.useRealTimers();
  });

  it("stores a local page shortly after a change, without anyone pressing save", async () => {
    const savePage = vi.fn<(params: SavePageParams) => Promise<void>>().mockResolvedValue();
    render(editor(strategy(savePage, { autosave: true })));

    addHero();
    expect(savePage).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));

    expect(savePage).toHaveBeenCalledTimes(1);
    expect(savePage.mock.calls[0]?.[0]).toMatchObject({
      pageId: "page-1",
      projectId: "project-1",
      nodesJson: [expect.objectContaining({ id: "hero" })],
    });
    expect(usePageEditorStore.getState().isDirty).toBe(false);
  });

  it("keeps the undo history when the saved page comes back from storage", async () => {
    const savePage = vi.fn<(params: SavePageParams) => Promise<void>>().mockResolvedValue();
    const { rerender } = render(editor(strategy(savePage, { autosave: true })));

    addHero();
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS));

    // After a save the page query refetches and hands the editor the stored page again
    const stored: PageData = { ...PAGE, nodesJson: [HERO] };
    rerender(editor(strategy(savePage, { autosave: true, data: stored })));

    expect(usePageEditorStore.temporal.getState().pastStates.length).toBeGreaterThan(0);
    expect(usePageEditorStore.getState().nodesJson.map((node) => node.id)).toEqual(["hero"]);
  });

  it("stores what is still pending when the editor closes", () => {
    const savePage = vi.fn<(params: SavePageParams) => Promise<void>>().mockResolvedValue();
    const { unmount } = render(editor(strategy(savePage, { autosave: true })));

    addHero();
    unmount();

    expect(savePage).toHaveBeenCalledTimes(1);
    expect(savePage.mock.calls[0]?.[0].nodesJson.map((node) => node.id)).toEqual(["hero"]);
  });

  it("leaves pages without autosave to an explicit save", async () => {
    const savePage = vi.fn<(params: SavePageParams) => Promise<void>>().mockResolvedValue();
    const { unmount } = render(editor(strategy(savePage, { autosave: false })));

    addHero();
    await act(() => vi.advanceTimersByTimeAsync(AUTOSAVE_DELAY_MS * 2));
    unmount();

    expect(savePage).not.toHaveBeenCalled();
  });
});
