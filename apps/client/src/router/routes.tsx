import { Suspense, lazy } from "react";
import { Outlet, Route, Routes } from "react-router";
import { OnlyLogged } from "@features/auth/guards/OnlyLogged";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";
import { ShellSkeleton } from "@components/common/loader/ShellSkeleton";
import { EditorSkeleton } from "@components/common/loader/EditorSkeleton";
import { CollabProjectLayout } from "@features/collab/room-provider";

// Lazy load ProviderMantine to defer Mantine loading
const ProviderMantine = lazy(() =>
  import("@providers/mantine/provider").then((m) => ({ default: m.ProviderMantine })),
);

const NotFound = lazy(() =>
  import("@components/common/NotFound").then((m) => ({ default: m.NotFound })),
);

// Lazy loaded components for code splitting - Terms/Privacy pages still needed
const TermsOrPrivacy = lazy(() =>
  import("@features/auth/TermsOrPrivacy").then((m) => ({ default: m.TermsOrPrivacy })),
);

// New page components with integrated headers
const StartPage = lazy(() =>
  import("@features/start/components/StartPage").then((m) => ({ default: m.StartPage })),
);
const ProjectPage = lazy(() =>
  import("@features/projects/components/ProjectPage").then((m) => ({ default: m.ProjectPage })),
);
const InvitePage = lazy(() =>
  import("@features/sharing/components/InvitePage").then((m) => ({ default: m.InvitePage })),
);
const ThemeEditorPage = lazy(() =>
  import("@features/editor/theme/ThemeEditorPage").then((m) => ({ default: m.ThemeEditorPage })),
);

const PageEditorLayout = lazy(() =>
  import("@features/editor/page/PageEditor").then((m) => ({
    default: m.PageEditorLayout,
  })),
);

function PageLoader() {
  return <SimpleFallback />;
}

function ShellLoader() {
  return <ShellSkeleton />;
}

function EditorLoader() {
  return <EditorSkeleton />;
}

function SuspenseWrapper({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return <Suspense fallback={fallback ?? <PageLoader />}>{children}</Suspense>;
}

// Wrapper that includes ProviderMantine with proper Suspense
function MantineRoute({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return (
    <Suspense fallback={fallback ?? <SimpleFallback />}>
      <ProviderMantine>{children}</ProviderMantine>
    </Suspense>
  );
}

export function RoutesProvider() {
  return (
    <Routes>
      <Route
        path="/terms"
        element={
          <MantineRoute>
            <SuspenseWrapper>
              <TermsOrPrivacy toLoad="terms" fullPage />
            </SuspenseWrapper>
          </MantineRoute>
        }
      />

      <Route
        path="/privacy"
        element={
          <MantineRoute>
            <SuspenseWrapper>
              <TermsOrPrivacy toLoad="privacy" fullPage />
            </SuspenseWrapper>
          </MantineRoute>
        }
      />

      {/* Outside OnlyLogged: invitation links must open for signed-out visitors too */}
      <Route
        path="/invite/:token"
        element={
          <MantineRoute>
            <SuspenseWrapper>
              <InvitePage />
            </SuspenseWrapper>
          </MantineRoute>
        }
      />

      <Route
        element={
          <MantineRoute fallback={<ShellLoader />}>
            <OnlyLogged>
              <Outlet />
            </OnlyLogged>
          </MantineRoute>
        }
      >
        <Route
          path="/"
          element={
            <SuspenseWrapper fallback={<ShellLoader />}>
              <StartPage />
            </SuspenseWrapper>
          }
        />

        <Route path="/project/:projectId" element={<CollabProjectLayout />}>
          <Route
            index
            element={
              <SuspenseWrapper fallback={<ShellLoader />}>
                <ProjectPage />
              </SuspenseWrapper>
            }
          />

          <Route
            path="editor/theme/:themeId"
            element={
              <SuspenseWrapper fallback={<ShellLoader />}>
                <ThemeEditorPage />
              </SuspenseWrapper>
            }
          />

          <Route
            path="page/:pageId"
            element={
              <SuspenseWrapper fallback={<EditorLoader />}>
                <PageEditorLayout />
              </SuspenseWrapper>
            }
          />
        </Route>

        <Route
          path="*"
          element={
            <SuspenseWrapper>
              <NotFound />
            </SuspenseWrapper>
          }
        />
      </Route>
    </Routes>
  );
}
