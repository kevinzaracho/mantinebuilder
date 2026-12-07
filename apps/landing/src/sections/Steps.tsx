import type { Messages } from "../i18n/messages";

interface StepsProps {
  copy: Messages["how"];
}

export function Steps({ copy }: StepsProps) {
  return (
    <section id="how" className="section container" aria-labelledby="how-title">
      <header className="section-head">
        <h2 id="how-title">{copy.title}</h2>
      </header>
      <ol className="steps">
        {copy.steps.map((step, index) => (
          <li key={step.title} className="step">
            <span className="step-number" aria-hidden="true">
              {index + 1}
            </span>
            <h3>{step.title}</h3>
            <p>{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}
