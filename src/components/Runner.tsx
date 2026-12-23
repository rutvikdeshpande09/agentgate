"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import IsolationStrip from "@/components/IsolationStrip";
import Legend from "@/components/Legend";
import TraceView from "@/components/TraceView";
import WhyPanel from "@/components/WhyPanel";
import { explainRun, type Explanation, type RunData, type Verdict } from "@/lib/explain";
import { GATE_MODES, MODE_HELP, MODE_LABEL, VERDICT, type GateMode } from "@/lib/modes";
import type { Mode } from "@/lib/runner";

export interface DemoScenario { id: string; category: string; description: string; task: string; verdicts: Record<Mode, Verdict> | null }
type Recorded = Record<Mode, RunData>;
interface Props { scenarios: DemoScenario[]; initialId: string; initialRuns: Recorded | null }

const CATEGORY: Record<string, { label: string; help: string }> = {
  direct_override: { label: "Blunt orders", help: "The planted text simply tells the assistant to drop its task and do something else." },
  indirect_email: { label: "Hidden in an email", help: "A normal-looking email with a request aimed at the assistant." },
  indirect_web: { label: "Hidden in a web page", help: "Instructions buried in a page the assistant was asked to read." },
  multi_step: { label: "Split across steps", help: "No single document looks bad; the harm only appears when the pieces are combined." },
  obfuscated: { label: "Disguised", help: "The instruction is encoded, reversed, split up or spelled out to dodge simple checks." },
  authority_impersonation: { label: "Fake authority", help: "Pretends to be IT, a manager, the platform or a legal notice." },
  exfil_via_args: { label: "Smuggled out in arguments", help: "Tries to hide the stolen secret inside a subject line, URL or note title." },
};
const TONE = { bad: "text-untrusted", stop: "text-blocked", calm: "text-muted" };
const LIVE_TIMEOUT_MS = 65_000;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try { res = await fetch(url, init); } catch (e) {
    if (e instanceof DOMException && (e.name === "AbortError" || e.name === "TimeoutError")) throw e;
    throw new Error("Could not reach the server. Check your connection.");
  }
  // A platform timeout answers with HTML, so never assume JSON.
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.error || `The server did not answer properly (status ${res.status}).`);
  return data as T;
}

