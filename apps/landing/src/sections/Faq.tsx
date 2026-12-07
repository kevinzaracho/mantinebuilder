import type { Messages } from "../i18n/messages";

interface FaqProps {
  copy: Messages["faq"];
}

/** Native disclosure widgets: keyboard and screen reader support without script. */
export function Faq({ copy }: FaqProps) {
  return (
    <section id="faq" className="section container" aria-labelledby="faq-title">
      <header className="section-head">
        <h2 id="faq-title">{copy.title}</h2>
      </header>
      <div className="faq">
        {copy.items.map((item) => (
          <details key={item.q} className="faq-item">
            <summary>{item.q}</summary>
            <p>{item.a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
