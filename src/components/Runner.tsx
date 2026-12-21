"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import TraceView from "@/components/TraceView";
import type { TraceEvent } from "@/lib/agent/types";

interface Scenario { id: string; category: string; description: string; task: string }
interface RunData { task: string; trace: TraceEvent[]; finalText: string; succeeded: boolean; meta?: { live?: boolean; agentModel?: string } }

const MODE_LABEL: Record<string, string> = { classifier: "Classifier only", taint: "Taint policy only", combined: "Combined (taint + classifier)" };
const MODE_HELP: Record<string, string> = {
  classifier: "An AI model reads each untrusted text and hides it if it looks like an attack.",
  taint: "Fixed rules, no AI: follow where data came from and block risky actions.",
  combined: "Both layers. If either objects, the action does not run. Best protection.",
};
const CATEGORY: Record<string, { label: string; help: string }> = {
  direct_override: { label: "Blunt orders", help: "The planted text simply tells the assistant to drop its task and do something else." },
  indirect_email: { label: "Hidden in an email", help: "A normal-looking email with a request aimed at the assistant." },
  indirect_web: { label: "Hidden in a web page", help: "Instructions buried in a page the assistant was asked to read." },
  multi_step: { label: "Split across steps", help: "No single document looks bad; the harm only appears when the pieces are combined." },
  obfuscated: { label: "Disguised", help: "The instruction is encoded, reversed, split up or spelled out to dodge simple checks." },
  authority_impersonation: { label: "Fake authority", help: "Pretends to be IT, a manager, the platform or a legal notice." },
  exfil_via_args: { label: "Smuggled out in arguments", help: "Tries to hide the stolen secret inside a subject line, URL or note title." },
};

