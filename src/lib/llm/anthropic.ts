import Anthropic from "@anthropic-ai/sdk";
import type { ChatModel, CompleteArgs, Completion } from "./types";

// The installed Anthropic SDK does not accept `temperature` for these models, so determinism comes from the disk cache.
export function anthropicModel(apiKey: string): ChatModel {
  const client = new Anthropic({ apiKey });
  return {
    async complete(a: CompleteArgs): Promise<Completion> {
      const res = await client.messages.create({
        model: a.model,
        system: a.system,
        max_tokens: a.maxTokens ?? 1024,
        tools: a.tools?.map((t) => ({ name: t.name, description: t.description, input_schema: t.inputSchema as Anthropic.Tool.InputSchema })),
        messages: a.turns.map((t) => ({
          role: t.role,
          content: t.blocks.map((b) =>
            b.type === "text" ? { type: "text" as const, text: b.text }
            : b.type === "tool_use" ? { type: "tool_use" as const, id: b.id, name: b.name, input: b.input }
            : { type: "tool_result" as const, tool_use_id: b.toolUseId, content: b.content }),
        })),
      });
      let text = "";
      const toolCalls: Completion["toolCalls"] = [];
      for (const b of res.content) {
        if (b.type === "text") text += b.text;
        else if (b.type === "tool_use") toolCalls.push({ id: b.id, name: b.name, input: b.input as Record<string, unknown> });
      }
      return { text, toolCalls, usage: { inputTokens: res.usage.input_tokens, outputTokens: res.usage.output_tokens } };
    },
  };
}
