/**
 * Accessibility of the AI panel's shell inside the editor's right panel: the composer and the
 * entries list. The AI feature's folder belongs to another workstream, so the check lives beside
 * the panel that mounts it and only renders the feature's components.
 */

import { describe, expect, it, vi } from "vite-plus/test";
import { screen } from "@testing-library/react";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { AiComposer } from "@features/ai/components/AiComposer";
import { AiEntries } from "@features/ai/components/AiEntries";
import { renderEditor } from "../test-utils";

describe("AI panel shell accessibility", () => {
  it("composer has a text box, no unnamed buttons and no axe violations", async () => {
    renderEditor(
      <AiComposer
        running={false}
        suggestions={["Add a FAQ section below"]}
        scopeLabel="Applies to the whole page"
        focusRequest={0}
        onSend={vi.fn<() => void>()}
        onStop={vi.fn<() => void>()}
      />,
    );

    expect(screen.getByRole("textbox")).toBeInTheDocument();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });

  it("entries list has no unnamed buttons and no axe violations", async () => {
    renderEditor(
      <AiEntries
        entries={[]}
        running={false}
        canUndoStep={() => false}
        onUndoStep={vi.fn<(stepId: string) => boolean>()}
      />,
    );

    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
