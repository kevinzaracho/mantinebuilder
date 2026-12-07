import { beforeEach, describe, expect, it, vi } from "vite-plus/test";

const modalMocks = vi.hoisted(() => ({ open: vi.fn<(options: { modalId?: string }) => void>() }));

vi.mock("@mantine/modals", () => ({ modals: { open: modalMocks.open } }));
vi.mock("./ModalContentNewProject", () => ({
  NEW_PROJECT_MODAL_ID: "new-project",
  ModalContentNewProject: () => null,
}));
vi.mock("./ModalContentNewLocalProject", () => ({ ModalContentNewLocalProject: () => null }));

import { openModalNewLocalProject } from "./openModalNewLocalProject";
import { openModalNewProject } from "./openModalNewProject";

describe("new project dialogs", () => {
  beforeEach(() => modalMocks.open.mockClear());

  // The form closes the dialog by this id once the project exists; a local dialog opened under
  // another id stayed open on top of the editor with its button spinning.
  it.each([
    ["cloud", openModalNewProject],
    ["local", openModalNewLocalProject],
  ])("opens the %s dialog under the id the form closes", (_kind, open) => {
    open();
    expect(modalMocks.open).toHaveBeenCalledWith(
      expect.objectContaining({ modalId: "new-project" }),
    );
  });
});
