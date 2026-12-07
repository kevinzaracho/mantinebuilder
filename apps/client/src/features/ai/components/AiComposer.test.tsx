import { describe, it, expect, vi } from "vite-plus/test";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MantineProvider } from "@mantine/core";
import { AiComposer } from "./AiComposer";

// jsdom has no document.fonts, and Mantine's autosize textarea subscribes to it.
Object.defineProperty(document, "fonts", {
  configurable: true,
  value: { addEventListener: () => undefined, removeEventListener: () => undefined },
});

function renderComposer(props: Partial<Parameters<typeof AiComposer>[0]> = {}) {
  const onSend = vi.fn<(text: string, images: unknown[]) => void>();
  const onStop = vi.fn<() => void>();
  render(
    <MantineProvider>
      <AiComposer
        running={false}
        suggestions={["Add a FAQ section below"]}
        scopeLabel="Applies to the whole page"
        focusRequest={0}
        onSend={onSend}
        onStop={onStop}
        {...props}
      />
    </MantineProvider>,
  );
  return { onSend, onStop };
}

describe("AiComposer", () => {
  it("keeps Send disabled until there is something to send, then sends the text", async () => {
    const { onSend } = renderComposer();
    const send = screen.getByRole("button", { name: "composer.send" });
    expect(send).toBeDisabled();

    await userEvent.type(screen.getByRole("textbox", { name: "composer.label" }), "Make it warmer");
    expect(send).toBeEnabled();
    await userEvent.click(send);

    expect(onSend).toHaveBeenCalledWith("Make it warmer", []);
    expect(screen.getByRole("textbox", { name: "composer.label" })).toHaveValue("");
  });

  it("shows Stop instead of Send while a run is going", async () => {
    const { onStop } = renderComposer({ running: true });
    expect(screen.queryByRole("button", { name: "composer.send" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "composer.stop" }));
    expect(onStop).toHaveBeenCalledTimes(1);
  });

  it("shows the requests left today", () => {
    renderComposer({ remaining: 7 });
    expect(screen.getByText("composer.remaining")).toBeTruthy();
    expect(screen.queryByText("composer.quotaReached")).toBeNull();
  });

  it("stops sending at zero requests left, and says why", async () => {
    const { onSend } = renderComposer({ remaining: 0 });
    await userEvent.type(screen.getByRole("textbox", { name: "composer.label" }), "Make it warmer");
    const send = screen.getByRole("button", { name: "composer.send" });
    expect(send).toBeDisabled();
    expect(screen.getByText("composer.quotaReached")).toBeTruthy();
    expect(onSend).not.toHaveBeenCalled();
  });

  it("shows no count while the quota is not known", () => {
    renderComposer();
    expect(screen.queryByText("composer.remaining")).toBeNull();
    expect(screen.queryByText("composer.quotaReached")).toBeNull();
  });

  it("fills the box from a suggestion chip", async () => {
    renderComposer();
    await userEvent.click(screen.getByRole("button", { name: "Add a FAQ section below" }));
    expect(screen.getByRole("textbox", { name: "composer.label" })).toHaveValue(
      "Add a FAQ section below",
    );
  });
});
