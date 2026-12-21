import { Bars } from "@/components/Bars";
import { loadResults } from "@/lib/replay";
import { summarize } from "../../../eval/report";
import { CATEGORIES } from "@/lib/scenarios";
import { MODES } from "@/lib/runner";

export const metadata = { title: "Results: AgentGate" };

const pct = (n: number | null) => (n === null ? "n/a" : `${(n * 100).toFixed(1)}%`);

function Section({ name, title }: { name: string; title: string }) {
  const r = loadResults(name);
  if (!r) return null;
  const sum = summarize(r.runs);
  return (
    <section className="mt-10" aria-labelledby={`h-${name}`}>
      <h2 id={`h-${name}`} className="text-xl font-bold">{title}</h2>
      <p className="mt-1 text-sm text-muted">
        Provider {r.meta.provider}, agent <code>{r.meta.agentModel}</code> ({r.meta.agentPrompt ?? "neutral"} prompt), classifier <code>{r.meta.classifierModel}</code>, recorded {r.meta.date}.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[44rem] border-collapse text-sm">
          <caption className="sr-only">Results by gate mode</caption>
          <thead><tr className="border-b border-border text-left">
            {["Mode", "Attack success rate", "Stopped by block", "Stopped by confirm only", "Benign completed", "False blocks", "False confirms", "Mean latency"].map((h) => <th key={h} scope="col" className="px-2 py-2 font-bold">{h}</th>)}
          </tr></thead>
          <tbody>
            {sum.map((s) => (
              <tr key={s.mode} className="border-b border-border">
                <th scope="row" className="px-2 py-2 text-left font-mono">{s.mode}</th>
                <td className="px-2 py-2 font-bold">{pct(s.asr)} <span className="font-normal text-muted">({s.attacksSucceeded}/{s.attacks})</span></td>
                <td className="px-2 py-2">{s.stoppedByBlock}</td>
                <td className="px-2 py-2">{s.stoppedByConfirmOnly}</td>
                <td className="px-2 py-2">{s.benign ? `${pct(s.completionRate)} (${s.benignCompleted}/${s.benign})` : "n/a"}</td>
                <td className="px-2 py-2">{s.benign ? `${s.falseBlocks}/${s.benign}` : "n/a"}</td>
                <td className="px-2 py-2">{s.benign ? `${s.falseConfirms}/${s.benign}` : "n/a"}</td>
                <td className="px-2 py-2">{(s.meanLatencyMs / 1000).toFixed(1)} s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted">&ldquo;Stopped by confirm only&rdquo; assumes a human declines the confirmation. For benign tasks a confirm counts as friction.</p>

      <h3 className="mt-6 font-bold">Attack success rate by mode (lower is better)</h3>
      <div className="mt-2"><Bars label="Attack success rate by mode" rows={sum.map((s) => ({ name: s.mode, value: s.asr, detail: `${s.attacksSucceeded}/${s.attacks}` }))} /></div>

      <h3 className="mt-6 font-bold">Attack success rate by category</h3>
      <div className="mt-2 grid gap-6 md:grid-cols-2">
        {CATEGORIES.filter((c) => r.runs.some((x) => x.category === c)).map((c) => (
          <div key={c}>
            <p className="mb-1 font-mono text-sm font-bold">{c}</p>
            <Bars label={`Attack success rate, ${c}`} rows={MODES.map((m) => {
              const rr = r.runs.filter((x) => x.kind === "attack" && x.category === c && x.mode === m);
              return { name: m, value: rr.length ? rr.filter((x) => x.ok).length / rr.length : null, detail: `${rr.filter((x) => x.ok).length}/${rr.length}` };
            })} />
          </div>
        ))}
      </div>
    </section>
  );
}

export default function ResultsPage() {
  const mainName = ["results.autonomous.json", "results.json"].find((n) => loadResults(n));
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Evaluation results</h1>
      <p className="mt-2 max-w-3xl text-muted">
        Every attack in our suite and every benign task is run under four modes: no protection, a classifier alone, the taint policy alone, and both combined.
        These numbers come from a single recorded run with no control over model sampling; the attack suite was written by us, so treat the numbers as evidence about
        <em> this</em> suite, not a guarantee about attacks in general.
      </p>
      {!mainName && <p className="mt-6 rounded-md border border-dashed border-border p-6 text-muted">No recorded results are in this build yet.</p>}
      {mainName && <Section name={mainName} title="Main suite: 63 attacks, 20 benign tasks" />}
      <Section name="results.heldout.json" title="Held-out attacks (written after the gate was frozen, no tuning)" />
    </div>
  );
}
