import { APP_URL, DOCS_URL } from "../lib/config";
import { Logo } from "../components/Logo";
import type { Messages } from "../i18n/messages";

interface FooterProps {
  copy: Messages["footer"];
  cta: Messages["cta"];
  nav: Messages["nav"];
}

const YEAR = new Date().getFullYear();

/** Closing call to action and the site footer. Legal pages live in the app. */
export function Footer({ copy, cta, nav }: FooterProps) {
  return (
    <>
      <section className="cta-band" aria-labelledby="cta-title">
        <div className="container cta-inner">
          <div>
            <h2 id="cta-title">{cta.title}</h2>
            <p className="lead">{cta.body}</p>
          </div>
          <a className="btn btn-primary btn-lg" href={APP_URL}>
            {cta.button}
          </a>
        </div>
      </section>

      <footer className="site-footer">
        <div className="container footer-grid">
          <div className="footer-brand">
            <span className="brand">
              <Logo size={24} />
              <span>Mantine Builder</span>
            </span>
            <p className="muted small">
              © {YEAR} Mantine Builder. {copy.rights}
            </p>
          </div>
          <nav aria-label={copy.product} className="footer-links">
            <h2 className="footer-heading">{copy.product}</h2>
            <a href="#features">{nav.features}</a>
            <a href="#pricing">{nav.pricing}</a>
            <a href="#faq">{nav.faq}</a>
            <a href={DOCS_URL}>{copy.docs}</a>
            <a href={APP_URL}>{copy.open}</a>
          </nav>
          <nav aria-label={copy.legal} className="footer-links">
            <h2 className="footer-heading">{copy.legal}</h2>
            <a href={`${APP_URL}/terms`}>{copy.terms}</a>
            <a href={`${APP_URL}/privacy`}>{copy.privacy}</a>
          </nav>
        </div>
      </footer>
    </>
  );
}
