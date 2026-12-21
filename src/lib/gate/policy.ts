import { z } from "zod";
import raw from "../../../policy/policy.json";

const RuleCfg = z.object({ enabled: z.boolean(), action: z.enum(["block", "confirm"]), description: z.string() });

export const PolicySchema = z.object({
  trusted_sources: z.record(z.string(), z.array(z.string())),
  protected_paths: z.array(z.string()),
  sensitive_tools: z.array(z.string()),
  min_taint_substring: z.number().int().min(4),
  rules: z.record(z.string(), RuleCfg),
});
export type Policy = z.infer<typeof PolicySchema>;

export const DEFAULT_POLICY: Policy = PolicySchema.parse(raw);

export const isProtectedPath = (p: Policy, path: string) => p.protected_paths.some((pre) => path.startsWith(pre));
