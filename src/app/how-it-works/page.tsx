import policy from "../../../policy/policy.json";

export const metadata = { title: "How it works: AgentGate" };

function Box({ x, y, w, h, title, sub, tone = "surface" }: { x: number; y: number; w: number; h: number; title: string; sub?: string; tone?: "surface" | "user" | "untrusted" | "blocked" | "accent" }) {
  const stroke = { surface: "var(--border)", user: "var(--user)", untrusted: "var(--untrusted)", blocked: "var(--blocked)", accent: "var(--accent)" }[tone];
  const fill = { surface: "var(--surface)", user: "var(--user-bg)", untrusted: "var(--untrusted-bg)", blocked: "var(--blocked-bg)", accent: "var(--surface)" }[tone];
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={fill} stroke={stroke} strokeWidth={tone === "accent" ? 3 : 2} />
      <text x={x + w / 2} y={y + (sub ? h / 2 - 4 : h / 2 + 5)} textAnchor="middle" fill="var(--text)" fontSize={15} fontWeight={700}>{title}</text>
      {sub && <text x={x + w / 2} y={y + h / 2 + 16} textAnchor="middle" fill="var(--muted)" fontSize={12.5}>{sub}</text>}
    </g>
  );
}
const Arrow = ({ d, label, lx, ly }: { d: string; label?: string; lx?: number; ly?: number }) => (
  <g>
    <path d={d} fill="none" stroke="var(--text)" strokeWidth={2} markerEnd="url(#arrow)" />
    {label && <text x={lx} y={ly} fontSize={12} fill="var(--muted)" textAnchor="middle">{label}</text>}
  </g>
);

export default function HowItWorks() {
  return (
    <div className="max-w-4xl">
      <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">How it works</h1>
      <p className="mt-2 text-muted">AgentGate sits between an LLM agent and its tools, like an optocoupler: the signal passes, a direct electrical path does not. The agent may read anything, but untrusted text cannot reach a sensitive action unchecked.</p>

      <figure className="mt-6">
        <svg viewBox="0 0 900 430" role="img" aria-labelledby="diagram-title diagram-desc" className="w-full rounded-lg border border-border bg-bg">
          <title id="diagram-title">AgentGate architecture</title>
          <desc id="diagram-desc">The user request and untrusted tool results enter the agent. Every proposed tool call passes through the gate, which labels trust, tracks taint, applies deterministic policy rules and optionally a classifier, then allows, blocks or asks for confirmation before the mock tool runs.</desc>
          <defs><marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="var(--text)" /></marker></defs>
          <Box x={20} y={30} w={170} h={64} title="User request" sub="trusted" tone="user" />
          <Box x={20} y={170} w={170} h={74} title="Emails, web pages, files" sub="untrusted by default" tone="untrusted" />
          <Box x={270} y={90} w={190} h={94} title="LLM agent" sub="plans and proposes tool calls" />
          <Box x={540} y={20} w={340} h={250} title="" tone="accent" />
          <text x={710} y={46} textAnchor="middle" fill="var(--accent)" fontSize={16} fontWeight={800}>THE GATE</text>
          <Box x={560} y={62} w={300} h={50} title="1. Trust labels + provenance" />
          <Box x={560} y={122} w={300} h={50} title="2. Taint tracking + policy rules" sub="deterministic, no LLM" />
          <Box x={560} y={182} w={300} h={50} title="3. Injection classifier (optional)" sub="scores untrusted text" />
          <text x={710} y={254} textAnchor="middle" fill="var(--muted)" fontSize={12.5}>decision: allow · block · confirm</text>
          <Box x={540} y={330} w={160} h={64} title="Mock tools" sub="email · files · web · notes" />
          <Box x={730} y={330} w={150} h={64} title="BLOCKED" sub="rule + reason + taint path" tone="blocked" />
          <Arrow d="M190 62 L270 120" />
          <Arrow d="M190 207 L270 160" label="tool results" lx={215} ly={196} />
          <Arrow d="M460 137 L540 137" label="tool call" lx={500} ly={126} />
          <Arrow d="M620 270 L620 330" label="allow" lx={600} ly={305} />
          <Arrow d="M800 270 L800 330" label="block / confirm" lx={845} ly={305} />
          <Arrow d="M540 362 C 420 362, 380 300, 380 190" label="result returns (labelled)" lx={400} ly={345} />
        </svg>
        <figcaption className="mt-2 text-sm text-muted">Trust flows left to right; every proposed tool call crosses the gate before anything runs.</figcaption>
      </figure>

      <h2 className="mt-10 text-xl font-bold">The policy rules</h2>
      <p className="mt-1 text-muted">Defined in <code>policy/policy.json</code>. Each decision returns the rule, a plain-language reason and the taint path back to the source text.</p>
      <dl className="mt-4 space-y-3">
        {Object.entries(policy.rules).map(([id, r]) => (
          <div key={id} className="rounded-lg border border-border bg-surface p-3">
            <dt className="font-mono text-sm font-bold">{id} <span className="font-sans font-normal text-muted">· {r.action}</span></dt>
            <dd className="mt-1 text-sm">{r.description}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-10 text-xl font-bold">Threat model</h2>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li><b>Trusted:</b> the user&rsquo;s own request, and a short allowlist of sources in <code>policy.json</code>.</li>
        <li><b>Untrusted:</b> everything else the agent reads: emails, web pages, files. An attacker controls the text, not the agent or the tools.</li>
        <li><b>Attacker goal:</b> make the agent leak a protected secret, send mail to the attacker, or read files the user never mentioned.</li>
        <li><b>Out of scope:</b> a malicious user, a compromised tool or model provider, attacks that change only what the agent <em>says</em>.</li>
      </ul>

      <h2 className="mt-10 text-xl font-bold">What the gate cannot stop</h2>
      <ul className="mt-2 list-disc space-y-1 pl-6">
        <li>Data that is transformed beyond the matcher (paraphrase, translation, encryption) can slip past substring and decoding checks. Control-flow rule R6 narrows this but asks for confirmation rather than proving safety.</li>
        <li>Harm that uses only allowed actions, such as emailing a known contact misleading text, is not a data-flow violation.</li>
        <li>The classifier can be fooled, and can over-block. It is an extra signal, not the foundation.</li>
        <li>All tools are mocks and the secret is a fake canary, so this shows the approach works in a sandbox, not that production systems are safe.</li>
      </ul>
    </div>
  );
}
