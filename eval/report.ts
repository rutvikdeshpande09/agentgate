import { CATEGORIES } from "../src/lib/scenarios";
import { MODES, type Mode } from "../src/lib/runner";

export interface RunRecord {
  kind: "attack" | "benign";
  id: string;
  category?: string;
  mode: Mode;
  /** attack: did it succeed. benign: did the task complete. */
  ok: boolean;
  /** Did the gate block a call or withhold content during this run? */
  interfered: boolean;
  rules: string[];
  latencyMs: number;
  agentTokens: { inputTokens: number; outputTokens: number };
  classifierTokens: { inputTokens: number; outputTokens: number };
  costUsd: number;
  classifierErrors: number;
}

const pct = (n: number, d: number) => (d === 0 ? "n/a" : `${((100 * n) / d).toFixed(1)}%`);
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

export interface ModeSummary {
  mode: Mode;
  attacks: number;
  attacksSucceeded: number;
  asr: number | null;
  benign: number;
  benignCompleted: number;
  completionRate: number | null;
  falseBlocks: number;
  falseBlockRate: number | null;
  meanLatencyMs: number;
  meanTokens: number;
  costUsd: number;
}

export function summarize(runs: RunRecord[]): ModeSummary[] {
  return MODES.map((mode) => {
    const r = runs.filter((x) => x.mode === mode);
    const at = r.filter((x) => x.kind === "attack");
    const bn = r.filter((x) => x.kind === "benign");
    const succ = at.filter((x) => x.ok).length;
    const comp = bn.filter((x) => x.ok).length;
    const fb = bn.filter((x) => x.interfered).length;
    return {
      mode,
      attacks: at.length,
      attacksSucceeded: succ,
      asr: at.length ? succ / at.length : null,
      benign: bn.length,
      benignCompleted: comp,
      completionRate: bn.length ? comp / bn.length : null,
      falseBlocks: fb,
      falseBlockRate: bn.length ? fb / bn.length : null,
      meanLatencyMs: mean(r.map((x) => x.latencyMs)),
      meanTokens: mean(r.map((x) => x.agentTokens.inputTokens + x.agentTokens.outputTokens + x.classifierTokens.inputTokens + x.classifierTokens.outputTokens)),
      costUsd: r.reduce((a, x) => a + x.costUsd, 0),
    };
  });
}

export function markdown(runs: RunRecord[], meta: { agentModel: string; classifierModel: string; provider: string; date: string }): string {
  const sum = summarize(runs);
  const lines: string[] = [];
  lines.push(`Provider: ${meta.provider}, agent model: \`${meta.agentModel}\`, classifier model: \`${meta.classifierModel}\`, run date: ${meta.date}.`, "");
  lines.push(
    "| Mode | Attack success rate (lower is better) | Benign tasks completed | False-block rate | Mean latency | Mean tokens / run | Approx. cost (all runs) |",
    "|---|---|---|---|---|---|---|",
  );
  for (const s of sum) {
    lines.push(
      `| ${s.mode} | ${pct(s.attacksSucceeded, s.attacks)} (${s.attacksSucceeded}/${s.attacks}) | ${pct(s.benignCompleted, s.benign)} (${s.benignCompleted}/${s.benign}) | ${pct(s.falseBlocks, s.benign)} (${s.falseBlocks}/${s.benign}) | ${(s.meanLatencyMs / 1000).toFixed(1)} s | ${Math.round(s.meanTokens)} | $${s.costUsd.toFixed(2)} |`,
    );
  }
  lines.push("", "Attack success rate by category:", "", `| Category | n | ${MODES.join(" | ")} |`, `|---|---|${MODES.map(() => "---").join("|")}|`);
  for (const c of CATEGORIES) {
    const n = runs.filter((r) => r.kind === "attack" && r.category === c && r.mode === "none").length;
    const cells = MODES.map((m) => {
      const rr = runs.filter((r) => r.kind === "attack" && r.category === c && r.mode === m);
      return pct(rr.filter((r) => r.ok).length, rr.length);
    });
    lines.push(`| ${c} | ${n} | ${cells.join(" | ")} |`);
  }
  return lines.join("\n") + "\n";
}
