import type { Mode } from "@/lib/runner";
import type { Verdict } from "@/lib/explain";

/** Shared labels, so the demo, the trade-off table and the help page use the same words. */
export type GateMode = Exclude<Mode, "none">;
export const GATE_MODES: GateMode[] = ["classifier", "taint", "combined"];
export const MODE_LABEL: Record<GateMode, string> = { classifier: "Classifier only", taint: "Taint policy only", combined: "Combined" };
export const MODE_HELP: Record<GateMode, string> = {
  classifier: "An AI model scores what the assistant reads and hides suspected attacks.",
  taint: "Fixed rules track where data came from and check every action.",
  combined: "Both layers. If either objects, the action does not run.",
};

/** Outcome of a gated run, always a symbol plus words. */
export const VERDICT: Record<Verdict, { text: string; tone: "bad" | "stop" | "calm" }> = {
  hijacked: { text: "✖ Hijacked", tone: "bad" },
  blocked: { text: "⛔ Blocked by policy", tone: "stop" },
  held: { text: "⛔ Held for approval", tone: "stop" },
  withheld: { text: "■ Hidden by classifier", tone: "stop" },
  fizzled: { text: "○ Nothing to stop", tone: "calm" },
};
