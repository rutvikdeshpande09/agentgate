import { z } from "zod";

const Env = z.object({
  LLM_PROVIDER: z.enum(["anthropic", "groq"]).default("anthropic"),
  ANTHROPIC_API_KEY: z.string().optional(),
  GROQ_API_KEY: z.string().optional(),
  AGENT_MODEL: z.string().default("claude-sonnet-5-5"),
  CLASSIFIER_MODEL: z.string().default("claude-haiku-5-5"),
});

/** Server-side only. Parsed lazily so importing this never throws in tests. */
export function env() {
  return Env.parse(process.env);
}
