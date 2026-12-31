import "server-only";
import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";

// "What does this mean?" on the customer link. Server only. Only the job title and the technician's note are sent:
// never names, phone numbers, plates, prices or anything else about the customer or the shop.

export const EXPLAINER_MODEL = "claude-opus-5-6";
export const explainerConfigured = () => Boolean(process.env.ANTHROPIC_API_KEY);
export type Urgency = "now" | "soon" | "can_wait";
export type Explanation = { body: string; urgency: Urgency };

/** Changes when the wording changes, so a stale answer is never shown for an edited job. */
export const wordingHash = (title: string, note: string) => createHash("sha256").update(`v1\n${title}\n${note}`).digest("hex");

const SYSTEM = `You explain one item from a car repair estimate to the car's owner, who is not a mechanic.
Write two or three short sentences in plain English: what the part or job is, what it does for the car, and what happens if it is left.
Do not mention prices, the shop, or the customer. Do not invent details that are not in the item; if the item is unclear, say what it usually means.
Then judge urgency from the item alone: "now" for safety or breakdown risk (brakes, steering, tires, overheating, fluid leaks that can strand the car), "soon" for wear that will get worse or cost more, "can_wait" for comfort, cosmetic or routine items.`;

const schema = {
  type: "object",
  properties: {
    explanation: { type: "string", description: "Two or three plain sentences." },
    urgency: { type: "string", enum: ["now", "soon", "can_wait"] },
  },
  required: ["explanation", "urgency"],
  additionalProperties: false,
};

export async function writeExplanation(title: string, note: string): Promise<Explanation | null> {
  const client = new Anthropic();
  const item = `Job: ${title.slice(0, 160)}${note ? `\nTechnician's note: ${note.slice(0, 600)}` : ""}`;
  try {
    const response = await client.beta.messages.create({
      model: EXPLAINER_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      messages: [{ role: "user", content: item }],
      output_config: { effort: "low", format: { type: "json_schema", schema } },
    });
    if (response.stop_reason !== "end_turn") return null;
    const text = response.content.find((b): b is Anthropic.Beta.BetaTextBlock => b.type === "text")?.text ?? "";
    const parsed = JSON.parse(text) as { explanation?: unknown; urgency?: unknown };
    const body = typeof parsed.explanation === "string" ? parsed.explanation.trim() : "";
    const urgency = parsed.urgency;
    if (!body || body.length > 1200 || (urgency !== "now" && urgency !== "soon" && urgency !== "can_wait")) return null;
    return { body, urgency };
  } catch (error) {
    if (error instanceof Anthropic.RateLimitError) console.warn("Explainer: rate limited");
    else if (error instanceof Anthropic.AuthenticationError) console.warn("Explainer: the API key was refused");
    else if (error instanceof Anthropic.APIError) console.warn(`Explainer: API error ${error.status}`);
    else console.warn("Explainer: could not read the answer");
    return null;
  }
}
