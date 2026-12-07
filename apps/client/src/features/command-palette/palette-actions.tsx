/**
 * Builds the command palette's groups from what the app knows right now. Pure: the React side
 * (`useCommandPaletteGroups`) gathers the data and passes the handlers in, so the rules here are
 * easy to test: who sees what, and where each item goes.
 */

import type { SpotlightActionData, SpotlightActionGroupData } from "@mantine/spotlight";
import {
  IconFile,
  IconHome,
  IconKeyboard,
  IconLanguage,
  IconLogout,
  IconMoonStars,
  IconPalette,
  IconPlus,
  IconSparkles,
} from "@tabler/icons-react";
import type { ReactNode } from "react";

export const MAX_PALETTE_PROJECTS = 12;

export interface PaletteProject {
  id: string;
  name: string;
  isLocal: boolean;
}

export interface PaletteNamedItem {
  id: string;
  name: string;
}

export interface PaletteCurrentProject {
  projectId: string;
  projectName: string | null;
  isLocal: boolean;
  /** Set when the person is in a page editor, where "Ask AI" opens the AI panel. */
  pageId: string | null;
}

export interface PaletteHandlers {
  navigate: (to: string) => void;
  newProject: () => void;
  createWithAi: () => void;
  askAi: () => void;
  newPage: (projectId: string, isLocal: boolean) => void;
  newTheme: (projectId: string, isLocal: boolean) => void;
  showShortcuts: () => void;
  toggleColorScheme: () => void;
  setLanguage: (language: "en" | "es") => void;
  signOut: () => void;
}

export interface PaletteInput {
  /** Translator for the `common` namespace and any namespace given as "ns:key". */
  t: (key: string) => string;
  authenticated: boolean;
  projects: PaletteProject[];
  current: PaletteCurrentProject | null;
  pages: PaletteNamedItem[];
  themes: PaletteNamedItem[];
  handlers: PaletteHandlers;
}

export type PaletteGroup = SpotlightActionGroupData;

function item(
  id: string,
  label: string,
  icon: ReactNode,
  onClick: () => void,
  extra: Partial<Pick<SpotlightActionData, "description" | "keywords" | "rightSection">> = {},
): SpotlightActionData {
  return { id, label, leftSection: icon, onClick, ...extra };
}

function projectPath(projectId: string, isLocal: boolean, rest = ""): string {
  return `/project/${projectId}${rest}${isLocal ? "?local=true" : ""}`;
}

/** The groups in display order. Empty groups are left out. */
export function buildPaletteGroups(input: PaletteInput): PaletteGroup[] {
  const { t, handlers, current } = input;
  const groups: PaletteGroup[] = [];

  const actions: SpotlightActionData[] = [
    item(
      "action.new-project",
      t("start:createProject"),
      <IconPlus size={16} />,
      handlers.newProject,
      {
        keywords: ["create", "crear", "nuevo", "new"],
      },
    ),
  ];
  if (input.authenticated) {
    actions.push(
      item(
        "action.create-with-ai",
        t("ai:project.button"),
        <IconSparkles size={16} />,
        handlers.createWithAi,
        {
          keywords: ["ai", "claude", "generate", "generar", "crear"],
        },
      ),
      item(
        "action.ask-ai",
        t("common:palette.askAi"),
        <IconSparkles size={16} />,
        () => {
          if (current?.pageId) handlers.askAi();
          else handlers.createWithAi();
        },
        {
          description: current?.pageId
            ? t("common:palette.askAiInPage")
            : t("common:palette.askAiDescription"),
          keywords: ["ai", "claude", "ask", "preguntar", "chat"],
        },
      ),
    );
  }
  if (current) {
    actions.push(
      item("action.new-page", t("pages:createPage"), <IconFile size={16} />, () =>
        handlers.newPage(current.projectId, current.isLocal),
      ),
      item("action.new-theme", t("projects:createTheme"), <IconPalette size={16} />, () =>
        handlers.newTheme(current.projectId, current.isLocal),
      ),
    );
  }
  actions.push(
    item(
      "action.shortcuts",
      t("common:shortcuts.title"),
      <IconKeyboard size={16} />,
      handlers.showShortcuts,
      {
        keywords: ["keys", "keyboard", "teclas", "atajos", "help", "ayuda"],
        rightSection: "?",
      },
    ),
    item(
      "action.color-scheme",
      t("common:palette.toggleColorScheme"),
      <IconMoonStars size={16} />,
      handlers.toggleColorScheme,
      {
        keywords: ["dark", "light", "oscuro", "claro", "theme", "tema"],
      },
    ),
    item(
      "action.language-en",
      t("common:english"),
      <IconLanguage size={16} />,
      () => handlers.setLanguage("en"),
      {
        description: t("common:palette.languageDescription"),
        keywords: ["ingles", "english", "idioma", "language"],
      },
    ),
    item(
      "action.language-es",
      t("common:spanish"),
      <IconLanguage size={16} />,
      () => handlers.setLanguage("es"),
      {
        description: t("common:palette.languageDescription"),
        keywords: ["espanol", "spanish", "idioma", "language"],
      },
    ),
  );
  if (input.authenticated) {
    actions.push(
      item("action.sign-out", t("auth:logout"), <IconLogout size={16} />, handlers.signOut, {
        keywords: ["logout", "salir", "cerrar sesion"],
      }),
    );
  }
  groups.push({ group: t("common:palette.groups.actions"), actions });

  const navigation: SpotlightActionData[] = [
    item(
      "nav.start",
      t("sidebar:goToStartPage"),
      <IconHome size={16} />,
      () => handlers.navigate("/"),
      {
        keywords: ["home", "inicio", "projects", "proyectos"],
      },
    ),
  ];
  if (current) {
    navigation.push(
      item(
        `nav.project.${current.projectId}`,
        current.projectName ?? t("projects:untitledProject"),
        <IconHome size={16} />,
        () => handlers.navigate(projectPath(current.projectId, current.isLocal)),
        { description: t("common:palette.projectOverview") },
      ),
    );
  }
  groups.push({ group: t("common:palette.groups.navigate"), actions: navigation });

  const projects = input.projects
    .slice(0, MAX_PALETTE_PROJECTS)
    .map((project) =>
      item(
        `project.${project.id}`,
        project.name,
        <IconHome size={16} />,
        () => handlers.navigate(projectPath(project.id, project.isLocal)),
        { description: project.isLocal ? t("sidebar:localProject") : undefined },
      ),
    );
  if (projects.length > 0) {
    groups.push({ group: t("common:palette.groups.projects"), actions: projects });
  }

  if (current) {
    const pages = input.pages.map((page) =>
      item(`page.${page.id}`, page.name, <IconFile size={16} />, () =>
        handlers.navigate(projectPath(current.projectId, current.isLocal, `/page/${page.id}`)),
      ),
    );
    const themes = input.themes.map((theme) =>
      item(`theme.${theme.id}`, theme.name, <IconPalette size={16} />, () =>
        handlers.navigate(
          projectPath(current.projectId, current.isLocal, `/editor/theme/${theme.id}`),
        ),
      ),
    );
    if (pages.length > 0) {
      groups.push({ group: t("common:palette.groups.pages"), actions: pages });
    }
    if (themes.length > 0) {
      groups.push({ group: t("common:palette.groups.themes"), actions: themes });
    }
  }

  return groups;
}
