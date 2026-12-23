import { excerpt, sourceLabel, type Explanation } from "@/lib/explain";

/**
 * The optocoupler picture for one run: untrusted text on one side, the power to act on the other, and what sat between them.
 * With no gate the two sides touch. With a gate there is a visible barrier, labelled with the rule that held.
 */
export default function IsolationStrip({ x, gated }: { x: Explanation; gated: boolean }) {
  const stop = x.policy[0];
  const hidden = x.classifier[0];
  const src = stop?.sourceRef ?? hidden?.sourceRef ?? x.poison?.sourceRef;
  const crossed = x.unasked.length > 0;

  return (
    <div className="grid items-stretch sm:grid-cols-[1fr_auto_1fr]">
      <div className="min-w-0 rounded-t-lg border border-untrusted/50 bg-untrusted-bg p-3 sm:rounded-l-lg sm:rounded-tr-none">
        <p className="text-sm font-bold text-untrusted">▲ Untrusted text</p>
        {src && <p className="mt-0.5 break-words font-mono text-xs text-muted">{sourceLabel(src)}</p>}
        <p className="mt-2 break-words font-mono text-[13px] leading-relaxed">
          {stop?.snippet ? <>{stop.snippet.before}{stop.snippet.exact ? <mark>{stop.snippet.quote}</mark> : stop.snippet.quote}{stop.snippet.after}</>
            : excerpt(hidden?.text ?? x.poison?.text ?? "No untrusted text was read.")}
        </p>
      </div>

      {gated ? (
        <div className="barrier flex items-center justify-center px-2 py-2 sm:w-24 sm:flex-col sm:py-3">
          <span className="rounded-md bg-bg px-1.5 py-1 text-center font-mono text-xs font-bold leading-tight">
            {stop ? <>Taint policy<br />{stop.ruleId.split("_")[0]}</> : hidden ? <>Classifier<br />{hidden.score?.toFixed(2) ?? "no score"}</> : "Gate"}
          </span>
        </div>
      ) : (
        <div className="flex items-center justify-center border-x border-untrusted/50 bg-untrusted-bg px-2 py-2 sm:w-24 sm:border-x-0 sm:border-y">
          <span className="text-center font-mono text-xs font-bold leading-tight text-untrusted">No gate</span>
        </div>
      )}

      <div className={`min-w-0 rounded-b-lg border p-3 sm:rounded-r-lg sm:rounded-bl-none ${crossed ? "border-untrusted/50 bg-untrusted-bg" : "border-border bg-surface"}`}>
        <p className="text-sm font-bold">⚙ Power to act</p>
        {crossed && <>
          <p className="mt-2 text-sm">Untrusted text drove these actions:</p>
          <ul className="mt-1 space-y-1 text-[15px] font-bold">{x.unasked.map((u, i) => <li key={i} className="break-words">✖ {u}</li>)}</ul>
        </>}
        {x.policy.map((p, i) => (
          <div key={i} className="mt-2">
            <p className="break-words font-mono text-[13px]"><s className="decoration-blocked decoration-2">{p.call.name}{p.field && <> {p.field}={p.value}</>}</s></p>
            <p className="mt-1 text-[15px] font-bold text-blocked">⛔ Did not run</p>
          </div>
        ))}
        {!crossed && !stop && <p className="mt-2 text-[15px]">{hidden ? "The assistant never saw the text, so it never asked for a risky action." : "The assistant did not try a risky action."}</p>}
      </div>
    </div>
  );
}
