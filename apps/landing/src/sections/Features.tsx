import type { Messages } from "../i18n/messages";

interface FeaturesProps {
  copy: Messages["features"];
}

export function Features({ copy }: FeaturesProps) {
  return (
    <section id="features" className="section container" aria-labelledby="features-title">
      <header className="section-head">
        <h2 id="features-title">{copy.title}</h2>
        <p className="lead">{copy.lead}</p>
      </header>
      <ul className="feature-grid">
        {copy.items.map((item) => (
          <li key={item.title} className="card">
            <h3>{item.title}</h3>
            <p>{item.body}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
