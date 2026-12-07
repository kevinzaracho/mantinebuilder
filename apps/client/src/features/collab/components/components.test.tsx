import { describe, it, expect, beforeEach } from "vite-plus/test";
import { render, screen, fireEvent } from "@testing-library/react";
import type { ReactNode } from "react";
import { MantineProvider } from "@mantine/core";
import { MemoryRouter, Route, Routes, useLocation } from "react-router";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import type { Peer, PresenceState } from "@mantinebuilder/collab";
import enCollab from "../../../../public/locales/en/collab.json";
import { useCollabStore } from "../collab-store";
import { AvatarStack, describeWhere, pathFor } from "./AvatarStack";
import { CanvasPresence } from "./CanvasPresence";
import { statusLabel } from "./CollabStatusChip";
import { CURSOR_IDLE_MS } from "../room-config";

// The real English strings, so the labels the tests query are the ones users hear
void i18n.use(initReactI18next).init({
  lng: "en",
  initAsync: false,
  resources: { en: { collab: enCollab } },
  ns: ["collab"],
  defaultNS: "collab",
  interpolation: { escapeValue: false },
});

function peer(clientId: string, name: string, color = "#E03131"): Peer {
  return { clientId, userId: `u-${clientId}`, name, avatarUrl: null, color, role: "editor" };
}

const onPage = (id: string, extra: Partial<PresenceState> = {}): PresenceState => ({
  location: { kind: "page", id },
  cursor: null,
  selection: [],
  ...extra,
});

