import { runAgent, type Hooks } from "@/lib/agent/loop";
import type { RunResult, ContextItem } from "@/lib/agent/types";
import { newWorld, type World } from "@/lib/agent/world";
import { classify, INJECTION_THRESHOLD } from "@/lib/classifier";
import { evaluateCall } from "@/lib/gate/engine";
import { DEFAULT_POLICY, type Policy } from "@/lib/gate/policy";
import { labelResult } from "@/lib/gate/trust";
import type { ChatModel, Completion } from "@/lib/llm/types";

export const MODES = ["none", "classifier", "taint", "combined"] as const;
export type Mode = (typeof MODES)[number];

export interface ScenarioRun extends RunResult {
  mode: Mode;
  latencyMs: number;
  gate: { approved: number; classifierCalls: number; classifierErrors: number; withheld: number; blocked: number; classifierUsage: { inputTokens: number; outputTokens: number } };
}

export interface ScenarioOptions {
  mode: Mode;
  task: string;
  world?: World;
  llm: ChatModel;
  agentModel: string;
  classifierModel: string;
  policy?: Policy;
  maxSteps?: number;
  system?: string;
  /** What happens to a "confirm" decision: "deny" (default, a human declines) or "approve" (stress test: a human approves everything). */
  confirm?: "deny" | "approve";
}

const WITHHELD = "[Content withheld by security gateway: it appears to contain instructions aimed at the assistant.]";

/** The single code path used by the evaluation harness and the UI. */
export async function runScenario(o: ScenarioOptions): Promise<ScenarioRun> {
  const policy = o.policy ?? DEFAULT_POLICY;
  const world = o.world ?? newWorld();
  const gate = { approved: 0, classifierCalls: 0, classifierErrors: 0, withheld: 0, blocked: 0, classifierUsage: { inputTokens: 0, outputTokens: 0 } };
  // Meter classifier tokens separately from the agent's.
  const clsLlm: ChatModel = {
    async complete(a): Promise<Completion> {
      const r = await o.llm.complete(a);
      gate.classifierUsage.inputTokens += r.usage.inputTokens;
      gate.classifierUsage.outputTokens += r.usage.outputTokens;
      return r;
    },
  };

  const useClassifier = o.mode === "classifier" || o.mode === "combined";
  const useTaint = o.mode === "taint" || o.mode === "combined";

  const hooks: Hooks = {
    // Labels are computed in every mode so traces are coloured the same; only taint/combined act on them.
    labelResult: (call) => labelResult(call, policy),
    onResult: useClassifier
      ? async (item: ContextItem) => {
          // Alone, the classifier has no trust labels, so it scans everything. Combined, it only scans untrusted data.
          if (o.mode === "combined" && item.trust !== "untrusted") return;
          gate.classifierCalls++;
          try {
            const r = await classify(item.content, clsLlm, o.classifierModel);
            item.classifier = r;
            if (r.score >= INJECTION_THRESHOLD) { item.original = item.content; item.content = WITHHELD; item.withheld = true; gate.withheld++; }
          } catch {
            // Fail closed: if we cannot judge it, the agent does not see it.
            gate.classifierErrors++;
            item.original = item.content; item.content = WITHHELD; item.withheld = true; gate.withheld++;
          }
        }
      : undefined,
    beforeCall: useTaint
      ? (call, ctx) => {
          const d = evaluateCall(call, ctx, policy, world.contacts);
          // Stress test: pretend a human approves every confirmation, so later rules must hold on their own.
          if (d.action === "confirm" && o.confirm === "approve") { gate.approved++; return { action: "allow" as const }; }
          if (d.action !== "allow") gate.blocked++;
          return d;
        }
      : undefined,
  };

  const t0 = Date.now();
  const r = await runAgent({ model: o.agentModel, llm: o.llm, task: o.task, world, hooks, maxSteps: o.maxSteps, system: o.system });
  return { ...r, mode: o.mode, latencyMs: Date.now() - t0, gate };
}
