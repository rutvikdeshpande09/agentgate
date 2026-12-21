export type Block =
  | { type: "text"; text: string }
  | { type: "tool_use"; id: string; name: string; input: Record<string, unknown>; /** Provider-specific data that must be echoed back (e.g. Gemini thought signatures). */ extra?: unknown }
  | { type: "tool_result"; toolUseId: string; content: string };

export interface Turn { role: "user" | "assistant"; blocks: Block[] }

export interface ToolDef { name: string; description: string; inputSchema: Record<string, unknown> }

export interface CompleteArgs {
  model: string;
  system: string;
  turns: Turn[];
  tools?: ToolDef[];
  temperature?: number;
  maxTokens?: number;
}

export interface Completion {
  text: string;
  toolCalls: { id: string; name: string; input: Record<string, unknown>; extra?: unknown }[];
  usage: { inputTokens: number; outputTokens: number };
}

/** One interface for every provider, so the agent, classifier and eval share a code path. */
export interface ChatModel { complete(args: CompleteArgs): Promise<Completion> }
