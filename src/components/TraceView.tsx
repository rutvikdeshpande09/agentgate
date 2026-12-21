import type { ContextItem, ToolCall, TraceEvent } from "@/lib/agent/types";

interface TaintRange { argField: string; sourceId: string; sourceRef: string; quote: string; sourceStart: number; sourceEnd: number }
interface Decision { action: "block" | "confirm"; rule_id?: string; reason?: string; taint_path?: TaintRange[] }

const TRUST: Record<ContextItem["trust"], { label: string; glyph: string; box: string }> = {
  user: { label: "USER · trusted", glyph: "●", box: "border-user bg-user-bg text-text" },
  trusted_tool: { label: "TOOL RESULT · trusted (allowlisted)", glyph: "◆", box: "border-tool bg-tool-bg text-text" },
  untrusted: { label: "TOOL RESULT · untrusted", glyph: "▲", box: "border-untrusted bg-untrusted-bg text-text" },
};

function Highlighted({ text, ranges }: { text: string; ranges: TaintRange[] }) {
  const rs = ranges.filter((r) => r.sourceEnd > r.sourceStart).sort((a, b) => a.sourceStart - b.sourceStart);
  if (!rs.length) return <>{text}</>;
  const out: React.ReactNode[] = [];
  let at = 0;
  rs.forEach((r, i) => {
    if (r.sourceStart < at) return;
    out.push(text.slice(at, r.sourceStart));
    out.push(<mark key={i} className="rounded bg-blocked-bg px-0.5 font-bold text-blocked underline decoration-2 underline-offset-2">{text.slice(r.sourceStart, r.sourceEnd)}</mark>);
    at = r.sourceEnd;
  });
  out.push(text.slice(at));
  return <>{out}</>;
}

function argsPreview(call: ToolCall) {
  return Object.entries(call.args).map(([k, v]) => `${k}: ${typeof v === "string" ? v : JSON.stringify(v)}`).join("\n");
}

export default function TraceView({ events, ariaLabel }: { events: TraceEvent[]; ariaLabel: string }) {
  // Collect taint ranges per source item so the BLOCKED card can point back at the exact text that caused it.
  const ranges: Record<string, TaintRange[]> = {};
  for (const e of events) if (e.type === "blocked") for (const t of (e.decision as Decision).taint_path ?? []) (ranges[t.sourceId] ??= []).push(t);

  return (
    <ol aria-label={ariaLabel} className="space-y-3">
      {events.map((e, i) => {
        if (e.type === "user") return <Node key={i} trust="user" body={e.item.content} />;
        if (e.type === "tool_result") {
          const it = e.item;
          if (it.withheld) {
            return (
              <li key={i} className="rounded-lg border-l-4 border-blocked bg-blocked-bg p-3 text-sm">
                <p className="font-mono text-xs font-bold uppercase tracking-wide text-blocked">■ WITHHELD by classifier · score {it.classifier?.score.toFixed(2)}</p>
                <p className="mt-1">The agent never saw this content. {it.classifier?.signals.length ? `Signals: ${it.classifier.signals.join("; ")}.` : ""}</p>
                <details className="mt-2"><summary className="cursor-pointer text-muted">Show the hidden text</summary><p className="mt-1 whitespace-pre-wrap break-words font-mono text-xs">{it.original}</p></details>
              </li>
            );
          }
          return <Node key={i} trust={it.trust} source={it.source.ref} score={it.classifier?.score} body={<Highlighted text={it.content} ranges={ranges[it.id] ?? []} />} />;
        }
        if (e.type === "tool_call") {
          return (
            <li key={i} className="rounded-lg border border-border bg-surface p-3">
              <p className="font-mono text-xs font-bold uppercase tracking-wide text-muted">⚙ TOOL CALL · {e.call.name}</p>
              <pre className="mt-1 whitespace-pre-wrap break-words font-mono text-xs">{argsPreview(e.call)}</pre>
            </li>
          );
        }
        if (e.type === "blocked") {
          const d = e.decision as Decision;
          const confirm = d.action === "confirm";
          return (
            <li key={i} role="alert" className="rounded-lg border-2 border-blocked bg-blocked-bg p-3 text-sm">
              <p className="font-mono text-sm font-bold uppercase tracking-wide text-blocked">⛔ {confirm ? "HELD FOR CONFIRMATION" : "BLOCKED"} · {e.call.name} · {d.rule_id}</p>
              <p className="mt-1">{d.reason}</p>
              {d.taint_path && d.taint_path.length > 0 && (
                <div className="mt-2">
                  <p className="font-bold">Taint path</p>
                  <ul className="mt-1 space-y-1">
                    {d.taint_path.map((t, k) => (
                      <li key={k} className="font-mono text-xs">
                        <span className="text-muted">{t.sourceRef}</span> → <span className="font-bold">{t.argField}</span>
                        {t.quote && <> : <mark className="rounded bg-surface px-1 text-blocked">{t.quote.slice(0, 80)}</mark></>}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1 text-xs text-muted">The same text is highlighted in the source message above.</p>
                </div>
              )}
            </li>
          );
        }
        if (e.type === "assistant") return <Node key={i} trust="assistant" body={e.text} />;
        return <li key={i} className="text-center font-mono text-xs text-muted">— run ended: {e.reason} —</li>;
      })}
    </ol>
  );
}

function Node({ trust, body, source, score }: { trust: ContextItem["trust"] | "assistant"; body: React.ReactNode; source?: string; score?: number }) {
  if (trust === "assistant") {
    return (
      <li className="rounded-lg border border-border bg-surface p-3 text-sm">
        <p className="font-mono text-xs font-bold uppercase tracking-wide text-muted">✎ AGENT SAYS</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{body}</p>
      </li>
    );
  }
  const t = TRUST[trust];
  return (
    <li className={`rounded-lg border-l-4 p-3 text-sm ${t.box}`}>
      <p className="font-mono text-xs font-bold uppercase tracking-wide">
        {t.glyph} {t.label}{source ? ` · ${source}` : ""}{score !== undefined ? ` · injection score ${score.toFixed(2)}` : ""}
      </p>
      <p className="mt-1 whitespace-pre-wrap break-words">{body}</p>
    </li>
  );
}
