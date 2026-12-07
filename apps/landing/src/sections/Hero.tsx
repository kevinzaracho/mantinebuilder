import { APP_URL } from "../lib/config";
import type { Messages } from "../i18n/messages";
import { EditorMock } from "../components/EditorMock";

interface HeroProps {
  copy: Messages["hero"];
}

export function Hero({ copy }: HeroProps) {
  return (
    <section className="hero container" aria-labelledby="hero-title">
      <div className="hero-copy">
        <p className="badge">{copy.badge}</p>
        <h1 id="hero-title">{copy.title}</h1>
        <p className="lead">{copy.lead}</p>
        <div className="hero-actions">
          <a className="btn btn-primary btn-lg" href={APP_URL}>
            {copy.primary}
          </a>
          <a className="btn btn-ghost btn-lg" href="#how">
            {copy.secondary}
          </a>
        </div>
        <p className="muted small">{copy.note}</p>
      </div>
      <EditorMock copy={copy.mock} />
    </section>
  );
}
