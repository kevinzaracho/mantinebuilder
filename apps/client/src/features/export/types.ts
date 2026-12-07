/** Tabs of the export dialog. */
export type ExportTab = "page" | "theme" | "project";

/** Language of the exported code. "tsx" exports `.tsx` / `theme.ts`, "jsx" exports `.jsx` / `theme.js`. */
export type ExportLanguage = "tsx" | "jsx";

/** Where an export dialog was opened from. Enough to read the data without route params. */
export interface ExportTarget {
  projectId: string;
  /** Guest project kept in this browser (IndexedDB) instead of the server. */
  isLocalProject: boolean;
  /** Page open in the page editor. Its live (possibly unsaved) state is exported. */
  pageId?: string | undefined;
  /** Theme open in the theme editor. Its live (possibly unsaved) state is exported. */
  themeId?: string | undefined;
  /** Tab shown first. */
  initialTab: ExportTab;
}

/** Props shared by the mount points (menu item and hotkey) of the export dialog. */
export interface ExportMountProps {
  /** Which editor or screen mounts the export: decides the first tab. */
  kind: ExportTab;
  projectId: string;
  isLocalProject?: boolean | undefined;
  pageId?: string | undefined;
  themeId?: string | undefined;
}

export function toExportTarget(props: ExportMountProps): ExportTarget {
  return {
    projectId: props.projectId,
    isLocalProject: props.isLocalProject === true,
    pageId: props.pageId,
    themeId: props.themeId,
    initialTab: props.kind,
  };
}
