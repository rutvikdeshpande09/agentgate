import { env } from "@/lib/env";
import type { ChatModel } from "./types";
import { anthropicModel } from "./anthropic";
import { openAiCompatModel } from "./openai-compat";

export function getModel(): ChatModel {
  const e = env();
  if (e.LLM_PROVIDER === "groq") {
    if (!e.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set");
    return openAiCompatModel(e.GROQ_API_KEY);
  }
  if (!e.ANTHROPIC_API_KEY) throw new Error("ANTHROPIC_API_KEY is not set");
  return anthropicModel(e.ANTHROPIC_API_KEY);
}
export type { ChatModel } from "./types";
