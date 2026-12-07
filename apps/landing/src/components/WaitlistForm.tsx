import { useId, useState, type FormEvent } from "react";
import { API_BASE } from "../lib/config";
import type { Messages } from "../i18n/messages";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Status = "idle" | "saving" | "joined" | "failed";

interface WaitlistFormProps {
  copy: Messages["pricing"]["waitlist"];
  /** The waitlist source sent to the API, e.g. "landing-pricing". */
  source: string;
}

/**
 * Email field for the Pro waitlist. POST /api/plans/waitlist answers the same way for new and known
 * emails, so the form does not reveal who has joined.
 */
export function WaitlistForm({ copy, source }: WaitlistFormProps) {
  const inputId = useId();
  const errorId = useId();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const value = email.trim();
    if (!EMAIL_PATTERN.test(value)) {
      setError(copy.invalid);
      return;
    }
    setError(null);
    setStatus("saving");
    try {
      const response = await fetch(`${API_BASE}/plans/waitlist`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: value, source }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setStatus("joined");
    } catch {
      setStatus("failed");
    }
  }

  if (status === "joined") {
    return <output className="waitlist-done">{copy.joined}</output>;
  }

  return (
    <form className="waitlist-form" onSubmit={submit} noValidate>
      <p className="waitlist-heading">{copy.heading}</p>
      <div className="waitlist-row">
        <label htmlFor={inputId} className="visually-hidden">
          {copy.emailLabel}
        </label>
        <input
          id={inputId}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          value={email}
          onChange={(event) => setEmail(event.currentTarget.value)}
          aria-invalid={error ? "true" : undefined}
          aria-describedby={error ? errorId : undefined}
          className="text-input"
        />
        <button type="submit" className="btn btn-primary" disabled={status === "saving"}>
          {copy.submit}
        </button>
      </div>
      {error && (
        <p id={errorId} className="field-error" role="alert">
          {error}
        </p>
      )}
      {status === "failed" && (
        <p className="field-error" role="alert">
          {copy.failed}
        </p>
      )}
    </form>
  );
}
