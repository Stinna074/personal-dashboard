import "server-only";
import Anthropic from "@anthropic-ai/sdk";

// Claude model used for the assistant, morning brief and weekly review.
// Change it with ANTHROPIC_MODEL in .env.local if you like.
export const AI_MODEL = process.env.ANTHROPIC_MODEL?.trim() || "claude-opus-5-5";

export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY?.trim());
}

let client: Anthropic | null = null;
export function ai(): Anthropic {
  client ??= new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY?.trim() });
  return client;
}

// When the model declines a request for safety reasons, the API can re-run it on a
// fallback model. Only these models support the "default" fallback route.
const FALLBACK_MODELS = ["claude-opus-5-5", "claude-opus-5", "claude-fable-5-2", "claude-fable-5-1", "claude-sonnet-5-5"];

export function fallbackParams(): { betas?: Anthropic.Beta.AnthropicBeta[]; fallbacks?: "default" } {
  return FALLBACK_MODELS.includes(AI_MODEL) ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" } : {};
}

/** A short, human message for an error from the Claude API. */
export function aiErrorMessage(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return "Claude refused the API key. Check ANTHROPIC_API_KEY in .env.local.";
  if (err instanceof Anthropic.PermissionDeniedError) return "This API key has no access to the model. Check your Anthropic Console account.";
  if (err instanceof Anthropic.NotFoundError) return `The model "${AI_MODEL}" was not found. Check ANTHROPIC_MODEL in .env.local.`;
  if (err instanceof Anthropic.RateLimitError) return "Claude is rate limited right now. Try again in a minute.";
  if (err instanceof Anthropic.BadRequestError) return /credit balance/i.test(err.message) ? "Your Anthropic credit balance is too low. Add credits in the Anthropic Console." : `Claude could not handle the request: ${err.message.slice(0, 200)}`;
  if (err instanceof Anthropic.APIConnectionError) return "Could not reach Claude. Check your internet connection.";
  if (err instanceof Anthropic.APIError) return `Claude error (${err.status ?? "?"}). Try again.`;
  return err instanceof Error ? err.message.slice(0, 200) : "Something went wrong.";
}

export function textOf(content: Anthropic.Beta.BetaContentBlock[]): string {
  return content
    .filter((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")
    .map((b) => b.text)
    .join("")
    .trim();
}
