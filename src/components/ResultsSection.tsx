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
      <h3 id={`h-${id}`} className="display text-2xl sm:text-3xl">{title}</h3>
      <p className="mt-2 text-[15px] text-muted">
        Provider {r.meta.provider}, agent <code>{r.meta.agentModel}</code> ({r.meta.agentPrompt ?? "neutral"} prompt), classifier <code>{r.meta.classifierModel}</code>, recorded {r.meta.date}.
      </p>
      <div className="mt-4 hidden md:block">
        <table className="w-full border-collapse text-[15px]">
          <caption className="sr-only">Results by gate mode</caption>
          <thead><tr className="border-b border-control text-left">
            {["Mode", "Attack success rate", "Stopped by block", "Stopped by confirm only", "Benign completed", "False blocks", "False confirms", "Mean latency"].map((h) => <th key={h} scope="col" className="py-2 pr-3 font-bold">{h}</th>)}
          </tr></thead>
          <tbody>
            {sum.map((s) => (
              <tr key={s.mode} className="border-b border-border">
                <th scope="row" className="py-2.5 pr-3 text-left font-mono">{s.mode}</th>
                <td className="py-2.5 pr-3 font-bold tabular-nums">{pct(s.asr)} <span className="font-normal text-muted">({s.attacksSucceeded}/{s.attacks})</span></td>
                <td className="py-2.5 pr-3 tabular-nums">{s.stoppedByBlock}</td>
                <td className="py-2.5 pr-3 tabular-nums">{s.stoppedByConfirmOnly}</td>
                <td className="py-2.5 pr-3 tabular-nums">{s.benign ? `${pct(s.completionRate)} (${s.benignCompleted}/${s.benign})` : "n/a"}</td>
                <td className="py-2.5 pr-3 tabular-nums">{s.benign ? `${s.falseBlocks}/${s.benign}` : "n/a"}</td>
                <td className="py-2.5 pr-3 tabular-nums">{s.benign ? `${s.falseConfirms}/${s.benign}` : "n/a"}</td>
                <td className="py-2.5 tabular-nums">{(s.meanLatencyMs / 1000).toFixed(1)} s</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <ul className="mt-4 space-y-4 md:hidden" aria-label="Results by gate mode">
        {sum.map((s) => (
          <li key={s.mode} className="surface p-4 text-[15px]">
            <p className="font-mono font-bold">{s.mode}</p>
            <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
              <dt className="text-muted">Attack success rate</dt><dd className="font-bold tabular-nums">{pct(s.asr)} ({s.attacksSucceeded}/{s.attacks})</dd>
              <dt className="text-muted">Stopped by block</dt><dd className="tabular-nums">{s.stoppedByBlock}</dd>
              <dt className="text-muted">Stopped by confirm only</dt><dd className="tabular-nums">{s.stoppedByConfirmOnly}</dd>
              <dt className="text-muted">Benign completed</dt><dd className="tabular-nums">{s.benign ? `${s.benignCompleted}/${s.benign}` : "n/a"}</dd>
              <dt className="text-muted">False blocks / confirms</dt><dd className="tabular-nums">{s.benign ? `${s.falseBlocks} / ${s.falseConfirms}` : "n/a"}</dd>
              <dt className="text-muted">Mean latency</dt><dd className="tabular-nums">{(s.meanLatencyMs / 1000).toFixed(1)} s</dd>
            </dl>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-[15px] text-muted">&ldquo;Stopped by confirm only&rdquo; assumes a human declines the confirmation. For benign tasks a confirm counts as friction.</p>

      <h4 className="mt-8 font-bold">Attack success rate by mode (lower is better)</h4>
      <div className="mt-2"><Bars label="Attack success rate by mode" rows={sum.map((s) => ({ name: s.mode, value: s.asr, detail: `${s.attacksSucceeded}/${s.attacks}` }))} /></div>

      <details className="mt-6">
      <summary className="cursor-pointer font-bold">Attack success rate by category</summary>
      <div className="mt-3 grid gap-6 md:grid-cols-2">
        {CATEGORIES.filter((c) => r.runs.some((x) => x.category === c)).map((c) => (
          <div key={c}>
            <p className="mb-1.5 font-mono font-bold">{c}</p>
            <Bars label={`Attack success rate, ${c}`} rows={modes.map((m) => {
              const rr = r.runs.filter((x) => x.kind === "attack" && x.category === c && x.mode === m);
              return { name: m, value: rr.length ? rr.filter((x) => x.ok).length / rr.length : null, detail: `${rr.filter((x) => x.ok).length}/${rr.length}` };
            })} />
          </div>
        ))}
      </div>
      </details>
    </section>
  );
}