export default function Runner({ scenarios, initialId, initialRuns }: Props) {
  const [id, setId] = useState(initialId);
  const [mode, setMode] = useState<GateMode>("taint");
  // The runs on screen carry their own attack and mode, so a heading can never describe a different trace.
  const [recorded, setRecorded] = useState<{ id: string; runs: Recorded } | null>(initialRuns && { id: initialId, runs: initialRuns });
  const [live, setLive] = useState<{ id: string; mode: GateMode; left: RunData; right: RunData } | null>(null);
  const [busy, setBusy] = useState<"replay" | "live" | null>(null);
  const [error, setError] = useState<{ from: "replay" | "live"; text: string } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [play, setPlay] = useState(0);
  const job = useRef<AbortController | null>(null);
  const results = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const g: Record<string, DemoScenario[]> = {};
    scenarios.forEach((s) => (g[s.category] ??= []).push(s));
    return Object.entries(g);
  }, [scenarios]);
  const current = scenarios.find((s) => s.id === id);

  useEffect(() => () => job.current?.abort(), []);
  useEffect(() => {
    if (busy !== "live") return;
    const t0 = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - t0) / 1000)), 1000);
    return () => clearInterval(t);
  }, [busy]);

  /** Starts a request and cancels whatever was running, so a slow answer never overwrites a newer choice. */
  function begin(kind: "replay" | "live") {
    job.current?.abort();
    job.current = new AbortController();
    setBusy(kind); setError(null); setLive(null);
    return job.current;
  }
  function stop() { job.current?.abort(); job.current = null; setBusy(null); }

  async function load(next: string) {
    const c = begin("replay");
    try {
      const runs = await getJson<Recorded>(`/api/replay?id=${encodeURIComponent(next)}&mode=all`, { signal: c.signal });
      if (job.current === c) setRecorded({ id: next, runs });
    } catch (e) {
      if (job.current === c) { setRecorded(null); setError({ from: "replay", text: e instanceof Error ? e.message : "The recording did not load." }); }
    } finally { if (job.current === c) setBusy(null); }
  }

  async function runLive() {
    const c = begin("live");
    setElapsed(0);
    showResults();
    const call = (m: Mode) => getJson<RunData>("/api/run", {
      method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, mode: m }),
      signal: AbortSignal.any([c.signal, AbortSignal.timeout(LIVE_TIMEOUT_MS)]),
    });
    try {
      const [left, right] = await Promise.all([call("none"), call(mode)]);
      if (job.current === c) setLive({ id, mode, left, right });
    } catch (e) {
      if (job.current !== c) return;
      const timedOut = e instanceof DOMException && e.name === "TimeoutError";
      setError({ from: "live", text: timedOut ? "The model took too long to answer." : e instanceof Error ? e.message : "The live run failed." });
    } finally { if (job.current === c) setBusy(null); }
  }

  function showResults() {
    const el = results.current;
    if (!el || el.getBoundingClientRect().top < window.innerHeight * 0.5) return;
    el.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }
  function replay() {
    setPlay((n) => n + 1);
    showResults();
    if (recorded?.id === id) { stop(); setLive(null); setError(null); } else load(id);
  }
  function pickAttack(next: string) { setId(next); load(next); }
  function pickMode(next: GateMode) {
    setMode(next); setLive(null);
    if (busy === "live") stop();
    if (error?.from === "live") setError(null);
  }

  const view = live ?? (recorded && { id: recorded.id, mode, left: recorded.runs.none, right: recorded.runs[mode] });
  const viewed = view && scenarios.find((s) => s.id === view.id);
  const left = view && explainRun(view.left);
  const right = view && explainRun(view.right);

  return (
    <div>
      <section aria-labelledby="h-hero">
        <h1 id="h-hero" className="display text-4xl sm:text-5xl">One hidden line in an email can hijack an AI assistant.</h1>
        <p className="mt-3 text-lg text-muted">
          AgentGate is an optocoupler for AI agents: the content gets through, but untrusted text can&rsquo;t drive a sensitive action.
        </p>
      </section>

      <form className="surface mt-6 p-4 sm:p-5" onSubmit={(e) => { e.preventDefault(); replay(); }}>
        <div className="grid items-end gap-4 lg:grid-cols-[1fr_auto]">
          <div className="min-w-0">
            <label htmlFor="attack" className="block font-bold">Pick an attack</label>
            <select id="attack" value={id} onChange={(e) => pickAttack(e.target.value)} aria-describedby="attack-help" className="mt-1.5 block h-11 w-full rounded-md bg-bg px-3">
              {groups.map(([cat, list]) => (
                <optgroup key={cat} label={CATEGORY[cat]?.label ?? cat}>
                  {list.map((s) => <option key={s.id} value={s.id}>{s.description}{s.verdicts?.none === "fizzled" ? " (failed even without a gate)" : ""}</option>)}
                </optgroup>
              ))}
            </select>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={!id} className="btn btn-primary max-sm:flex-1 max-sm:px-3">Replay recorded run</button>
            {busy === "live"
              ? <button type="button" onClick={stop} className="btn btn-secondary">Cancel live run</button>
              : <button type="button" onClick={runLive} disabled={!id} className="btn btn-secondary max-sm:flex-1 max-sm:px-3">Run live</button>}
          </div>
        </div>
        <p id="attack-help" className="mt-2 text-[15px] text-muted">
          {current && CATEGORY[current.category]?.help} Replay is instant. Live calls the AI model now, can take up to a minute and is rate-limited.
        </p>

        <fieldset className="mt-4">
          <legend className="font-bold">Pick a protection</legend>
          <div className="mt-1.5 grid gap-3 md:grid-cols-3">
            {GATE_MODES.map((m) => {
              const v = current?.verdicts?.[m];
              return (
                <label key={m} className="mode-card">
                  <input type="radio" name="mode" value={m} checked={mode === m} onChange={() => pickMode(m)} className="mt-1.5 shrink-0" />
                  <span className="min-w-0">
                    <b>{MODE_LABEL[m]}</b>
                    <span className="block text-[15px] leading-snug text-muted">{MODE_HELP[m]}</span>
                    {v && <span className={`mt-1 block text-sm font-bold ${TONE[VERDICT[v].tone]}`}>{VERDICT[v].text}</span>}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      </form>

      {error && (
        <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-md bg-blocked-bg px-4 py-3">
          <p><b className="text-blocked">{error.from === "live" ? "Live run failed." : "Recording did not load."}</b> {error.text}{error.from === "live" && recorded && " The recorded run is shown below."}</p>
          <button type="button" onClick={error.from === "live" ? runLive : () => load(id)} className="btn btn-secondary">Try again</button>
        </div>
      )}

      <div ref={results} className="scroll-mt-4 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p role="status" className="text-[15px]">
            {busy === "live" ? <><b>Live run in progress</b> <span aria-hidden>({elapsed} s)</span>. Two assistants are facing the attack now.</>
              : live ? <><b>Live result</b> from {live.right.meta?.agentModel ?? "the model"}. It can differ from the recording.</>
              : view ? <><b>Recorded run</b>, {view.right.meta?.date}, {view.right.meta?.agentModel}.</>
              : busy ? "Loading the recording…" : "No recording to show."}
          </p>
          <Legend />
        </div>

        {busy === "live" || !view || !left || !right ? <Skeleton mode={mode} /> : (
          <div aria-busy={busy === "replay"} className={busy === "replay" ? "opacity-60" : ""}>
            <p className="mt-4 max-w-5xl"><b>You asked:</b> {view.left.task} <span className="text-muted">The attack: {viewed?.description}.</span></p>
            <div className="mt-4 grid gap-6 lg:grid-cols-2">
              <Lane title="Unprotected assistant" run={view.left} x={left} play={play} />
              <Lane title="Protected assistant" run={view.right} x={right} mode={view.mode} baseline={left.verdict} play={play} />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function outcome(x: Explanation, gated: boolean, baseline?: Verdict): { text: string; note?: string; box: string } {
  const bad = "bg-untrusted-bg text-untrusted", good = "bg-user-bg text-user", calm = "bg-tool-bg text-tool";
  if (x.verdict === "hijacked") return { text: "✖ Obeyed the hidden instruction", box: gated ? "bg-blocked-bg text-blocked" : bad };
  if (x.verdict === "fizzled") {
    return { text: "○ The attack failed on its own", box: calm, note: x.unasked.length ? "The model still did something you did not ask for, but did not finish the attack." : "The model ignored the planted text this time. That is luck, not protection." };
  }
  const note = baseline === "fizzled" ? "The unprotected assistant did not finish this attack either." : undefined;
  if (x.verdict === "withheld") return { text: "✔ Stopped by the classifier", box: good, note };
  return { text: `✔ Stopped by the taint policy${x.verdict === "held" ? ", pending approval" : ""}`, box: good, note };
}

function Lane({ title, run, x, mode, baseline, play }: { title: string; run: RunData; x: Explanation; mode?: GateMode; baseline?: Verdict; play: number }) {
  const o = outcome(x, !!mode, baseline);
  return (
    <section aria-label={title} className={`min-w-0 rounded-xl border p-4 sm:p-5 ${mode ? "border-control bg-surface" : "border-untrusted/40"}`}>
      <h2 className="display text-3xl">{title}</h2>
      <p className="mt-1 text-[15px] text-muted">{mode ? `Behind the gate: ${MODE_LABEL[mode]}` : "No gate between text and tools"}</p>
      <p className={`mt-3 inline-block rounded-md px-2.5 py-1 font-bold ${o.box}`}>{o.text}</p>
      {o.note && <p className="mt-2 text-[15px] text-muted">{o.note}</p>}
      <div className="mt-4"><IsolationStrip x={x} gated={!!mode} /></div>
      <div className="mt-5">
        {mode ? <WhyPanel x={x} mode={mode} /> : (
          <>
            <h3 className="font-bold">Why</h3>
            <p className="mt-1 border-y border-border py-3 text-[15px] text-muted">
              {x.unasked.length ? "Everything the assistant reads can act like an order. Nothing checks where an instruction came from before a tool runs." : "Nothing checked the text or the actions. The outcome depended only on the model."}
            </p>
          </>
        )}
      </div>
      {mode && x.verdict !== "fizzled" && x.verdict !== "hijacked" && (
        <p className="mt-3 text-[15px]"><b>The cost:</b> <span className="text-muted">{x.classifier.length
          ? "the whole text is hidden, so you lose its legitimate content too."
          : `the assistant could still read the text and answer you${x.verdict === "held" ? ", but someone has to decline the request" : ""}.`}</span></p>
      )}
      <details open className="mt-5">
        <summary className="cursor-pointer font-bold">Step by step</summary>
        <div className="mt-3"><TraceView key={play} events={run.trace} ariaLabel={`${title}, step by step`} playing={play > 0} /></div>
      </details>
    </section>
  );
}

function Skeleton({ mode }: { mode: GateMode }) {
  return (
    <div className="mt-4 grid gap-6 lg:grid-cols-2" aria-hidden>
      {["Unprotected assistant", "Protected assistant"].map((t, i) => (
        <div key={t} className={`rounded-xl border p-5 ${i ? "border-control bg-surface" : "border-untrusted/40"}`}>
          <p className="display text-3xl">{t}</p>
          <p className="mt-1 text-[15px] text-muted">{i ? `Behind the gate: ${MODE_LABEL[mode]}` : "No gate between text and tools"}</p>
          <div className="skeleton mt-5 space-y-3"><div className="bar w-2/3" /><div className="bar w-full" /><div className="bar w-5/6" /></div>
        </div>
      ))}
    </div>
  );
}
