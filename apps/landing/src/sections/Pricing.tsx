import { APP_URL } from "../lib/config";
import type { Messages } from "../i18n/messages";
import { WaitlistForm } from "../components/WaitlistForm";

interface PricingProps {
  copy: Messages["pricing"];
}

/**
 * Free to start, Pro as a waitlist. The Pro card points to the waitlist form, which posts the email
 * to the API with the source "landing-pricing".
 */
export function Pricing({ copy }: PricingProps) {
  return (
    <section id="pricing" className="section container" aria-labelledby="pricing-title">
      <header className="section-head">
        <h2 id="pricing-title">{copy.title}</h2>
        <p className="lead">{copy.lead}</p>
      </header>

      <div className="plan-grid">
        <article className="card plan" aria-labelledby="plan-free">
          <h3 id="plan-free">{copy.free.name}</h3>
          <p className="price">
            <span className="price-amount">{copy.free.price}</span>
            <span className="muted"> {copy.free.period}</span>
          </p>
          <p className="muted">{copy.free.description}</p>
          <ul className="check-list">
            {copy.free.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <a className="btn btn-ghost btn-block" href={APP_URL}>
            {copy.free.cta}
          </a>
        </article>

        <article className="card plan plan-pro" aria-labelledby="plan-pro">
          <div className="plan-head">
            <h3 id="plan-pro">{copy.pro.name}</h3>
            <span className="badge">{copy.pro.badge}</span>
          </div>
          <p className="price">
            <span className="price-amount">{copy.pro.price}</span>
          </p>
          <p className="muted">{copy.pro.description}</p>
          <ul className="check-list">
            {copy.pro.items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <a className="btn btn-primary btn-block" href="#pro-waitlist">
            {copy.pro.cta}
          </a>
        </article>
      </div>

      <div id="pro-waitlist" className="waitlist-panel card">
        <WaitlistForm copy={copy.waitlist} source="landing-pricing" />
      </div>
      <p className="muted small">{copy.limitsNote}</p>
    </section>
  );
}