function renderWithProviders(ui: ReactNode, route = "/project/p1/page/pg1") {
  return render(
    <MantineProvider>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/project/:projectId/*" element={ui} />
        </Routes>
      </MemoryRouter>
    </MantineProvider>,
  );
}

function setPeers(
  entries: { peer: Peer; state: PresenceState | null; updatedAt?: number | null }[],
) {
  useCollabStore.setState({
    peers: Object.fromEntries(
      entries.map(({ peer: p, state, updatedAt }) => [
        p.clientId,
        { peer: p, state, updatedAt: updatedAt ?? (state ? 1_000 : null) },
      ]),
    ),
    followingId: null,
  });
}

function LocationProbe() {
  const location = useLocation();
  return <span data-testid="path">{location.pathname}</span>;
}

describe("AvatarStack", () => {
  beforeEach(() => {
    useCollabStore.getState().reset();
  });

  it("shows nothing while nobody else is in the room", () => {
    setPeers([]);
    renderWithProviders(<AvatarStack />);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("names each person and where they are, and follows on click", () => {
    setPeers([
      { peer: peer("a", "Ana"), state: onPage("pg2") },
      { peer: peer("b", "Beto", "#1C7ED6"), state: null },
    ]);
    renderWithProviders(
      <>
        <AvatarStack />
        <LocationProbe />
      </>,
    );

    const ana = screen.getByRole("button", { name: /^Ana\. Editing a page\. Follow Ana$/ });
    expect(ana.getAttribute("aria-pressed")).toBe("false");
    expect(screen.getByRole("button", { name: /^Beto\. Not on a page yet\./ })).toBeTruthy();

    // Ana is on another page: following her takes us there
    fireEvent.click(ana);
    expect(useCollabStore.getState().followingId).toBe("a");
    expect(screen.getByTestId("path").textContent).toBe("/project/p1/page/pg2");
    const following = screen.getByRole("button", { name: /^Ana\. Editing a page\. Following Ana/ });
    expect(following.getAttribute("aria-pressed")).toBe("true");

    // Clicking again stops following
    fireEvent.click(following);
    expect(useCollabStore.getState().followingId).toBeNull();
  });

  it("shows the + Claude badge on a person whose presence says Claude is editing", () => {
    setPeers([
      { peer: peer("a", "Ana"), state: onPage("pg2", { activity: "generating" }) },
      { peer: peer("b", "Beto"), state: onPage("pg2", { activity: "editing" }) },
    ]);
    renderWithProviders(<AvatarStack />);
    expect(screen.getAllByText("✨ + Claude")).toHaveLength(1);
    expect(
      screen.getByRole("button", {
        name: /^Ana\. Editing a page\. Claude is editing with them\. Follow Ana$/,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /^Beto\. Editing a page\. Follow Beto$/ }),
    ).toBeTruthy();
  });

  it("shows an overflow avatar past four people", () => {
    setPeers(
      ["a", "b", "c", "d", "e", "f"].map((id) => ({ peer: peer(id, `Person ${id}`), state: null })),
    );
    renderWithProviders(<AvatarStack />);
    expect(screen.getByLabelText("2 more people")).toBeTruthy();
    expect(screen.getByText("+2")).toBeTruthy();
  });

  it("maps presence locations to routes and labels", () => {
    expect(pathFor("p1", onPage("pg1"))).toBe("/project/p1/page/pg1");
    expect(
      pathFor("p1", { location: { kind: "theme", id: "t1" }, cursor: null, selection: [] }),
    ).toBe("/project/p1/editor/theme/t1");
    expect(pathFor("p1", { location: { kind: "project" }, cursor: null, selection: [] })).toBe(
      "/project/p1",
    );
    expect(pathFor("p1", null)).toBeNull();
    const t = (key: string) => key;
    expect(describeWhere(null, t)).toBe("avatars.at.none");
    expect(describeWhere(onPage("x"), t)).toBe("avatars.at.page");
  });
});

describe("CanvasPresence", () => {
  beforeEach(() => {
    useCollabStore.getState().reset();
  });

  const NOW = 50_000;

  it("places a visible remote cursor by its fraction of the width and its page offset", () => {
    setPeers([
      {
        peer: peer("a", "Ana", "#2F9E44"),
        state: onPage("pg1", { cursor: { x: 0.5, y: 900 } }),
        updatedAt: NOW,
      },
    ]);
    renderWithProviders(
      <CanvasPresence
        location={{ kind: "page", id: "pg1" }}
        canvasWidth={800}
        scrollY={300}
        rects={{}}
        now={NOW}
      />,
    );
    const arrow = screen.getByText("Ana").parentElement as HTMLElement;
    expect(arrow.style.left).toBe("400px");
    expect(arrow.style.top).toBe("600px");
  });

  it("tags the pointer of a person Claude is editing for, above the pointer", () => {
    setPeers([
      {
        peer: peer("a", "Ana", "#2F9E44"),
        state: onPage("pg1", { activity: "generating", cursor: { x: 0.5, y: 900 } }),
        updatedAt: NOW,
      },
    ]);
    renderWithProviders(
      <CanvasPresence
        location={{ kind: "page", id: "pg1" }}
        canvasWidth={800}
        scrollY={300}
        rects={{}}
        now={NOW}
      />,
    );
    const tag = screen.getByText("Claude is editing…") as HTMLElement;
    expect(tag.style.left).toBe("400px");
    expect(tag.style.top).toBe("580px");
  });

  it("hides cursors that went idle, and people on other pages", () => {
    setPeers([
      {
        peer: peer("a", "Idle Ina"),
        state: onPage("pg1", { cursor: { x: 0.1, y: 10 } }),
        updatedAt: NOW - CURSOR_IDLE_MS,
      },
      {
        peer: peer("b", "Elsewhere Ben"),
        state: onPage("pg9", { cursor: { x: 0.1, y: 10 } }),
        updatedAt: NOW,
      },
    ]);
    renderWithProviders(
      <CanvasPresence
        location={{ kind: "page", id: "pg1" }}
        canvasWidth={800}
        scrollY={0}
        rects={{}}
        now={NOW}
      />,
    );
    expect(screen.queryByText("Idle Ina")).toBeNull();
    expect(screen.queryByText("Elsewhere Ben")).toBeNull();
  });

  it("outlines the nodes another person selected, when their rect is known", () => {
    setPeers([
      {
        peer: peer("a", "Ana", "#7950F2"),
        state: onPage("pg1", { selection: ["n1", "n2"] }),
        updatedAt: NOW,
      },
    ]);
    renderWithProviders(
      <CanvasPresence
        location={{ kind: "page", id: "pg1" }}
        canvasWidth={800}
        scrollY={0}
        rects={{ n1: { top: 10, left: 20, width: 100, height: 40 } }}
        now={NOW}
      />,
    );
    const outline = screen.getByText("Ana").parentElement as HTMLElement;
    expect(outline.style.top).toBe("10px");
    expect(outline.style.left).toBe("20px");
    expect(outline.style.width).toBe("100px");
    // n2 has no rect yet, so nothing is drawn for it
    expect(screen.getAllByText("Ana")).toHaveLength(1);
  });
});

describe("collab status", () => {
  it("names the connection state, with the offline wording for long offline", () => {
    const t = (key: string) => key;
    expect(statusLabel("online", false, t).text).toBe("status.live");
    expect(statusLabel("connecting", false, t).text).toBe("status.connecting");
    expect(statusLabel("offline", false, t).text).toBe("status.offline");
    expect(statusLabel("offline", true, t)).toEqual({ text: "status.offlineLong", tone: "red" });
  });
});
