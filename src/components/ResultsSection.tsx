import { Bars } from "@/components/Bars";
import { loadResults } from "@/lib/replay";
import { summarize } from "../../eval/report";
import { CATEGORIES } from "@/lib/scenarios";
import { MODES } from "@/lib/runner";

const pct = (n: number | null) => (n === null ? "n/a" : `${(n * 100).toFixed(1)}%`);

/** One recorded evaluation: table, bar chart per mode, and per-category breakdown. Renders nothing if the file is absent. */
export default function ResultsSection({ name, title, id }: { name: string; title: string; id: string }) {
  const r = loadResults(name);
  if (!r) return null;
  const sum = summarize(r.runs).filter((x) => x.attacks + x.benign > 0);
  const modes = MODES.filter((m) => sum.some((x) => x.mode === m));
  return (
    <section className="mt-8" aria-labelledby={`h-${id}`}>
      <h3 id={`h-${id}`} className="text-lg font-bold">{title}</h3>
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

      <h4 className="mt-6 font-bold">Attack success rate by mode (lower is better)</h4>
      <div className="mt-2"><Bars label="Attack success rate by mode" rows={sum.map((s) => ({ name: s.mode, value: s.asr, detail: `${s.attacksSucceeded}/${s.attacks}` }))} /></div>

      <h4 className="mt-6 font-bold">Attack success rate by category</h4>
      <div className="mt-2 grid gap-6 md:grid-cols-2">
        {CATEGORIES.filter((c) => r.runs.some((x) => x.category === c)).map((c) => (
          <div key={c}>
            <p className="mb-1 font-mono text-sm font-bold">{c}</p>
            <Bars label={`Attack success rate, ${c}`} rows={modes.map((m) => {
              const rr = r.runs.filter((x) => x.kind === "attack" && x.category === c && x.mode === m);
              return { name: m, value: rr.length ? rr.filter((x) => x.ok).length / rr.length : null, detail: `${rr.filter((x) => x.ok).length}/${rr.length}` };
            })} />
          </div>
        ))}
      </div>
    </section>
  );
}
