/**
 * StartPage - the home screen: the person's work (prompt, projects, invitations, templates), with a
 * navigation sidebar. The component gallery that used to fill this screen now lives in the theme
 * editor's preview.
 */

import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Shell } from "@components/layout/shell/Shell";
import { MainMenu } from "@components/layout/sidebar";
import { useQuerySessionUser } from "@components/layout/sidebar/useQuerySessionUser";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";

const StartSidebar = lazy(() =>
  import("./StartSidebar").then((m) => ({ default: m.StartSidebar })),
);
const StartHome = lazy(() => import("./StartHome").then((m) => ({ default: m.StartHome })));

export function StartPage() {
  const { t } = useTranslation("sidebar");
  const { querySessionUser } = useQuerySessionUser();

  // Without a session there is no name to show, so the title is just "Start" (never a sentence
  // built around a placeholder).
  const username = querySessionUser.data?.username;
  const title = username ? t("homeOf", { username }) : t("start");

  return (
    <Shell
      sidebar={
        <Suspense fallback={<SimpleFallback />}>
          <StartSidebar />
        </Suspense>
      }
      sidebarHeader={{
        subtitle: "Mantine Builder",
        title,
        titleLoading: querySessionUser.isPending,
        menu: <MainMenu />,
      }}
    >
      <Suspense fallback={<SimpleFallback />}>
        <StartHome />
      </Suspense>
    </Shell>
  );
}
