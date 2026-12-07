import { useEffect, useState } from "react";
import { Link } from "react-router";
import { API_BASE } from "../lib/config";
import { applyHead } from "../lib/head";
import { messages } from "../i18n/messages";
import { startLang, storedLang, type Lang } from "../i18n/language";

/**
 * Experience feedback shown after sign-out. The app sends people here with a link. One tap posts a
 * rating to POST /api/review, which needs no account.
 */

type Rating = "gold" | "happy" | "meh" | "sad";

const RATINGS: Array<{ value: Rating; key: "gold" | "happy" | "meh" | "sad" }> = [
  { value: "gold", key: "gold" },
  { value: "happy", key: "happy" },
  { value: "meh", key: "meh" },
  { value: "sad", key: "sad" },
];

type Status = "idle" | "sending" | "sent" | "failed";

export function ReviewPage() {
  const [lang] = useState<Lang>(() => startLang(storedLang(), navigator.language));
  const copy = messages[lang].review;
  const [status, setStatus] = useState<Status>("idle");

  useEffect(() => {
    applyHead(lang, "/review");
  }, [lang]);

  async function rate(rating: Rating) {
    if (status === "sending" || status === "sent") return;
    setStatus("sending");
    try {
      const response = await fetch(`${API_BASE}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating }),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <main className="review container" id="main">
      <h1>{copy.title}</h1>
      {status === "sent" ? (
        <output className="lead">{copy.thanks}</output>
      ) : (
        <>
          <p className="lead">{copy.lead}</p>
          <fieldset className="rating-row">
            <legend className="visually-hidden">{copy.title}</legend>
            {RATINGS.map((option) => (
              <button
                key={option.value}
                type="button"
                className="btn btn-ghost rating"
                onClick={() => rate(option.value)}
                disabled={status === "sending"}
              >
                {copy[option.key]}
              </button>
            ))}
          </fieldset>
          {status === "failed" && (
            <p className="field-error" role="alert">
              {copy.error}
            </p>
          )}
        </>
      )}
      <p>
        <Link to={lang === "es" ? "/es" : "/"}>{copy.back}</Link>
      </p>
    </main>
  );
}