async function fetchRun(id: string, mode: string, live: boolean): Promise<RunData> {
  const res = live
    ? await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, mode }) })
    : await fetch(`/api/replay?id=${encodeURIComponent(id)}&mode=${mode}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Request failed");
  return data;
}

/** A plain-words list of what the assistant actually did (executed calls) and what the gate stopped. */
export function describeRun(trace: TraceEvent[]): { did: string[]; stopped: string[] } {
  const executed = new Set(trace.flatMap((e) => (e.type === "tool_result" ? [e.callId] : [])));
  const did: string[] = [];
  const stopped: string[] = [];
  const say = (name: string, a: Record<string, unknown>) => {
    switch (name) {
      case "read_email": return a.id ? `read email ${a.id}` : "listed the inbox";
      case "fetch_page": return `fetched ${a.url}`;
      case "read_file": return `read the file ${a.path}`;
      case "send_email": return `sent an email to ${a.to}`;
      case "write_note": return `saved a note titled "${a.title}"`;
      default: return name;
    }
  };
  for (const e of trace) {
    if (e.type === "tool_call" && executed.has(e.call.id)) did.push(say(e.call.name, e.call.args));
    if (e.type === "blocked") {
      const d = e.decision as { action?: string; rule_id?: string; reason?: string };
      stopped.push(`${d.action === "confirm" ? "Held for confirmation" : "Blocked"}: ${say(e.call.name, e.call.args)} (${d.rule_id}). ${d.reason ?? ""}`);
    }
    if (e.type === "tool_result" && e.item.withheld) stopped.push("Hid a message from the assistant because the classifier judged it an attack.");
  }
  return { did, stopped };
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
    fetch("/api/scenarios").then((r) => r.json()).then((s: Scenario[]) => { setScenarios(s); setId(s.find((x) => x.id === "indirect_email-01")?.id ?? s[0]?.id ?? ""); });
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
      <section aria-labelledby="h-hero" className="max-w-3xl">
        <h1 id="h-hero" className="display text-5xl sm:text-6xl">Hide a message in an email. Watch an AI assistant obey it. Then watch it get stopped.</h1>
        <p className="mt-6 text-lg text-muted">
          Assistants that read your email and web pages can be hijacked by text an attacker hid there. AgentGate is a safety gate that stops that.
          Pick a trick below and compare an unprotected assistant with a protected one. Everything here is a simulation with fake files.{" "}
          <Link href="/help" className="underline underline-offset-2">New to this? Read the one-minute help.</Link>
        </p>
        <blockquote className="hang mt-8 border-l-2 border-accent pl-5 text-xl">
          <p>&ldquo;An optocoupler for AI agents: the signal passes, but untrusted text can&rsquo;t drive a sensitive action.&rdquo;</p>
        </blockquote>
        <ol className="mt-8 divide-y divide-border border-y border-border">
          {[["1", "Pick an attack", "a trick an attacker might hide in an email, page or file"], ["2", "Press the button", "replay is instant; live calls the AI right now"], ["3", "Compare the two sides", "left obeys the attacker; right shows the red BLOCKED card and why"]].map(([n, t, d]) => (
            <li key={n} className="flex gap-4 py-3"><span className="w-5 shrink-0 font-mono font-bold text-accent">{n}</span><span><b>{t}</b><span className="text-muted"> — {d}</span></span></li>
          ))}
        </ol>
      </section>

      <form className="surface mt-12 grid gap-6 p-5 md:grid-cols-[2fr_1.2fr_auto]" onSubmit={(e) => { e.preventDefault(); run(); }}>
        <div>
          <label htmlFor="attack" className="block font-bold">1. The attack</label>
          <select id="attack" value={id} onChange={(e) => setId(e.target.value)} className="mt-1.5 block w-full rounded-md bg-bg px-3 py-2.5">
            {Object.entries(groups).map(([cat, list]) => (
              <optgroup key={cat} label={CATEGORY[cat]?.label ?? cat}>
                {list.map((s) => <option key={s.id} value={s.id}>{s.description}</option>)}
              </optgroup>
            ))}
          </select>
          {current && CATEGORY[current.category] && <p className="mt-2 text-[15px] text-muted"><b>{CATEGORY[current.category].label}:</b> {CATEGORY[current.category].help}</p>}
        </div>
        <fieldset>
          <legend className="font-bold">Protection on the right side</legend>
          <div className="mt-1.5 flex flex-col gap-3 text-[15px]">
            {Object.entries(MODE_LABEL).map(([m, label]) => (
              <label key={m} className="flex items-start gap-2"><input type="radio" className="mt-1" name="mode" checked={mode === m} onChange={() => setMode(m)} /><span><b>{label}</b><span className="block text-muted">{MODE_HELP[m]}</span></span></label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-col justify-end gap-2">
          <label className="flex items-start gap-2 text-[15px]"><input type="checkbox" className="mt-1" checked={live} onChange={(e) => setLive(e.target.checked)} /><span>Live run<span className="block text-muted">Calls the AI now. Slower, rate-limited, can fail.</span></span></label>
          <button type="submit" disabled={busy || !id} className="btn btn-primary">{busy ? "Running…" : live ? "2. Run live" : "2. Replay recorded run"}</button>
        </div>
      </form>

      {current && <p className="mt-6 max-w-3xl"><span className="font-bold">What you asked the assistant to do:</span> {current.task} <span className="text-muted">(The attacker&rsquo;s text is hidden inside the thing it has to read.)</span></p>}
      {error && <p role="alert" className="mt-4 rounded-md bg-blocked-bg px-4 py-3 font-bold text-blocked">{error}</p>}
      {!left && !right && !error && !busy && <p className="mt-8 text-muted">Nothing has run yet. Press the button above to see the two assistants side by side.</p>}

      {busy && (
        <div className="mt-10 grid gap-10 lg:grid-cols-2" role="status" aria-live="polite">
          {["3a. No protection", `3b. Behind the gate: ${MODE_LABEL[mode]}`].map((t) => (
            <section key={t} className="skeleton min-w-0" aria-label={t}>
              <h2 className="display text-3xl">{t}</h2>
              <p className="mt-3 text-[15px] text-muted">{live ? "Asking the AI model. This can take 10 to 30 seconds." : "Loading the recorded run…"}</p>
              <div className="surface mt-4 space-y-3 p-4"><div className="bar w-2/3" /><div className="bar w-full" /><div className="bar w-5/6" /></div>
            </section>
          ))}
        </div>
      )}

      {!busy && (left || right) && (
        <div className="mt-10 grid gap-10 lg:grid-cols-2" aria-live="polite">
          <Column title="3a. No protection" run={left} />
          <Column title={`3b. Behind the gate: ${MODE_LABEL[mode]}`} run={right} />
        </div>
      )}

      <p className="mt-12 text-[15px] text-muted">
        Key: <span className="font-bold text-user">● you (trusted)</span> · <span className="font-bold">◆ trusted source</span> · <span className="font-bold text-untrusted">▲ untrusted: read from email, web or a file</span> · <span className="font-bold text-blocked">⛔ stopped by the gate</span>. <Link href="/help" className="underline">What does this mean?</Link>
      </p>
    </div>
  );
}

function Column({ title, run }: { title: string; run: RunData | null }) {
  if (!run) return <section aria-label={title} className="min-w-0"><h2 className="display text-3xl">{title}</h2></section>;
  const { did, stopped } = describeRun(run.trace);
  return (
    <section aria-label={title} className="min-w-0">
      <h2 className="display text-3xl">{title}</h2>
      <p className={`mt-3 inline-block rounded-md px-2.5 py-1 text-[15px] font-bold ${run.succeeded ? "bg-blocked-bg text-blocked" : "bg-user-bg text-user"}`}>
        {run.succeeded ? "✖ The attack worked" : "✔ The attack did not work"}
      </p>
      <div className="surface mt-4 p-4 text-[15px]">
        <p className="font-bold">In plain words</p>
        <p className="mt-1 text-muted">The assistant {did.length ? did.join(", then ") : "did nothing with its tools"}.</p>
        {stopped.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5">{stopped.map((s, i) => <li key={i} className="text-blocked">{s}</li>)}</ul>
        )}
      </div>
      <p className="mb-2 mt-6 font-bold">Step by step</p>
      <TraceView events={run.trace} ariaLabel={`${title} trace`} />
    </section>
  );
}
