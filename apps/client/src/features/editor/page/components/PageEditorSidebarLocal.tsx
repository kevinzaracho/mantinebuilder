/**
 * Page Editor Sidebar for LOCAL projects (guest mode)
 * Uses local storage instead of server APIs. Local projects are always editable.
 *
 * Note: Header with menu is now provided via Shell's sidebarHeader prop.
 */

import { memo } from "react";
import { PageEditorSidebarBody } from "./PageEditorSidebar";

export const PageEditorSidebarLocal = memo(function PageEditorSidebarLocal({
  only,
}: {
  only?: "layers" | "insert" | undefined;
}) {
  return <PageEditorSidebarBody readOnly={false} only={only} />;
});
