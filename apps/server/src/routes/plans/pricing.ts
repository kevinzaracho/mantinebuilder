/**
 * Anthropic list prices in USD per million tokens, for the admin cost estimate only. Billing
 * happens at Anthropic. Checked against the Claude API pricing table on 2026-10-06: update this
 * table when the price list changes. Haiku 5.5 charges more above 100K-token prompts; the estimate
 * uses the base rate.
 */
export const PRICES_AS_OF = "2026-10-06";

export interface ModelPrice {
  inputPerMTok: number;
  outputPerMTok: number;
}

export const MODEL_PRICES_USD_PER_MTOK: Readonly<Record<string, ModelPrice>> = {
  "claude-fable-5-1": { inputPerMTok: 10, outputPerMTok: 50 },
  "claude-fable-5": { inputPerMTok: 10, outputPerMTok: 50 },
  "claude-opus-5-5": { inputPerMTok: 4, outputPerMTok: 20 },
  "claude-opus-5": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-opus-4-8": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-opus-4-7": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-opus-4-6": { inputPerMTok: 5, outputPerMTok: 25 },
  "claude-sonnet-5-5": { inputPerMTok: 2, outputPerMTok: 10 },
  "claude-sonnet-5": { inputPerMTok: 2, outputPerMTok: 10 },
  "claude-sonnet-4-6": { inputPerMTok: 3, outputPerMTok: 15 },
  "claude-haiku-5-5": { inputPerMTok: 0.1, outputPerMTok: 0.5 },
  "claude-haiku-4-5": { inputPerMTok: 1, outputPerMTok: 5 },
};

/** Price of a model ID, or null when the table does not know it. */
export function priceFor(model: string): ModelPrice | null {
  return Object.hasOwn(MODEL_PRICES_USD_PER_MTOK, model)
    ? (MODEL_PRICES_USD_PER_MTOK[model] ?? null)
    : null;
}

/**
 * Estimated cost of token counts at a price, rounded to micro-dollars. Null when there is no price.
 * AiUsage keeps no model per row, so the admin view prices every row at the configured model.
 */
export function estimateCostUsd(
  tokens: { inputTokens: number; outputTokens: number },
  price: ModelPrice | null,
): number | null {
  if (!price) return null;
  const usd =
    (tokens.inputTokens * price.inputPerMTok + tokens.outputTokens * price.outputPerMTok) /
    1_000_000;
  return Math.round(usd * 1_000_000) / 1_000_000;
}
