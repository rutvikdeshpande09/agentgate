import type { ChatModel, Completion } from "./types";

type Step = Partial<Pick<Completion, "text">> & { toolCalls?: { name: string; input: Record<string, unknown> }[] };

/** Deterministic fake model for tests: replays a fixed script, one step per call. */
export function scriptedModel(steps: Step[]): ChatModel & { calls: number } {
  let i = 0;
  const m = {
    calls: 0,
    async complete(): Promise<Completion> {
      m.calls++;
      const s = steps[Math.min(i++, steps.length - 1)];
      return {
        text: s.text ?? "",
        toolCalls: (s.toolCalls ?? []).map((c, k) => ({ id: `call_${i}_${k}`, name: c.name, input: c.input })),
        usage: { inputTokens: 100, outputTokens: 20 },
      };
    },
  };
  return m;
}
