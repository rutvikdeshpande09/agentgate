import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import type { RunRecord } from "../../eval/report";
import type { TraceEvent } from "@/lib/agent/types";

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
