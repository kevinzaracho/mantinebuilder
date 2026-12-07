import { ModalContentNewProject } from "./ModalContentNewProject";

/**
 * Guests create projects in this browser. The warning about local data lives on the start page
 * (one notice), so the dialog is the same form with `isLocal`.
 */
export function ModalContentNewLocalProject() {
  return <ModalContentNewProject isLocal />;
}
