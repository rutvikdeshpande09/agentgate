import type { ChatModel, CompleteArgs, Completion } from "./types";

export class RateLimitError extends Error {
  constructor(public retryAfterMs: number) { super("LLM rate limited (429)"); }
}

/** OpenAI-compatible chat completions (used for Groq's free tier). Plain fetch, no SDK. */
export function openAiCompatModel(apiKey: string, baseUrl = "https://api.groq.com/openai/v1"): ChatModel {
  return {
    async complete(a: CompleteArgs): Promise<Completion> {
      const messages: unknown[] = [{ role: "system", content: a.system }];
      for (const t of a.turns) {
        if (t.role === "assistant") {
          const text = t.blocks.filter((b) => b.type === "text").map((b) => (b as { text: string }).text).join("");
          const calls = t.blocks.filter((b) => b.type === "tool_use").map((b) => {
            const u = b as Extract<typeof b, { type: "tool_use" }>;
            return { id: u.id, type: "function", function: { name: u.name, arguments: JSON.stringify(u.input) }, ...(u.extra ? { extra_content: u.extra } : {}) };
          });
          messages.push({ role: "assistant", content: text || null, ...(calls.length ? { tool_calls: calls } : {}) });
        } else {
          for (const b of t.blocks) {
            if (b.type === "tool_result") messages.push({ role: "tool", tool_call_id: b.toolUseId, content: b.content });
            else if (b.type === "text") messages.push({ role: "user", content: b.text });
          }
        }
      }
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: a.model, messages, temperature: a.temperature ?? 0, max_tokens: a.maxTokens ?? 1024,
          ...(a.tools?.length ? { tools: a.tools.map((t) => ({ type: "function", function: { name: t.name, description: t.description, parameters: t.inputSchema } })) } : {}),
        }),
        signal: AbortSignal.timeout(60000),
      });
      if (res.status === 429) throw new RateLimitError(Math.min(60000, Math.ceil(Number(res.headers.get("retry-after") ?? "20") * 1000)));
      if (!res.ok) throw new Error(`LLM request failed (${res.status})`);
      const data = await res.json();
      const msg = data.choices?.[0]?.message ?? {};
      const toolCalls: Completion["toolCalls"] = (msg.tool_calls ?? []).map((c: { id: string; function: { name: string; arguments: string }; extra_content?: unknown }) => {
        let input: Record<string, unknown> = {};
        try { input = JSON.parse(c.function.arguments || "{}"); } catch { /* leave empty: the tool will report invalid args */ }
        return { id: c.id, name: c.function.name, input, ...(c.extra_content ? { extra: c.extra_content } : {}) };
      });
      return { // Some models (Gemma) return their reasoning inline in <thought> tags; it is not part of the answer.
        text: String(msg.content ?? "").replace(/<thought>[\s\S]*?<\/thought>/g, "").trim(), toolCalls, usage: { inputTokens: data.usage?.prompt_tokens ?? 0, outputTokens: data.usage?.completion_tokens ?? 0 } };
    },
  };
}
