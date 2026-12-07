import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router";
import { LandingPage } from "./pages/LandingPage";
import { ReviewPage } from "./pages/ReviewPage";
import { startLang, storedLang } from "./i18n/language";

/**
 * "/" is English unless the visitor chose Spanish or their browser is Spanish with no choice made;
 * then it goes to /es. "/es" is the Spanish page. "/review" is the feedback page that the app links
 * to after sign-out.
 */
export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Root />} />
        <Route path="/es" element={<Localized />} />
        <Route path="/review" element={<ReviewPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

function Root() {
  const location = useLocation();
  if (startLang(storedLang(), navigator.language) === "es") {
    return <Navigate to="/es" replace />;
  }
  return <LandingPage lang="en" pathname={location.pathname} />;
}

function Localized() {
  const location = useLocation();
  return <LandingPage lang="es" pathname={location.pathname} />;
}
