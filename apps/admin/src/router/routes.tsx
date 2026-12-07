import { Suspense, lazy } from "react";
import { Navigate, Route, Routes } from "react-router";
import { SimpleFallback } from "@mantinebuilder/shared/components";
import { useIsAdminAuthenticated } from "@/hooks/useAdminAuthCheck";
import { useAdminSetupStatus } from "@/hooks/useAdminSetupStatus";
import type { ReactNode } from "react";

// Lazy load ProviderMantine to defer Mantine loading
const ProviderMantine = lazy(() =>
  import("@providers/mantine/provider").then((m) => ({
    default: m.ProviderMantine,
  })),
);

// Auth pages
const AdminAuthLayout = lazy(() =>
  import("@features/auth/AdminAuthLayout").then((m) => ({
    default: m.AdminAuthLayout,
  })),
);
const AdminSetup = lazy(() =>
  import("@features/auth/AdminSetup").then((m) => ({
    default: m.AdminSetup,
  })),
);
const AdminSetupConfirm = lazy(() =>
  import("@features/auth/AdminSetupConfirm").then((m) => ({
    default: m.AdminSetupConfirm,
  })),
);
const AdminLogin = lazy(() =>
  import("@features/auth/AdminLogin").then((m) => ({
    default: m.AdminLogin,
  })),
);
const AdminForgotPassword = lazy(() =>
  import("@features/auth/AdminForgotPassword").then((m) => ({
    default: m.AdminForgotPassword,
  })),
);
const AdminResetPassword = lazy(() =>
  import("@features/auth/AdminResetPassword").then((m) => ({
    default: m.AdminResetPassword,
  })),
);

// Protected pages
const AdminShell = lazy(() =>
  import("@features/shell/AdminShell").then((m) => ({
    default: m.AdminShell,
  })),
);
const AdminDashboard = lazy(() =>
  import("@features/dashboard/AdminDashboard").then((m) => ({
    default: m.AdminDashboard,
  })),
);
const AdminUsers = lazy(() =>
  import("@features/users/AdminUsers").then((m) => ({
    default: m.AdminUsers,
  })),
);
const AdminUserDetail = lazy(() =>
  import("@features/users/AdminUserDetail").then((m) => ({
    default: m.AdminUserDetail,
  })),
);
const AdminProjects = lazy(() =>
  import("@features/projects/AdminProjects").then((m) => ({
    default: m.AdminProjects,
  })),
);
const AdminProjectDetail = lazy(() =>
  import("@features/projects/AdminProjectDetail").then((m) => ({
    default: m.AdminProjectDetail,
  })),
);
const AdminSessions = lazy(() =>
  import("@features/sessions/AdminSessions").then((m) => ({
    default: m.AdminSessions,
  })),
);
const AdminErrors = lazy(() =>
  import("@features/errors/AdminErrors").then((m) => ({
    default: m.AdminErrors,
  })),
);
const AdminReviews = lazy(() =>
  import("@features/reviews/AdminReviews").then((m) => ({
    default: m.AdminReviews,
  })),
);
const AdminSettings = lazy(() =>
  import("@features/settings/AdminSettings").then((m) => ({
    default: m.AdminSettings,
  })),
);
const AdminAiUsage = lazy(() =>
  import("@features/ai-usage/AdminAiUsage").then((m) => ({
    default: m.AdminAiUsage,
  })),
);
const AdminPlans = lazy(() =>
  import("@features/plans/AdminPlans").then((m) => ({
    default: m.AdminPlans,
  })),
);
const AdminWaitlist = lazy(() =>
  import("@features/waitlist/AdminWaitlist").then((m) => ({
    default: m.AdminWaitlist,
  })),
);

function MantineWrapper({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<SimpleFallback />}>
      <ProviderMantine>{children}</ProviderMantine>
    </Suspense>
  );
}

function SuspenseWrapper({ children }: { children: ReactNode }) {
  return <Suspense fallback={<SimpleFallback />}>{children}</Suspense>;
}

/**
 * Auth guard that redirects to login (or setup) if not authenticated
 */
function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useIsAdminAuthenticated();
  const { data: setupStatus, isLoading: setupLoading } = useAdminSetupStatus();

  if (isLoading || setupLoading) {
    return <SimpleFallback />;
  }

  // If no admin exists, redirect to setup
  if (setupStatus && !setupStatus.adminExists) {
    return <Navigate to="/setup" replace />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}

export function RoutesProvider() {
  return (
    <Routes>
      {/* Auth routes (public) */}
      <Route
        element={
          <MantineWrapper>
            <SuspenseWrapper>
              <AdminAuthLayout />
            </SuspenseWrapper>
          </MantineWrapper>
        }
      >
        <Route
          path="/setup"
          element={
            <SuspenseWrapper>
              <AdminSetup />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/setup/confirm"
          element={
            <SuspenseWrapper>
              <AdminSetupConfirm />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/login"
          element={
            <SuspenseWrapper>
              <AdminLogin />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/forgot-password"
          element={
            <SuspenseWrapper>
              <AdminForgotPassword />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/reset-password"
          element={
            <SuspenseWrapper>
              <AdminResetPassword />
            </SuspenseWrapper>
          }
        />
      </Route>

      {/* Protected routes */}
      <Route
        element={
          <MantineWrapper>
            <RequireAuth>
              <SuspenseWrapper>
                <AdminShell />
              </SuspenseWrapper>
            </RequireAuth>
          </MantineWrapper>
        }
      >
        <Route
          path="/"
          element={
            <SuspenseWrapper>
              <AdminDashboard />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/users"
          element={
            <SuspenseWrapper>
              <AdminUsers />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/users/:userId"
          element={
            <SuspenseWrapper>
              <AdminUserDetail />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/projects"
          element={
            <SuspenseWrapper>
              <AdminProjects />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/projects/:projectId"
          element={
            <SuspenseWrapper>
              <AdminProjectDetail />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/sessions"
          element={
            <SuspenseWrapper>
              <AdminSessions />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/errors"
          element={
            <SuspenseWrapper>
              <AdminErrors />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/reviews"
          element={
            <SuspenseWrapper>
              <AdminReviews />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/ai-usage"
          element={
            <SuspenseWrapper>
              <AdminAiUsage />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/plans"
          element={
            <SuspenseWrapper>
              <AdminPlans />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/waitlist"
          element={
            <SuspenseWrapper>
              <AdminWaitlist />
            </SuspenseWrapper>
          }
        />
        <Route
          path="/settings"
          element={
            <SuspenseWrapper>
              <AdminSettings />
            </SuspenseWrapper>
          }
        />
      </Route>

      {/* Fallback */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
