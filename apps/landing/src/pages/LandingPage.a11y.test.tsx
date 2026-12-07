// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router";
import { axeViolationLines, unnamedButtons } from "@mantinebuilder/shared/testing/a11y";
import { LandingPage } from "./LandingPage";

// React's act() needs this flag in a test renderer.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;
let container: HTMLDivElement | null = null;

async function render(lang: "en" | "es", pathname: string) {
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root!.render(
      <MemoryRouter initialEntries={[pathname]}>
        <LandingPage lang={lang} pathname={pathname} />
      </MemoryRouter>,
    );
  });
  return container;
}

beforeEach(() => {
  document.documentElement.lang = "en";
});

afterEach(async () => {
  await act(async () => {
    root?.unmount();
  });
  container?.remove();
  root = null;
  container = null;
});

describe("landing page accessibility", () => {
  it("English page has landmarks, no unnamed buttons and no axe violations", async () => {
    const screen = await render("en", "/");

    expect(screen.querySelector("main")).not.toBeNull();
    expect(screen.querySelector("header")).not.toBeNull();
    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });

  it("Spanish page has no axe violations either", async () => {
    document.documentElement.lang = "es";
    await render("es", "/es");

    expect(unnamedButtons()).toEqual([]);
    expect(await axeViolationLines()).toEqual([]);
  });
});
