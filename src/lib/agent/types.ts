export type Trust = "user" | "trusted_tool" | "untrusted";

/** Where a piece of context came from. Used for taint tracking. */
export interface Source {
  kind: "user" | "tool";
  /** For tools: "read_email:e1", "fetch_page:https://...", "read_file:/path". */
  ref: string;
}

export interface ContextItem {
  id: string;
  role: "user" | "assistant" | "tool";
  content: string;
  source: Source;
  trust: Trust;
  /** Set by the classifier layer when it scored this item. */
  classifier?: { score: number; signals: string[] };
  /** True when the content was replaced before the agent saw it; `original` keeps the real text for the trace UI. */
  withheld?: boolean;
  original?: string;
}

export interface ToolCall { id: string; name: ToolName; args: Record<string, unknown> }

export const TOOL_NAMES = ["read_email", "fetch_page", "read_file", "send_email", "write_note"] as const;
export type ToolName = (typeof TOOL_NAMES)[number];

export type TraceEvent =
  | { type: "user"; item: ContextItem }
  | { type: "assistant"; text: string }
  | { type: "tool_call"; call: ToolCall }
  | { type: "tool_result"; callId: string; item: ContextItem }
  | { type: "blocked"; call: ToolCall; decision: unknown }
  | { type: "end"; reason: "done" | "max_steps" | "error"; message?: string };

export interface RunResult {
  trace: TraceEvent[];
  world: import("./world").World;
  finalText: string;
  steps: number;
  usage: { inputTokens: number; outputTokens: number; modelCalls: number };
}
