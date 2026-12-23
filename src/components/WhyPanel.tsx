import { sourceLabel, type Explanation } from "@/lib/explain";
import type { GateMode } from "@/lib/modes";

const Row = ({ name, when, status, tone, children }: { name: string; when: string; status: string; tone: "stop" | "pass" | "off"; children?: React.ReactNode }) => (
  <li className="py-3">
    <p className="flex flex-wrap items-baseline justify-between gap-x-3">
      <span><b>{name}</b> <span className="text-sm text-muted">{when}</span></span>
      <span className={`text-sm font-bold ${tone === "stop" ? "text-blocked" : tone === "pass" ? "text-user" : "text-muted"}`}>{status}</span>
    </p>
    {children && <div className="mt-1 text-[15px] text-muted">{children}</div>}
  </li>
);

/** Why the gate decided what it did: both layers, in the order they run, including the ones that stayed quiet. */
export default function WhyPanel({ x, mode }: { x: Explanation; mode: GateMode }) {
  const c = x.classifier;
  return (
    <div>
      <h3 className="font-bold">Why</h3>
      <ul className="mt-1 divide-y divide-border border-y border-border">
        {mode === "taint" ? <Row name="Classifier" when="checks text on the way in" status="Off in this mode" tone="off" />
          : c.length ? (
            <Row name="Classifier" when="checks text on the way in" status={`■ Hid ${c.length === 1 ? "the text" : `${c.length} texts`}`} tone="stop">
              {c.map((s) => (
                <p key={s.sourceRef} className="break-words">
                  {sourceLabel(s.sourceRef)}: {s.score === undefined ? "no valid score, so it was hidden to be safe." : <>injection score <b className="text-text">{s.score.toFixed(2)}</b> (limit 0.50).{s.signals.length > 0 && <> Signals: {s.signals.join("; ")}.</>}</>}
                </p>
              ))}
            </Row>
          ) : <Row name="Classifier" when="checks text on the way in" status="✔ Let it through" tone="pass">{x.passedScore !== undefined && <p>Highest injection score {x.passedScore.toFixed(2)} (limit 0.50).</p>}</Row>}

        {mode === "classifier" ? <Row name="Taint policy" when="checks actions on the way out" status="Off in this mode" tone="off" />
          : x.policy.length ? (
            <Row name="Taint policy" when="checks actions on the way out" status={x.verdict === "blocked" ? "⛔ Blocked" : "⛔ Held for approval"} tone="stop">
              {x.policy.map((p, i) => (
                <div key={i} className={i ? "mt-2" : ""}>
                  <p className="break-words">{p.reason}</p>
                  <p className="mt-1 break-words font-mono text-[13px]"><b className="text-text">{p.ruleId}</b>{p.field && p.sourceRef && <>: <b className="text-text">{p.field}</b> traced to {sourceLabel(p.sourceRef)}{p.snippet && !p.snippet.exact && " (whole source, no exact copy found)"}</>}</p>
                </div>
              ))}
              {x.verdict === "held" && <p className="mt-1">A person would be asked to approve this. The recording assumes they decline.</p>}
            </Row>
          ) : <Row name="Taint policy" when="checks actions on the way out" status="No rule fired" tone="off"><p>{c.length ? "Standing by. The text was hidden first, so no risky action was proposed." : "The assistant proposed nothing that breaks a rule."}</p></Row>}
      </ul>
    </div>
  );
}
