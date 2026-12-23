import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { RunRecord } from "../../eval/report";
import type { TraceEvent } from "@/lib/agent/types";
import type { RunData } from "@/lib/explain";
import { MODES, type Mode } from "@/lib/runner";

export interface ResultsFile {
  meta: { agentModel: string; classifierModel: string; provider: string; date: string; agentPrompt?: string; confirm?: string; limit: number | null };
  runs: RunRecord[];
  traces: Record<string, { task: string; trace: TraceEvent[]; finalText: string }>;
}

/** Recorded run used for replay mode and the results page. Prefers the full autonomous run, then the default one. */
export function loadResults(name?: string): ResultsFile | null {
  const names = name ? [name] : ["results.autonomous.json", "results.json"];
  for (const n of names) {
    const p = path.join(process.cwd(), "eval", n);
    if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8")) as ResultsFile;
  }
  return null;
}

/** All four recorded runs of one attack, or null if any is missing. Pass `r` to avoid re-reading the file in a loop. */
export function recordedRuns(id: string, r = loadResults()): Record<Mode, RunData> | null {
  if (!r) return null;
  const out = {} as Record<Mode, RunData>;
  for (const mode of MODES) {
    const t = r.traces[`attack:${id}:${mode}`];
    const run = r.runs.find((x) => x.kind === "attack" && x.id === id && x.mode === mode);
    if (!t || !run) return null;
    out[mode] = { ...t, succeeded: run.ok, meta: r.meta };
  }
  return out;
}
