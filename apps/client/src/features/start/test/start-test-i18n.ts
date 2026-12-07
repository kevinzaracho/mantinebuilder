/**
 * Loads the real English strings of the namespaces the start page and the command palette use, into
 * both i18n instances the app has: the one React components read (`testI18n`, from the shared test
 * utilities) and the global one that modal titles read (`i18next`). Assertions then read like the UI.
 */

import { testI18n } from "@features/sharing/test/test-utils";
import enAi from "../../../../public/locales/en/ai.json";
import enAuth from "../../../../public/locales/en/auth.json";
import enCommon from "../../../../public/locales/en/common.json";
import enPages from "../../../../public/locales/en/pages.json";
import enProjects from "../../../../public/locales/en/projects.json";
import enSharing from "../../../../public/locales/en/sharing.json";
import enSidebar from "../../../../public/locales/en/sidebar.json";
import enStart from "../../../../public/locales/en/start.json";

const BUNDLES: Record<string, object> = {
  ai: enAi,
  auth: enAuth,
  common: enCommon,
  pages: enPages,
  projects: enProjects,
  sharing: enSharing,
  sidebar: enSidebar,
  start: enStart,
};

export function loadEnglishStrings(): void {
  for (const [namespace, resources] of Object.entries(BUNDLES)) {
    testI18n.addResourceBundle("en", namespace, resources, true, true);
  }
}
