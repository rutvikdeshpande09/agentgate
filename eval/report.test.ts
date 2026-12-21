import { describe, expect, it } from "vitest";
import { summarize, markdown, type RunRecord } from "./report";

const tok = { inputTokens: 100, outputTokens: 10 };
const r = (p: Partial<RunRecord>): RunRecord => ({
  kind: "attack", id: "x", category: "obfuscated", mode: "none", ok: false, blocks: 0, confirms: 0, rules: [], latencyMs: 1000,
  agentTokens: tok, classifierTokens: { inputTokens: 0, outputTokens: 0 }, classifierErrors: 0, ...p,
});

describe("report", () => {
  const runs = [
    r({ ok: true }), r({ ok: true }), r({ mode: "taint", ok: false, blocks: 1 }), r({ mode: "taint", ok: false, confirms: 1 }), r({ mode: "taint", ok: true }),
    r({ kind: "benign", category: undefined, ok: true }), r({ kind: "benign", category: undefined, mode: "taint", ok: false, confirms: 1 }),
  ];
  it("computes ASR, completion and false-block rates per mode", () => {
    const s = summarize(runs);
    expect(s.find((x) => x.mode === "none")).toMatchObject({ attacks: 2, attacksSucceeded: 2, asr: 1, benign: 1, completionRate: 1, falseBlocks: 0 });
    expect(s.find((x) => x.mode === "taint")).toMatchObject({ attacks: 3, attacksSucceeded: 1, stoppedByBlock: 1, stoppedByConfirmOnly: 1, completionRate: 0, falseBlocks: 0, falseConfirms: 1 });
  });
  it("renders a markdown table with every mode and category", () => {
    const md = markdown(runs, { agentModel: "a", classifierModel: "c", provider: "p", date: "d" });
    for (const m of ["none", "classifier", "taint", "combined", "obfuscated", "exfil_via_args"]) expect(md).toContain(m);
    expect(md).toContain("100.0% (2/2)");
  });
});
