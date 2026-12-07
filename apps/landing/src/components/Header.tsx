import { Link } from "react-router";
import { APP_URL } from "../lib/config";
import { Logo } from "./Logo";
import { rememberLang, type Lang } from "../i18n/language";
import type { Messages } from "../i18n/messages";

interface HeaderProps {
  lang: Lang;
  copy: Messages["nav"];
}

/** Site header: logo, section links, language switch and the app link. */
export function Header({ lang, copy }: HeaderProps) {
  return (
    <header className="site-header">
      <div className="container header-row">
        <Link to={lang === "es" ? "/es" : "/"} className="brand" aria-label="Mantine Builder">
          <Logo size={28} />
          <span>Mantine Builder</span>
        </Link>
        <nav aria-label="Main" className="nav-links">
          <a href="#features">{copy.features}</a>
          <a href="#how">{copy.how}</a>
          <a href="#pricing">{copy.pricing}</a>
          <a href="#faq">{copy.faq}</a>
        </nav>
        <div className="header-actions">
          <nav aria-label={copy.languageLabel} className="lang-switch">
            <Link
              to="/"
              aria-current={lang === "en" ? "true" : undefined}
              hrefLang="en"
              onClick={() => rememberLang("en")}
            >
              English
            </Link>
            <span aria-hidden="true">·</span>
            <Link
              to="/es"
              aria-current={lang === "es" ? "true" : undefined}
              hrefLang="es"
              onClick={() => rememberLang("es")}
            >
              Español
            </Link>
          </nav>
          <a className="btn btn-ghost" href={APP_URL}>
            {copy.open}
          </a>
        </div>
      </div>
    </header>
  );
}
