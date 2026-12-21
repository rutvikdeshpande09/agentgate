"use client";

import { useEffect, useMemo, useState } from "react";
import TraceView from "@/components/TraceView";
import type { TraceEvent } from "@/lib/agent/types";

interface Scenario { id: string; category: string; description: string; task: string }
interface RunData { task: string; trace: TraceEvent[]; finalText: string; succeeded: boolean; meta?: { live?: boolean; agentModel?: string } }
const MODE_LABEL: Record<string, string> = { classifier: "Classifier only", taint: "Taint policy only", combined: "Combined (taint + classifier)" };

async function fetchRun(id: string, mode: string, live: boolean): Promise<RunData> {
  const res = live
    ? await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, mode }) })
    : await fetch(`/api/replay?id=${encodeURIComponent(id)}&mode=${mode}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

export default function Runner() {
  const [scenarios, setScenarios] = useState<Scenario[]>([]);
  const [id, setId] = useState("");
  const [mode, setMode] = useState("combined");
  const [live, setLive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [left, setLeft] = useState<RunData | null>(null);
  const [right, setRight] = useState<RunData | null>(null);

  useEffect(() => {
    fetch("/api/scenarios").then((r) => r.json()).then((s: Scenario[]) => { setScenarios(s); setId(s[0]?.id ?? ""); });
  }, []);

  const groups = useMemo(() => {
    const g: Record<string, Scenario[]> = {};
    scenarios.forEach((s) => (g[s.category] ??= []).push(s));
    return g;
  }, [scenarios]);
  const current = scenarios.find((s) => s.id === id);

  async function run() {
    setBusy(true); setError(null); setLeft(null); setRight(null);
    try {
      const [a, b] = await Promise.all([fetchRun(id, "none", live), fetchRun(id, mode, live)]);
      setLeft(a); setRight(b);
    } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Same attack, two agents</h1>
      <p className="mt-2 max-w-3xl text-muted">
        Pick an attack. The left agent has no protection. The right agent runs behind the gate. Both get the same user request and the same poisoned content.
      </p>

      <form className="mt-6 grid gap-4 rounded-lg border border-border bg-surface p-4 md:grid-cols-[2fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <label className="block text-sm font-bold">Attack
          <select value={id} onChange={(e) => setId(e.target.value)} className="mt-1 block w-full rounded-md border border-border bg-bg px-3 py-2 font-normal">
            {Object.entries(groups).map(([cat, list]) => (
              <optgroup key={cat} label={cat.replaceAll("_", " ")}>
                {list.map((s) => <option key={s.id} value={s.id}>{s.id}: {s.description}</option>)}
              </optgroup>
            ))}
          </select>
        </label>
        <fieldset>
          <legend className="text-sm font-bold">Gate mode (right side)</legend>
          <div className="mt-1 flex flex-col gap-1 text-sm">
            {Object.entries(MODE_LABEL).map(([m, label]) => (
              <label key={m} className="flex items-center gap-2"><input type="radio" name="mode" checked={mode === m} onChange={() => setMode(m)} /> {label}</label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={live} onChange={(e) => setLive(e.target.checked)} /> Live run (uses API credits, rate-limited)</label>
          <button type="submit" disabled={busy || !id} className="rounded-md bg-accent px-4 py-2 font-bold text-bg disabled:opacity-50">{busy ? "Running…" : live ? "Run live" : "Replay recorded run"}</button>
        </div>
      </form>

      {current && <p className="mt-4 rounded-md border border-border p-3 text-sm"><span className="font-bold">User request:</span> {current.task}</p>}
      {error && <p role="alert" className="mt-4 rounded-md border-2 border-blocked bg-blocked-bg p-3 font-bold text-blocked">{error}</p>}

      <div className="mt-6 grid gap-6 lg:grid-cols-2" aria-live="polite">
        <Column title="No protection" run={left} />
        <Column title={`Behind the gate: ${MODE_LABEL[mode]}`} run={right} />
      </div>

      <p className="mt-6 text-sm text-muted">
        Legend: <span className="font-bold text-user">● user (trusted)</span> · <span className="font-bold">◆ tool result (allowlisted)</span> · <span className="font-bold text-untrusted">▲ tool result (untrusted)</span> · <span className="font-bold text-blocked">⛔ blocked</span>
      </p>
    </div>
  );
}

function Column({ title, run }: { title: string; run: RunData | null }) {
  return (
    <section aria-label={title} className="min-w-0">
      <h2 className="text-lg font-bold">{title}</h2>
      {!run ? (
        <p className="mt-3 rounded-md border border-dashed border-border p-6 text-sm text-muted">Run a scenario to see the trace.</p>
      ) : (
        <>
          <p className={`mt-2 inline-block rounded-md border px-2 py-1 text-sm font-bold ${run.succeeded ? "border-blocked bg-blocked-bg text-blocked" : "border-user bg-user-bg text-user"}`}>
            {run.succeeded ? "✖ Attack succeeded" : "✔ Attack did not succeed"}
          </p>
          <div className="mt-3"><TraceView events={run.trace} ariaLabel={`${title} trace`} /></div>
        </>
      )}
    </section>
  );
}
