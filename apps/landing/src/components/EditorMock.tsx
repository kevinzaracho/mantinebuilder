import type { Messages } from "../i18n/messages";

/**
 * A drawing of the page editor for the hero. Plain markup and CSS, no images, so it costs nothing to
 * load. The drawing is decorative; the figure's label is what a screen reader gets.
 */

interface EditorMockProps {
  copy: Messages["hero"]["mock"];
}

export function EditorMock({ copy }: EditorMockProps) {
  return (
    <figure className="editor-mock" aria-label={copy.label}>
      <div className="mock-bar">
        <span className="dot" />
        <span className="dot" />
        <span className="dot" />
        <span className="mock-title">{copy.title}</span>
      </div>
      <div className="mock-body">
        <aside className="mock-layers" aria-hidden="true">
          <span className="layer layer-active">Hero</span>
          <span className="layer">Features</span>
          <span className="layer">Pricing</span>
          <span className="layer">FAQ</span>
          <span className="layer">Footer</span>
        </aside>
        <div className="mock-canvas" aria-hidden="true">
          <div className="mock-hero">
            <span className="mock-eyebrow">{copy.eyebrow}</span>
            <span className="mock-h1">{copy.headline}</span>
            <span className="mock-p" />
            <span className="mock-p mock-p-short" />
            <span className="mock-cta">{copy.cta}</span>
          </div>
          <div className="mock-cards">
            <span className="mock-card" />
            <span className="mock-card" />
            <span className="mock-card" />
          </div>
        </div>
        <aside className="mock-ai" aria-hidden="true">
          <p className="ai-prompt">{copy.prompt}</p>
          <p className="ai-reply">{copy.reply}</p>
          <span className="ai-chip">{copy.undo}</span>
        </aside>
      </div>
      <div className="mock-swatches" aria-hidden="true">
        <span style={{ background: "#e8590c" }} />
        <span style={{ background: "#2b8a3e" }} />
        <span style={{ background: "#1c7ed6" }} />
        <span style={{ background: "#868e96" }} />
        <span style={{ background: "#f1f3f5" }} />
      </div>
    </figure>
  );
}
