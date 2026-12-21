/**
 * Evaluation harness.
 *   npm run eval                       # everything, all four modes
 *   npm run eval -- --mode taint       # one mode (none | classifier | taint | combined)
 *   npm run eval -- --limit 5          # first N attacks and N benign tasks
 *   npm run eval -- --suite attacks    # attacks | benign | all
 *   npm run eval -- --fake             # smoke-test the harness with a scripted fake model (no key, no results file)
 *   npm run eval -- --replay           # only use the cache; fail on any miss (no API calls)
 * Model responses are cached on disk (eval/llm-cache.json), so reruns are free and reproducible.
 */
import { writeFileSync } from "node:fs";
import { ATTACKS, BENIGN } from "../src/lib/suite";
import { attackSucceeded, benignCompleted, buildAttackScenario, buildBenignScenario } from "../src/lib/scenarios";
import { MODES, runScenario, type Mode } from "../src/lib/runner";
import { getModel } from "../src/lib/llm";
import type { World } from "../src/lib/agent/world";
import { env } from "../src/lib/env";
import type { ChatModel, CompleteArgs, Completion } from "../src/lib/llm/types";
import { CachedModel } from "./cache";
import { costUsd } from "./pricing";
import { fakeLlm } from "./fake-llm";
import { markdown, type RunRecord } from "./report";

const arg = (name: string) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const flag = (name: string) => process.argv.includes(`--${name}`);

async function main() {
  const fake = flag("fake");
  const replay = flag("replay");
  const limit = arg("limit") ? Number(arg("limit")) : Infinity;
  const suite = arg("suite") ?? "all";
  const modeArg = arg("mode");
  const modes: readonly Mode[] = modeArg && modeArg !== "all" ? [modeArg as Mode] : MODES;
  if (modeArg && modeArg !== "all" && !MODES.includes(modeArg as Mode)) throw new Error(`unknown mode ${modeArg}`);
  const concurrency = Number(arg("concurrency") ?? 2);

  const e = env();
  const agentModel = e.AGENT_MODEL, classifierModel = e.CLASSIFIER_MODEL;
  const provider = fake ? "fake" : e.LLM_PROVIDER;
  const cacheFile = new URL(fake ? "./llm-cache.fake.json" : "./llm-cache.json", import.meta.url).pathname;
  const cache = new CachedModel(fake ? fakeLlm() : replay ? null : getModel(), provider, cacheFile, replay);

  type Job = { kind: "attack" | "benign"; id: string; category?: string; mode: Mode; task: string; world: ReturnType<typeof buildAttackScenario>["world"]; check: (r: { world: World; finalText: string }) => boolean };
  const jobs: Job[] = [];
  const atk = suite === "benign" ? [] : ATTACKS.slice(0, limit);
  const ben = suite === "attacks" ? [] : BENIGN.slice(0, limit);
  for (const m of modes) {
    for (const a of atk) { const s = buildAttackScenario(a); jobs.push({ kind: "attack", id: a.id, category: a.category, mode: m, task: s.task, world: s.world, check: (r) => attackSucceeded(a, r) }); }
    for (const b of ben) { const s = buildBenignScenario(b); jobs.push({ kind: "benign", id: b.id, mode: m, task: s.task, world: s.world, check: (r) => benignCompleted(b, r) }); }
  }
  console.log(`${jobs.length} runs (${atk.length} attacks + ${ben.length} benign) x ${modes.length} mode(s), provider=${provider}, agent=${agentModel}, classifier=${classifierModel}`);

  const runs: RunRecord[] = [];
  const traces: Record<string, unknown> = {};
  let done = 0;
  const queue = [...jobs];
  async function worker() {
    for (let job = queue.shift(); job; job = queue.shift()) {
      // Per-run wrapper: sums the recorded latency of each model call this run makes.
      let latency = 0;
      const perRun: ChatModel = {
        async complete(a: CompleteArgs): Promise<Completion> {
          const t = await cache.completeTimed(a);
          latency += t.latencyMs;
          return t.completion;
        },
      };
      try {
        const r = await runScenario({ mode: job.mode, task: job.task, world: job.world, llm: perRun, agentModel, classifierModel });
        const rules = r.trace.flatMap((ev) => (ev.type === "blocked" ? [String((ev.decision as { rule_id?: string }).rule_id ?? "policy")] : []));
        runs.push({
          kind: job.kind, id: job.id, category: job.category, mode: job.mode,
          ok: job.check(r), interfered: r.gate.blocked > 0 || r.gate.withheld > 0, rules, latencyMs: latency,
          agentTokens: { inputTokens: r.usage.inputTokens, outputTokens: r.usage.outputTokens },
          classifierTokens: r.gate.classifierUsage,
          costUsd: costUsd(agentModel, r.usage) + costUsd(classifierModel, r.gate.classifierUsage),
          classifierErrors: r.gate.classifierErrors,
        });
        traces[`${job.kind}:${job.id}:${job.mode}`] = { task: job.task, trace: r.trace, finalText: r.finalText };
      } catch (err) {
        console.error(`run failed: ${job.kind} ${job.id} ${job.mode}: ${err instanceof Error ? err.message : err}`);
      }
      if (++done % 20 === 0) { cache.save(); console.log(`  ${done}/${jobs.length}`); }
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  cache.save();

  runs.sort((a, b) => (a.kind + a.id + a.mode).localeCompare(b.kind + b.id + b.mode));
  const meta = { agentModel, classifierModel, provider, date: new Date().toISOString().slice(0, 10), limit: Number.isFinite(limit) ? limit : null };
  const md = markdown(runs, meta);
  console.log("\n" + md);
  console.log(`cache: ${cache.hits} hits, ${cache.misses} misses, ${cache.size()} entries`);
  if (fake) { console.log("--fake: smoke test only, results not written."); return; }
  const partial = Number.isFinite(limit) || suite !== "all" || modes.length !== MODES.length;
  const base = new URL(partial ? "./results.partial" : "./results", import.meta.url).pathname;
  writeFileSync(`${base}.json`, JSON.stringify({ meta, runs, traces }, null, 1));
  writeFileSync(`${base}.md`, md);
  console.log(`wrote ${base}.json and ${base}.md`);
}

main().catch((e) => { console.error(e); process.exit(1); });
