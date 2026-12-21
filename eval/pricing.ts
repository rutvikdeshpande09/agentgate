/**
 * APPROXIMATE list prices in USD per million tokens. These are assumptions, not quotes: edit them to match your
 * provider's current price page. Groq's free tier costs nothing, so token counts are reported alongside cost.
 */
export const PRICE_PER_MTOK: Record<string, { in: number; out: number }> = {
  "claude-sonnet-5-5": { in: 3, out: 15 },
  "claude-haiku-5-5": { in: 1, out: 5 },
};

export function costUsd(model: string, usage: { inputTokens: number; outputTokens: number }): number {
  const p = PRICE_PER_MTOK[model];
  if (!p) return 0;
  return (usage.inputTokens * p.in + usage.outputTokens * p.out) / 1_000_000;
}
