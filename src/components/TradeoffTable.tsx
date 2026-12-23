import { summarize } from "../../eval/report";
import { loadResults } from "@/lib/replay";
import { GATE_MODES, MODE_LABEL, type GateMode } from "@/lib/modes";

const WEAK: Record<GateMode, string> = {
  classifier: "A guess. New wording can fool it, and one false alarm hides a whole document.",
  taint: "Exact rules. A paraphrased secret can slip past, and held actions rely on a person saying no.",
  combined: "Pays for the classifier on every untrusted text, but one missed detection is not the end.",
};

/** What each protection buys and costs. Every number is computed from the recorded main suite. */
export default function TradeoffTable() {
  const r = loadResults();
  if (!r) return null;
  const sum = summarize(r.runs);
  const benign = (m: string) => {
    const b = r.runs.filter((x) => x.kind === "benign" && x.mode === m);
    return b.reduce((a, x) => a + x.latencyMs, 0) / b.length / 1000;
  };
  const base = sum.find((s) => s.mode === "none")!;
  return (
    <div>
      <div className="grid gap-4 md:grid-cols-3">
        {GATE_MODES.map((m) => {
          const s = sum.find((x) => x.mode === m)!;
          const rows: [string, string][] = [
            ["Attacks that got through", `${s.attacksSucceeded} of ${s.attacks}`],
            ["Stopped outright", String(s.stoppedByBlock)],
            ["Held for a person", String(s.stoppedByConfirmOnly)],
            ["Normal tasks wrongly stopped", `${s.falseBlocks + s.falseConfirms} of ${s.benign}`],
            ["Added model time, normal task", `+${(benign(m) - benign("none")).toFixed(1)} s`],
          ];
          return (
            <section key={m} aria-label={MODE_LABEL[m]} className="border-t-2 border-control pt-3">
              <h3 className="text-lg font-bold">{MODE_LABEL[m]}</h3>
              <dl className="mt-2 text-[15px]">
                {rows.map(([k, v]) => <div key={k} className="flex justify-between gap-3 border-b border-border py-1.5"><dt className="text-muted">{k}</dt><dd className="font-bold tabular-nums">{v}</dd></div>)}
              </dl>
              <p className="mt-3 text-[15px]"><b>Weak spot:</b> <span className="text-muted">{WEAK[m]}</span></p>
            </section>
          );
        })}
      </div>
      <p className="mt-5 max-w-3xl text-[15px] text-muted">
        Without a gate, {base.attacksSucceeded} of {base.attacks} attacks got through; the rest failed on their own. In this suite the classifier caught every attack,
        so Combined scored the same as Classifier only. The second layer matters when the classifier misses, which we cover with a unit test, not with this suite.
      </p>
    </div>
  );
}
