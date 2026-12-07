import { Suspense, lazy } from "react";
import { Route, Routes } from "react-router";
import { AuthSkeleton } from "@components/common/loader/AuthSkeleton";
import { SimpleFallback } from "@components/common/loader/SimpleFallback";

// Lazy load ProviderMantine to defer Mantine loading
const ProviderMantine = lazy(() =>
  import("@providers/mantine/provider").then((m) => ({ default: m.ProviderMantine })),
);

// Lazy loaded components for code splitting
const AuthLayout = lazy(() =>
  import("@features/auth/AuthLayout").then((m) => ({ default: m.AuthLayout })),
);
const AuthIndex = lazy(() =>
  import("@features/auth/AuthIndex").then((m) => ({ default: m.AuthIndex })),
);
const AuthEasyLogin = lazy(() =>
  import("@features/auth/AuthEasyLogin").then((m) => ({ default: m.AuthEasyLogin })),
);
const AuthNew = lazy(() => import("@features/auth/AuthNew").then((m) => ({ default: m.AuthNew })));
const AuthLogin = lazy(() =>
  import("@features/auth/AuthLogin").then((m) => ({ default: m.AuthLogin })),
);
const AuthForgotPassword = lazy(() =>
  import("@features/auth/AuthForgotPassword").then((m) => ({
    default: m.AuthForgotPassword,
  })),
);
const AuthResetPassword = lazy(() =>
  import("@features/auth/AuthResetPassword").then((m) => ({
    default: m.AuthResetPassword,
  })),
);
const AuthNewConfirm = lazy(() =>
  import("@features/auth/AuthNewConfirm").then((m) => ({ default: m.AuthNewConfirm })),
);
const TermsOrPrivacy = lazy(() =>
  import("@features/auth/TermsOrPrivacy").then((m) => ({ default: m.TermsOrPrivacy })),
);

function AuthLoader() {
  return <AuthSkeleton />;
}

function SuspenseWrapper({
  children,
  fallback,
}: {
  children: React.ReactNode;
  fallback?: React.ReactNode;
}) {
  return <Suspense fallback={fallback ?? <AuthLoader />}>{children}</Suspense>;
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

      <Route
        element={
          <MantineRoute>
            <SuspenseWrapper fallback={<SimpleFallback />}>
              <AuthLayout />
            </SuspenseWrapper>
          </MantineRoute>
        }
      >
        <Route
          path="/"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthIndex />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthIndex />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth/continue"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthEasyLogin />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth/new"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthNew />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth/login"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthLogin />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth/forgot-password"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthForgotPassword />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth/reset-password"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthResetPassword />
            </SuspenseWrapper>
          }
        />

        <Route
          path="/auth/new/confirm"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthNewConfirm />
            </SuspenseWrapper>
          }
        />
      </Route>

      {/* Fallback - redirect to auth index */}
      <Route
        path="*"
        element={
          <MantineRoute fallback={<AuthLoader />}>
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthLayout />
            </SuspenseWrapper>
          </MantineRoute>
        }
      >
        <Route
          path="*"
          element={
            <SuspenseWrapper fallback={<AuthLoader />}>
              <AuthIndex />
            </SuspenseWrapper>
          }
        />
      </Route>
    </Routes>
  );
}
