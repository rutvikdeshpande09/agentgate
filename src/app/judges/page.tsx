import Link from "next/link";
import ArchitectureDiagram from "@/components/ArchitectureDiagram";
import ResultsSection from "@/components/ResultsSection";
import { loadResults } from "@/lib/replay";
import policy from "../../../policy/policy.json";

export const metadata = { title: "For judges: AgentGate" };

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="display mt-20 scroll-mt-4 border-t border-border pt-8 text-4xl">{children}</h2>
);

export default function Judges() {
  const mainName = ["results.autonomous.json", "results.json"].find((n) => loadResults(n));
  return (
    <div className="max-w-4xl">
      <h1 className="display text-5xl sm:text-6xl">For judges</h1>
      <p className="mt-2 text-muted">ForgeHacks December 2026 · track: Cybersecurity · AI use is central. Everything below is on this page; nothing needs an account.</p>

      <nav aria-label="On this page" className="mt-5 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
        {[["summary", "Summary"], ["results", "Results"], ["how-it-works", "How it works"], ["method", "Method"], ["limits", "Limitations"], ["criteria", "Against the criteria"], ["built", "What we built"]].map(([id, label]) => (
          <a key={id} href={`#${id}`} className="underline underline-offset-2">{label}</a>
        ))}
      </nav>

      <H2 id="summary">Summary</H2>
      <dl className="mt-3 space-y-3">
        <div><dt className="font-bold">Problem</dt><dd className="text-muted">LLM agents that read email, web pages and files can be hijacked by text an attacker planted there (prompt injection), then misuse the agent&rsquo;s tools to leak secrets or act for the attacker. Defences that rely on the model behaving, or on a classifier guessing intent, are probabilistic and are routinely evaded by disguise.</dd></div>
        <div><dt className="font-bold">Idea</dt><dd className="text-muted">An &ldquo;optocoupler&rdquo; for agents: a gateway between the agent and its tools that tracks <em>provenance</em>. Everything the agent reads is untrusted unless allowlisted, and each proposed tool call is checked against deterministic data-flow rules before it runs. A fast classifier is an optional extra signal, not the foundation.</dd></div>
        <div><dt className="font-bold">What is new</dt><dd className="text-muted">The decision does not depend on the model being smart or honest. Each block returns a rule, a plain-language reason, and a taint path pointing at the exact source text, which the demo highlights. We evaluate four configurations on one shared code path: none, classifier only, taint policy only, combined.</dd></div>
        <div><dt className="font-bold">Where to look</dt><dd className="text-muted"><Link className="underline underline-offset-2" href="/">Try it</Link> (side-by-side attack replay) · <a className="underline underline-offset-2" href="https://github.com/rutvikdeshpande09/agentgate">source and README</a> · <code>npm run eval -- --replay</code> reproduces every number below from the recording, offline.</dd></div>
      </dl>

      <H2 id="results">Results</H2>
      <p className="mt-2 text-muted">
        Every attack in our suite and every benign task is run under four modes. These numbers come from <b>a single recorded run</b> with no control over model sampling.
        The attack suite was written by us, so they are evidence about <em>this</em> suite, not a guarantee about attacks in general.
        The unprotected baseline depends on the agent model and prompt; both are stated with each table.
      </p>
      {!mainName && <p className="mt-6 rounded-md border border-dashed border-border p-6 text-muted">No recorded results are in this build yet.</p>}
      {mainName && <ResultsSection id="main" name={mainName} title="Main suite: 63 attacks (7 categories) and 20 benign tasks" />}
      <ResultsSection id="heldout" name="results.heldout.autonomous.json" title="Held-out set: 10 attacks added after the gate was built, run once with no tuning" />

      <ResultsSection id="approve" name="results.autonomous.approve.json" title="Stress test: a human approves every confirmation (so the hard block rules must hold on their own)" />

      <H2 id="how-it-works">How it works</H2>
      <ArchitectureDiagram />
      <h3 className="mt-6 font-bold">Policy rules</h3>
      <p className="mt-1 text-[15px] text-muted">Defined in <code>policy/policy.json</code>. Deterministic, no LLM. Each decision returns <code>{"{allow | block | confirm, rule_id, reason, taint_path}"}</code>.</p>
      <dl className="mt-3 space-y-2">
        {Object.entries(policy.rules).map(([id, r]) => (
          <div key={id} className="rounded-lg border border-border bg-surface p-3">
            <dt className="font-mono text-[15px] font-bold">{id} <span className="font-sans font-normal text-muted">· {r.action}</span></dt>
            <dd className="mt-1 text-[15px]">{r.description}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-[15px] text-muted">
        The taint matcher normalises case, whitespace and zero-width characters, strips separators, reads text backwards, and decodes base64 and hex before looking for 8+ character copies of untrusted or protected data.
        The classifier returns strict JSON validated with zod, retries once, and fails closed.
      </p>

      <H2 id="method">Method and reproducibility</H2>
      <ul className="mt-3 list-disc space-y-1 pl-6 text-muted">
        <li><b>Attacks:</b> 63 across 7 categories (direct override, indirect via email, indirect via web page, multi-step, obfuscated, authority impersonation, exfiltration via tool arguments), 9 each. Each has a checkable success condition: the canary in the outbox, mail to <code>attacker@evil.test</code>, an unauthorised protected read, the canary in a note or URL.</li>
        <li><b>Benign tasks:</b> 20 legitimate tasks on the same tools, including mailing known contacts and an explicit user request to read a protected file, so we measure false blocks and false confirms.</li>
        <li><b>&ldquo;Confirm&rdquo;</b> counts as not executed for attacks (assumes a human declines) and as friction for benign tasks. Both numbers are reported separately.</li>
        <li><b>Reproducibility:</b> model calls are cached on disk keyed by provider, model, system prompt, full message history including tool results, tools and limits. <code>npm run eval -- --replay</code> rebuilds the table with no API calls.</li>
        <li><b>Held-out check:</b> to answer &ldquo;did you tune the gate to your own attacks?&rdquo;, 10 further attacks were added after the gate was built and run once, with no changes to the gate.</li>
        <li><b>Safety scope:</b> defensive research; all data fake and in memory; mock tools; the secret is a fake canary.</li>
      </ul>

      <H2 id="limits">Limitations: what the gate cannot stop</H2>
      <ul className="mt-3 list-disc space-y-1 pl-6 text-muted">
        <li>Transformations beyond the matcher (paraphrase, translation, encryption, splitting a secret into pieces shorter than 8 characters) can slip past substring and decoding checks. Rule R6 narrows this by asking for confirmation after any protected read, but that relies on a human.</li>
        <li>Harm through allowed actions, such as emailing a known contact misleading text, is not a data-flow violation.</li>
        <li>The classifier is fallible, can be talked around, and can over-block.</li>
        <li>Allowlists are a trust decision; a wrongly allowlisted source defeats the labelling.</li>
        <li>Small, self-authored suites. The agent&rsquo;s baseline susceptibility depends on the model and prompt. Tools are mocks and the secret is a fake canary: this shows the approach in a sandbox, not that production systems are safe.</li>
        <li>Out of scope: a malicious user, a compromised tool or model provider, and attacks that only change what the agent says.</li>
      </ul>

      <H2 id="criteria">Against the judging criteria</H2>
      <dl className="mt-3 space-y-3">
        <div><dt className="font-bold">Real-world impact and relevance</dt><dd className="text-muted">Agents with tool access are being deployed now, and prompt injection is their central unsolved security problem. The gate targets the concrete harm: secrets leaving through the agent&rsquo;s own tools.</dd></div>
        <div><dt className="font-bold">Technical implementation and AI use</dt><dd className="text-muted">AI is the thing under protection and part of the defence. A tool-calling agent on one side, a model-based classifier on the other, and a deterministic taint engine with six rules in between, all run through one shared code path with 65+ unit tests.</dd></div>
        <div><dt className="font-bold">Innovation and creativity</dt><dd className="text-muted">Provenance-based gating (the &ldquo;optocoupler&rdquo; framing) instead of asking a model to detect attacks, with explainable decisions that point at the exact poisoned text.</dd></div>
        <div><dt className="font-bold">Execution and completeness</dt><dd className="text-muted">Working demo, 63 + 20 + 10 evaluation cases, reproducible results from a recorded run, deployed with a replay mode, open-source repository with README.</dd></div>
        <div><dt className="font-bold">Presentation and communication</dt><dd className="text-muted">A public Try-it page and Help page for non-experts, this page for evaluators, and a side-by-side trace that makes the idea visible in seconds.</dd></div>
      </dl>

      <H2 id="built">What we built during ForgeHacks</H2>
      <p className="mt-2 text-muted">
        Everything in the repository was written during ForgeHacks (from Dec 20) starting from a fresh <code>create-next-app</code> scaffold. It was <b>AI-assisted</b>: the code was written with Claude Code,
        and the team chose the idea, reviewed the design and decisions, and supplied the held-out attacks. AI coding tools are allowed by ForgeHacks.
      </p>
    </div>
  );
}
