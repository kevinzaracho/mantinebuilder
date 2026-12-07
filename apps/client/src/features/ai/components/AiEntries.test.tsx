import { describe, it, expect, vi } from "vite-plus/test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import type { AiEntry } from "../store/ai-conversation-store";
import { AiEntries } from "./AiEntries";

const step = (id: string, undone = false): AiEntry => ({
  kind: "step",
  id,
  text: { key: "step.insert", values: { what: `Title "${id}"` } },
  undo: {},
  after: {},
  undone,
});

function renderEntries(entries: AiEntry[], canUndoStep: (id: string) => boolean) {
  const onUndoStep = vi.fn<(id: string) => void>();
  render(
    <MantineProvider>
      <AiEntries
        entries={entries}
        running={false}
        canUndoStep={canUndoStep}
        onUndoStep={onUndoStep}
      />
    </MantineProvider>,
  );
  return { onUndoStep };
}

describe("AiEntries", () => {
  it("offers Undo on a step only when the step can be undone", async () => {
    const { onUndoStep } = renderEntries([step("first"), step("latest")], (id) => id === "latest");

    const undoButtons = screen.getAllByRole("button", { name: "panel.undoStep" });
    expect(undoButtons).toHaveLength(2);
    expect(undoButtons[0]).toBeDisabled();
    expect(undoButtons[1]).toBeEnabled();

    await userEvent.click(undoButtons[1]!);
    expect(onUndoStep).toHaveBeenCalledWith("latest");
  });

  it("does not offer Undo on a step that is already undone", () => {
    renderEntries([step("done", true)], () => true);
    expect(screen.queryByRole("button", { name: "panel.undoStep" })).toBeNull();
  });

  it("shows errors as alerts with their message key", () => {
    renderEntries(
      [{ kind: "error", id: "e1", key: "error.quota", values: { time: "10:00" } }],
      () => false,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("error.quota");
  });
});
